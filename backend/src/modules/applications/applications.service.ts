import mongoose, { Types, type ClientSession } from "mongoose";
import Application from "./applications.model.js";
import Resume from "../resumes/resumes.model.js";
import type { ApplicationDocument } from "./applications.model.js";
import ApplicationStageHistory from "./application-stage-history.model.js";
import Event from "../events/events.model.js";
import {
  ApplicationPositionConflictError,
  assignDensePositions,
  compactActiveStage,
  ensureApplicationBoard,
  getApplicationBoardVersion,
  getNextActivePosition,
  incrementApplicationBoardVersion,
} from "./application-position.service.js";
import type {
  IApplicationContact,
  IApplicationNote,
  ApplicationStage,
} from "./applications.types.js";
import type {
  CreateApplicationContactInput,
  CreateApplicationNoteInput,
  CreateApplicationInput,
  HistoryQuery,
  ListApplicationsQuery,
  MoveApplicationStageInput,
  ReorderApplicationsInput,
  LinkApplicationResumeInput,
  UpdateApplicationInput,
} from "./applications.validation.js";
import {
  isAllowedApplicationStageTransition,
  isBackwardStageTransition,
  isTerminalApplicationStage,
} from "./applications.validation.js";
import {
  MAX_APPLICATION_CONTACTS,
  MAX_APPLICATION_NOTE_CONTENT_LENGTH,
  MAX_APPLICATION_NOTES,
} from "./applications.model.js";

type ApplicationFilter = Record<string, unknown>;
type HistoryFilter = Record<string, unknown>;

export class ApplicationServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string
  ) {
    super(message);
    this.name = "ApplicationServiceError";
  }
}

interface DuplicateCandidate {
  id: string;
  company: string;
  jobTitle: string;
  stage: string;
}

interface CursorPayload {
  kind: "applications" | "history";
  id: string;
  sort?: ListApplicationsQuery["sort"];
  direction?: ListApplicationsQuery["direction"];
  stage?: string;
  boardVersion?: number;
  value?: string | number | null;
}

const listProjection =
  "company jobTitle jobLink location workType source salaryMin salaryMax salaryCurrency experienceYearsMin stage stageChangedAt position appliedAt resumeId offer aiMatch archivedAt createdAt updatedAt __v";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeDuplicateText = (value: string): string =>
  value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

const duplicateRegex = (value: string): RegExp => {
  const normalized = normalizeDuplicateText(value);
  return new RegExp(`^${escapeRegex(normalized).replace(/ /g, "\\s+")}$`, "i");
};

const encodeCursor = (payload: CursorPayload): string =>
  Buffer.from(JSON.stringify(payload)).toString("base64url");

const decodeCursor = (cursor: string, kind: CursorPayload["kind"]): CursorPayload => {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as CursorPayload;
    if (
      value.kind !== kind ||
      typeof value.id !== "string" ||
      !Types.ObjectId.isValid(value.id)
    ) {
      throw new Error("Invalid cursor.");
    }
    return value;
  } catch {
    throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
  }
};

const isTransactionUnsupported = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: number; codeName?: string; message?: string };
  return (
    candidate.code === 20 ||
    candidate.codeName === "IllegalOperation" ||
    /transactions are not supported|replica set|transaction numbers are only allowed/i.test(
      candidate.message ?? ""
    )
  );
};

const withRequiredTransaction = async <T>(
  operation: (session: ClientSession) => Promise<T>
): Promise<T> => {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(
      async () => {
        result = await operation(session);
      },
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
      }
    );
    return result;
  } catch (error) {
    if (error instanceof ApplicationPositionConflictError) {
      throw new ApplicationServiceError(
        "Application positions changed during the board update. Refresh and try again.",
        409,
        "POSITION_UPDATE_CONFLICT"
      );
    }
    if (isTransactionUnsupported(error)) {
      throw new ApplicationServiceError(
        "This operation requires MongoDB transactions. Configure MongoDB as a replica set or use a transaction-capable deployment.",
        503,
        "TRANSACTIONS_UNAVAILABLE"
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

const lockActiveResumeForUser = async (
  userId: Types.ObjectId,
  resumeId: Types.ObjectId,
  session: ClientSession
): Promise<void> => {
  const resume = await Resume.findOne({ _id: resumeId, userId, archivedAt: null }).session(session);
  if (!resume) {
    const ownedResume = await Resume.exists({ _id: resumeId, userId }).session(session);
    if (!ownedResume) {
      throw new ApplicationServiceError("Resume not found.", 404, "RESUME_NOT_FOUND");
    }
    throw new ApplicationServiceError(
      "Archived resumes cannot be linked to applications.",
      409,
      "RESUME_ARCHIVED"
    );
  }

  const locked = await Resume.updateOne(
    { _id: resumeId, userId, archivedAt: null },
    { $inc: { __v: 1 } },
    { session }
  );
  if (locked.matchedCount !== 1) {
    throw new ApplicationServiceError(
      "Resume changed while it was being linked. Try again.",
      409,
      "RESUME_UPDATE_CONFLICT"
    );
  }
};

const assertEmbeddedLimits = (application: {
  notes?: Array<{ content?: string }>;
  contacts?: unknown[];
}): void => {
  const notes = application.notes ?? [];
  const contacts = application.contacts ?? [];
  if (notes.length > MAX_APPLICATION_NOTES) {
    throw new ApplicationServiceError("An application can have at most 30 notes.", 400, "NOTE_LIMIT_EXCEEDED");
  }
  if (contacts.length > MAX_APPLICATION_CONTACTS) {
    throw new ApplicationServiceError("An application can have at most 10 contacts.", 400, "CONTACT_LIMIT_EXCEEDED");
  }
  if (notes.some((note) => (note.content?.length ?? 0) > MAX_APPLICATION_NOTE_CONTENT_LENGTH)) {
    throw new ApplicationServiceError("Note content cannot exceed 2000 characters.", 400, "NOTE_TOO_LONG");
  }
};

const findDuplicateCandidates = async (
  userId: Types.ObjectId,
  company: string,
  jobTitle: string,
  excludeId?: Types.ObjectId,
  session?: ClientSession
): Promise<DuplicateCandidate[]> => {
  const filter: ApplicationFilter = {
    userId,
    archivedAt: null,
    company: duplicateRegex(company),
    jobTitle: duplicateRegex(jobTitle),
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  };
  let query = Application.find(filter)
    .select("company jobTitle stage")
    .sort({ createdAt: -1, _id: -1 })
    .limit(5);
  if (session) query = query.session(session);
  const candidates = await query.lean();
  return candidates.map((candidate) => ({
    id: candidate._id.toString(),
    company: candidate.company,
    jobTitle: candidate.jobTitle,
    stage: candidate.stage,
  }));
};

const dateCursorValue = (date: Date | null | undefined): string | null =>
  date ? date.toISOString() : null;

const getListCursorPredicate = (
  query: ListApplicationsQuery,
  cursor: CursorPayload
): ApplicationFilter => {
  if (cursor.sort !== query.sort || cursor.direction !== query.direction) {
    throw new ApplicationServiceError("Cursor does not match the requested sort.", 400, "INVALID_CURSOR");
  }

  const id = new Types.ObjectId(cursor.id);
  const comparison = query.direction === "asc" ? "$gt" : "$lt";

  if (query.sort === "position") {
    if (typeof cursor.stage !== "string" || typeof cursor.value !== "number") {
      throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
    }
    return {
      $or: [
        { stage: { $gt: cursor.stage } },
        {
          stage: cursor.stage,
          position: { [comparison]: cursor.value },
        },
        { stage: cursor.stage, position: cursor.value, _id: { [comparison]: id } },
      ],
    };
  }

  const field = query.sort;
  const rawValue = cursor.value;
  let value: Date | null | number;
  if (field === "appliedAt" || field === "createdAt" || field === "updatedAt") {
    if (rawValue !== null && typeof rawValue !== "string") {
      throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
    }
    value = rawValue === null ? null : new Date(rawValue as string);
    if (value instanceof Date && Number.isNaN(value.getTime())) {
      throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
    }
  } else {
    throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
  }

  if (value === null) {
    const predicates: ApplicationFilter[] = [
      { [field]: null, _id: { [comparison]: id } },
    ];
    if (query.direction === "asc") predicates.unshift({ [field]: { $gt: null } });
    return { $or: predicates } as ApplicationFilter;
  }

  const predicates: ApplicationFilter[] = [
    { [field]: { [comparison]: value } },
    { [field]: value, _id: { [comparison]: id } },
  ];
  if (query.direction === "desc" && field === "appliedAt") {
    predicates.push({ [field]: null });
  }
  return { $or: predicates } as ApplicationFilter;
};

export const createApplication = async (
  userIdValue: string,
  input: CreateApplicationInput
): Promise<{
  application: unknown;
  duplicateCandidates: DuplicateCandidate[];
  boardVersion: number;
}> => {
  const userId = new Types.ObjectId(userIdValue);

  if (
    input.salaryMin !== undefined &&
    input.salaryMax !== undefined &&
    input.salaryMax < input.salaryMin
  ) {
    throw new ApplicationServiceError("Maximum salary cannot be lower than minimum salary.", 400, "INVALID_SALARY_RANGE");
  }

  await ensureApplicationBoard(userId);
  return withRequiredTransaction(async (session) => {
    if (input.resumeId) {
      await lockActiveResumeForUser(userId, new Types.ObjectId(input.resumeId), session);
    }
    const boardVersion = await incrementApplicationBoardVersion(userId, session);
    if (boardVersion === null) {
      throw new Error("Application board record is unavailable.");
    }
    const position = await getNextActivePosition(userId, input.stage, session);
    const now = new Date();
    const appliedAt =
      input.stage === "applied" && input.appliedAt == null
        ? now
        : input.appliedAt ?? null;

    const [application] = await Application.create(
      [
        {
          ...input,
          userId,
          resumeId: input.resumeId ? new Types.ObjectId(input.resumeId) : null,
          stageChangedAt: now,
          position,
          appliedAt,
          archivedAt: null,
        },
      ],
      { session }
    );
    if (!application) {
      throw new Error("Application creation did not return a document.");
    }
    assertEmbeddedLimits(application);

    await ApplicationStageHistory.create(
      [
        {
          applicationId: application._id,
          userId,
          fromStage: null,
          toStage: application.stage,
          movedAt: now,
          via: "user",
        },
      ],
      { session }
    );

    const duplicateCandidates = await findDuplicateCandidates(
      userId,
      application.company,
      application.jobTitle,
      application._id,
      session
    );
    return { application, duplicateCandidates, boardVersion };
  });
};

export const listApplications = async (
  userIdValue: string,
  query: ListApplicationsQuery
): Promise<{
  items: unknown[];
  page: { limit: number; nextCursor: string | null; boardVersion: number };
}> => {
  const userId = new Types.ObjectId(userIdValue);
  const filter: ApplicationFilter = {
    userId,
    archivedAt: query.archived ? { $type: "date" } : null,
  };

  if (query.q) {
    const search = new RegExp(escapeRegex(query.q.trim()), "i");
    filter.$or = [{ company: search }, { jobTitle: search }];
  }
  if (query.stage?.length) filter.stage = { $in: query.stage };
  if (query.workType) filter.workType = query.workType;
  if (query.source) filter.source = query.source;
  if (query.appliedFrom || query.appliedTo) {
    filter.appliedAt = {
      ...(query.appliedFrom ? { $gte: query.appliedFrom } : {}),
      ...(query.appliedTo ? { $lte: query.appliedTo } : {}),
    };
  }
  let listCursor: CursorPayload | undefined;
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor, "applications");
    if (!Number.isInteger(cursor.boardVersion) || (cursor.boardVersion ?? -1) < 0) {
      throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
    }
    const cursorPredicate = getListCursorPredicate(query, cursor);
    const existingAnd = (filter.$and as ApplicationFilter[] | undefined) ?? [];
    filter.$and = [...existingAnd, cursorPredicate];
    listCursor = cursor;
  }

  const direction = query.direction === "asc" ? 1 : -1;
  const sort: Record<string, mongoose.SortOrder> =
    query.sort === "position"
      ? { stage: 1, position: direction, _id: direction }
      : { [query.sort]: direction, _id: direction };

  const fetchPage = () =>
    Application.find(filter as never)
      .select(listProjection)
      .sort(sort)
      .limit(query.limit + 1)
      .lean();
  let versionBefore = await getApplicationBoardVersion(userId);
  let results = await fetchPage();
  let boardVersion = await getApplicationBoardVersion(userId);
  let attempts = 0;
  while (versionBefore !== boardVersion && attempts < 4) {
    versionBefore = boardVersion;
    results = await fetchPage();
    boardVersion = await getApplicationBoardVersion(userId);
    attempts += 1;
  }
  if (versionBefore !== boardVersion) {
    throw new ApplicationServiceError(
      "The application board changed while it was being loaded. Retry the request.",
      409,
      "BOARD_CHANGED_DURING_READ"
    );
  }
  if (listCursor && listCursor.boardVersion !== boardVersion) {
    throw new ApplicationServiceError(
      "The application board changed between pages. Restart pagination.",
      409,
      "STALE_BOARD_CURSOR"
    );
  }
  const hasMore = results.length > query.limit;
  const items = hasMore ? results.slice(0, query.limit) : results;
  const last = items.at(-1);

  let nextCursor: string | null = null;
  if (hasMore && last) {
    const cursor: CursorPayload = {
      kind: "applications",
      id: last._id.toString(),
      sort: query.sort,
      direction: query.direction,
      boardVersion,
    };
    if (query.sort === "position") {
      cursor.stage = last.stage;
      cursor.value = last.position;
    } else if (query.sort === "appliedAt") {
      cursor.value = dateCursorValue(last.appliedAt);
    } else {
      const value = last[query.sort];
      cursor.value = value instanceof Date ? value.toISOString() : null;
    }
    nextCursor = encodeCursor(cursor);
  }

  return { items, page: { limit: query.limit, nextCursor, boardVersion } };
};

export const reorderApplications = async (
  userIdValue: string,
  input: ReorderApplicationsInput
): Promise<{ boardVersion: number }> => {
  const userId = new Types.ObjectId(userIdValue);
  await ensureApplicationBoard(userId);

  return withRequiredTransaction(async (session) => {
    const boardVersion = await incrementApplicationBoardVersion(
      userId,
      session,
      input.expectedBoardVersion
    );
    if (boardVersion === null) {
      throw new ApplicationServiceError(
        "The application board changed. Refresh and try again.",
        409,
        "STALE_BOARD_VERSION"
      );
    }

    const activeApplications = await Application.find({
      userId,
      stage: input.stage,
      archivedAt: null,
    })
      .select("position __v")
      .sort({ position: 1, _id: 1 })
      .session(session)
      .lean();

    if (activeApplications.length !== input.orderedApplicationIds.length) {
      throw new ApplicationServiceError(
        "The ordered IDs must include every active application in this stage exactly once.",
        409,
        "BOARD_MEMBERSHIP_CHANGED"
      );
    }

    const applicationsById = new Map(
      activeApplications.map((application) => [application._id.toString(), application])
    );
    const orderedApplications = input.orderedApplicationIds.map((id) =>
      applicationsById.get(id.toString())
    );
    if (orderedApplications.some((application) => !application)) {
      throw new ApplicationServiceError(
        "Every ordered application must belong to you, be active, and be in the requested stage.",
        409,
        "BOARD_MEMBERSHIP_CHANGED"
      );
    }

    await assignDensePositions(
      userId,
      input.stage,
      orderedApplications as NonNullable<(typeof orderedApplications)[number]>[],
      session
    );
    return { boardVersion };
  });
};

export const getApplication = async (
  userIdValue: string,
  applicationId: Types.ObjectId
) => {
  const application = await Application.findOne({
    _id: applicationId,
    userId: new Types.ObjectId(userIdValue),
  });
  if (!application) {
    throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  }
  return application;
};

export const addApplicationNote = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  input: CreateApplicationNoteInput
): Promise<IApplicationNote> => {
  const userId = new Types.ObjectId(userIdValue);
  const now = new Date();
  const note: IApplicationNote = {
    _id: new Types.ObjectId(),
    content: input.content,
    createdAt: now,
    updatedAt: now,
  };

  const updatedApplication = await Application.findOneAndUpdate(
    {
      _id: applicationId,
      userId,
      $expr: {
        $lt: [
          { $size: { $ifNull: ["$notes", []] } },
          MAX_APPLICATION_NOTES,
        ],
      },
    },
    { $push: { notes: note } },
    { new: true, runValidators: true }
  ).select("_id");

  if (!updatedApplication) {
    const applicationExists = await Application.exists({ _id: applicationId, userId });
    if (!applicationExists) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }
    throw new ApplicationServiceError(
      `An application can have at most ${MAX_APPLICATION_NOTES} notes.`,
      409,
      "NOTE_LIMIT_REACHED"
    );
  }

  return note;
};

export const deleteApplicationNote = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  noteId: Types.ObjectId
): Promise<void> => {
  const userId = new Types.ObjectId(userIdValue);
  const result = await Application.updateOne(
    {
      _id: applicationId,
      userId,
      notes: { $elemMatch: { _id: noteId } },
    },
    { $pull: { notes: { _id: noteId } } }
  );

  if (result.matchedCount > 0) return;

  const applicationExists = await Application.exists({ _id: applicationId, userId });
  if (!applicationExists) {
    throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  }
  throw new ApplicationServiceError("Application note not found.", 404, "APPLICATION_NOTE_NOT_FOUND");
};

export const addApplicationContact = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  input: CreateApplicationContactInput
): Promise<IApplicationContact> => {
  const userId = new Types.ObjectId(userIdValue);
  const now = new Date();
  const contact: IApplicationContact = {
    _id: new Types.ObjectId(),
    name: input.name,
    ...(input.role !== undefined ? { role: input.role } : {}),
    ...(input.email !== undefined ? { email: input.email.toLowerCase() } : {}),
    ...(input.phone !== undefined ? { phone: input.phone } : {}),
    ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl } : {}),
    createdAt: now,
    updatedAt: now,
  };

  const updatedApplication = await Application.findOneAndUpdate(
    {
      _id: applicationId,
      userId,
      $expr: {
        $lt: [
          { $size: { $ifNull: ["$contacts", []] } },
          MAX_APPLICATION_CONTACTS,
        ],
      },
    },
    { $push: { contacts: contact } },
    { new: true, runValidators: true }
  ).select("_id");

  if (!updatedApplication) {
    const applicationExists = await Application.exists({ _id: applicationId, userId });
    if (!applicationExists) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }
    throw new ApplicationServiceError(
      `An application can have at most ${MAX_APPLICATION_CONTACTS} contacts.`,
      409,
      "CONTACT_LIMIT_REACHED"
    );
  }

  return contact;
};

export const deleteApplicationContact = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  contactId: Types.ObjectId
): Promise<void> => {
  const userId = new Types.ObjectId(userIdValue);
  const result = await Application.updateOne(
    {
      _id: applicationId,
      userId,
      contacts: { $elemMatch: { _id: contactId } },
    },
    { $pull: { contacts: { _id: contactId } } }
  );

  if (result.matchedCount > 0) return;

  const applicationExists = await Application.exists({ _id: applicationId, userId });
  if (!applicationExists) {
    throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  }
  throw new ApplicationServiceError("Application contact not found.", 404, "APPLICATION_CONTACT_NOT_FOUND");
};

export const updateApplication = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  input: UpdateApplicationInput
): Promise<{ application: unknown; duplicateCandidates: DuplicateCandidate[] }> => {
  const userId = new Types.ObjectId(userIdValue);
  const application = await Application.findOne({ _id: applicationId, userId });
  if (!application) {
    throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  }
  if (application.archivedAt) {
    throw new ApplicationServiceError("Restore the application before editing it.", 409, "APPLICATION_ARCHIVED");
  }

  const nextSalaryMin = input.salaryMin ?? application.salaryMin;
  const nextSalaryMax = input.salaryMax ?? application.salaryMax;
  if (
    nextSalaryMin !== undefined &&
    nextSalaryMax !== undefined &&
    nextSalaryMax < nextSalaryMin
  ) {
    throw new ApplicationServiceError("Maximum salary cannot be lower than minimum salary.", 400, "INVALID_SALARY_RANGE");
  }

  if (input.resumeId !== undefined) {
    return withRequiredTransaction(async (session) => {
      const current = await Application.findOne({ _id: applicationId, userId }).session(session);
      if (!current) {
        throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
      }
      if (current.archivedAt) {
        throw new ApplicationServiceError("Restore the application before editing it.", 409, "APPLICATION_ARCHIVED");
      }

      const resumeId = input.resumeId ? new Types.ObjectId(input.resumeId) : null;
      if (resumeId) await lockActiveResumeForUser(userId, resumeId, session);
      const { offer, resumeId: _resumeId, ...ordinaryFields } = input;
      for (const [field, value] of Object.entries(ordinaryFields)) current.set(field, value);
      current.resumeId = resumeId;
      if (offer === null) {
        current.set("offer", undefined);
      } else if (offer) {
        const currentOffer = current.get("offer") as
          | { toObject?: () => Record<string, unknown> }
          | undefined;
        const currentOfferData = currentOffer?.toObject?.() ?? {};
        current.set("offer", { ...currentOfferData, ...offer });
      }

      assertEmbeddedLimits(current);
      await current.save({ session });
      const duplicateCandidates = await findDuplicateCandidates(
        userId,
        current.company,
        current.jobTitle,
        current._id,
        session
      );
      return { application: current, duplicateCandidates };
    });
  }

  const { offer, ...ordinaryFields } = input;
  for (const [field, value] of Object.entries(ordinaryFields)) {
    application.set(field, value);
  }
  if (offer === null) {
    application.set("offer", undefined);
  } else if (offer) {
    const currentOffer = application.get("offer") as
      | { toObject?: () => Record<string, unknown> }
      | undefined;
    const currentOfferData = currentOffer?.toObject?.() ?? {};
    application.set("offer", { ...currentOfferData, ...offer });
  }

  assertEmbeddedLimits(application);
  await application.save();

  const duplicateCandidates = await findDuplicateCandidates(
    userId,
    application.company,
    application.jobTitle,
    application._id
  );
  return { application, duplicateCandidates };
};

export const linkApplicationResume = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  input: LinkApplicationResumeInput
): Promise<ApplicationDocument> => {
  const userId = new Types.ObjectId(userIdValue);
  return withRequiredTransaction(async (session) => {
    const application = await Application.findOne({ _id: applicationId, userId }).session(session);
    if (!application) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }

    if (input.resumeId) await lockActiveResumeForUser(userId, input.resumeId, session);

    application.resumeId = input.resumeId;
    await application.save({ session });
    return application;
  });
};

export const moveApplicationStage = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  input: MoveApplicationStageInput
): Promise<{
  application: ApplicationDocument;
  fromStage: ApplicationStage;
  toStage: ApplicationStage;
  boardVersion: number;
}> => {
  const userId = new Types.ObjectId(userIdValue);
  await ensureApplicationBoard(userId);

  return withRequiredTransaction(async (session) => {
    const application = await Application.findOne({
      _id: applicationId,
      userId,
    }).session(session);

    if (!application) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }
    if (application.archivedAt) {
      throw new ApplicationServiceError("Archived applications cannot change stages.", 409, "APPLICATION_ARCHIVED");
    }
    if (application.__v !== input.expectedVersion) {
      throw new ApplicationServiceError("Application has changed. Refresh and try again.", 409, "STALE_APPLICATION_VERSION");
    }

    const fromStage = application.stage;
    let latestHistory: Awaited<ReturnType<typeof ApplicationStageHistory.findOne>>;
    if (isTerminalApplicationStage(fromStage)) {
      if (input.reopen !== true) {
        throw new ApplicationServiceError("Terminal applications require an explicit reopen request.", 409, "TERMINAL_STAGE");
      }
      if (!input.note) {
        throw new ApplicationServiceError("A note is required to reopen a terminal application.", 409, "STAGE_NOTE_REQUIRED");
      }
      if (isTerminalApplicationStage(input.toStage)) {
        throw new ApplicationServiceError("A terminal application cannot move directly to another terminal stage.", 409, "INVALID_STAGE_TRANSITION");
      }

      latestHistory = await ApplicationStageHistory.findOne({
        applicationId,
        userId,
      })
        .sort({ movedAt: -1, _id: -1 })
        .session(session);

      if (
        !latestHistory ||
        latestHistory.toStage !== fromStage ||
        !latestHistory.fromStage
      ) {
        throw new ApplicationServiceError("The previous stage cannot be determined from stage history.", 409, "STAGE_HISTORY_INCONSISTENT");
      }
      if (latestHistory.fromStage !== input.toStage) {
        throw new ApplicationServiceError("A terminal application can only reopen to its immediately previous stage.", 409, "INVALID_REOPEN_TARGET");
      }
    } else {
      if (input.reopen === true) {
        throw new ApplicationServiceError("The reopen flag is only valid for terminal applications.", 409, "INVALID_REOPEN_REQUEST");
      }
      if (!isAllowedApplicationStageTransition(fromStage, input.toStage)) {
        throw new ApplicationServiceError("This stage transition is not allowed.", 409, "INVALID_STAGE_TRANSITION");
      }
      if (isBackwardStageTransition(fromStage, input.toStage) && !input.note) {
        throw new ApplicationServiceError("A note is required for a backward stage correction.", 409, "STAGE_NOTE_REQUIRED");
      }

      latestHistory = await ApplicationStageHistory.findOne({
        applicationId,
        userId,
      })
        .sort({ movedAt: -1, _id: -1 })
        .session(session);

      if (latestHistory && latestHistory.toStage !== fromStage) {
        throw new ApplicationServiceError("Application stage does not match its latest history record.", 409, "STAGE_HISTORY_INCONSISTENT");
      }
    }

    const boardVersion = await incrementApplicationBoardVersion(userId, session);
    if (boardVersion === null) {
      throw new Error("Application board record is unavailable.");
    }
    let now = new Date();
    if (latestHistory) {
      const previousMovedAt = latestHistory.movedAt;
      const previousTimestamp = previousMovedAt instanceof Date
        ? previousMovedAt.getTime()
        : Number.NaN;
      if (!Number.isFinite(previousTimestamp)) {
        throw new ApplicationServiceError("The latest history timestamp is invalid; stage movement was not applied.", 409, "INVALID_HISTORY_TIMESTAMP");
      }
      if (now.getTime() < previousTimestamp) {
        now = new Date(previousTimestamp);
      }
    }

    const position = await getNextActivePosition(userId, input.toStage, session);
    const update: Record<string, unknown> = {
      $set: {
        stage: input.toStage,
        stageChangedAt: now,
        position,
      },
      $inc: { __v: 1 },
    };
    if (input.toStage === "applied" && application.appliedAt === null) {
      (update.$set as Record<string, unknown>).appliedAt = now;
    }

    const updatedApplication = await Application.findOneAndUpdate(
      {
        _id: applicationId,
        userId,
        __v: input.expectedVersion,
        archivedAt: null,
      },
      update,
      { new: true, runValidators: true, session }
    );
    if (!updatedApplication) {
      throw new ApplicationServiceError("Application changed during the stage move. Refresh and try again.", 409, "STAGE_UPDATE_CONFLICT");
    }

    await compactActiveStage(userId, fromStage, session);

    await ApplicationStageHistory.create(
      [
        {
          applicationId,
          userId,
          fromStage,
          toStage: input.toStage,
          movedAt: now,
          via: "user",
          ...(input.note ? { note: input.note } : {}),
        },
      ],
      { session }
    );

    return {
      application: updatedApplication,
      fromStage,
      toStage: input.toStage,
      boardVersion,
    };
  });
};

export const archiveApplication = async (
  userIdValue: string,
  applicationId: Types.ObjectId
): Promise<{ application: ApplicationDocument; boardVersion: number }> => {
  const userId = new Types.ObjectId(userIdValue);
  await ensureApplicationBoard(userId);
  return withRequiredTransaction(async (session) => {
    const application = await Application.findOne({ _id: applicationId, userId }).session(session);
    if (!application) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }
    if (application.archivedAt) {
      return {
        application,
        boardVersion: await getApplicationBoardVersion(userId, session),
      };
    }

    const boardVersion = await incrementApplicationBoardVersion(userId, session);
    if (boardVersion === null) {
      throw new Error("Application board record is unavailable.");
    }
    const archivedAt = new Date();
    const updatedApplication = await Application.findOneAndUpdate(
      {
        _id: applicationId,
        userId,
        archivedAt: null,
        __v: application.__v,
      },
      { $set: { archivedAt }, $inc: { __v: 1 } },
      { new: true, runValidators: true, session }
    );
    if (!updatedApplication) {
      throw new ApplicationServiceError("Application changed while it was being archived.", 409, "APPLICATION_UPDATE_CONFLICT");
    }
    await compactActiveStage(userId, application.stage, session);
    return { application: updatedApplication, boardVersion };
  });
};

export const restoreApplication = async (
  userIdValue: string,
  applicationId: Types.ObjectId
): Promise<{ application: ApplicationDocument; boardVersion: number }> => {
  const userId = new Types.ObjectId(userIdValue);
  await ensureApplicationBoard(userId);
  return withRequiredTransaction(async (session) => {
    const application = await Application.findOne({ _id: applicationId, userId }).session(session);
    if (!application) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }
    if (!application.archivedAt) {
      return {
        application,
        boardVersion: await getApplicationBoardVersion(userId, session),
      };
    }

    const boardVersion = await incrementApplicationBoardVersion(userId, session);
    if (boardVersion === null) {
      throw new Error("Application board record is unavailable.");
    }
    const position = await getNextActivePosition(userId, application.stage, session);
    const updatedApplication = await Application.findOneAndUpdate(
      {
        _id: applicationId,
        userId,
        archivedAt: application.archivedAt,
        __v: application.__v,
      },
      {
        $set: { archivedAt: null, position },
        $inc: { __v: 1 },
      },
      { new: true, runValidators: true, session }
    );
    if (!updatedApplication) {
      throw new ApplicationServiceError("Application changed while it was being restored.", 409, "APPLICATION_UPDATE_CONFLICT");
    }
    return { application: updatedApplication, boardVersion };
  });
};

export const deleteApplication = async (
  userIdValue: string,
  applicationId: Types.ObjectId
): Promise<void> => {
  const userId = new Types.ObjectId(userIdValue);
  await ensureApplicationBoard(userId);
  await withRequiredTransaction(async (session) => {
    const application = await Application.findOne({ _id: applicationId, userId }).session(session);
    if (!application) {
      throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
    }
    if (!application.archivedAt) {
      const boardVersion = await incrementApplicationBoardVersion(userId, session);
      if (boardVersion === null) {
        throw new Error("Application board record is unavailable.");
      }
    }
    await ApplicationStageHistory.deleteMany({
      applicationId: application._id,
      userId,
    }).session(session);
    await Event.deleteMany({ applicationId: application._id, userId }).session(session);
    await Application.deleteOne({ _id: application._id, userId }).session(session);
    if (!application.archivedAt) {
      await compactActiveStage(userId, application.stage, session);
    }
  });
};

export const getApplicationHistory = async (
  userIdValue: string,
  applicationId: Types.ObjectId,
  query: HistoryQuery
): Promise<{ items: unknown[]; page: { limit: number; nextCursor: string | null } }> => {
  const userId = new Types.ObjectId(userIdValue);
  const applicationExists = await Application.exists({ _id: applicationId, userId });
  if (!applicationExists) {
    throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  }

  const filter: HistoryFilter = { applicationId, userId };
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor, "history");
    if (typeof cursor.value !== "string") {
      throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
    }
    const movedAt = new Date(cursor.value);
    if (Number.isNaN(movedAt.getTime())) {
      throw new ApplicationServiceError("Invalid pagination cursor.", 400, "INVALID_CURSOR");
    }
    filter.$or = [
      { movedAt: { $lt: movedAt } },
      { movedAt, _id: { $lt: new Types.ObjectId(cursor.id) } },
    ];
  }

  const results = await ApplicationStageHistory.find(filter as never)
    .sort({ movedAt: -1, _id: -1 })
    .limit(query.limit + 1)
    .lean();
  const hasMore = results.length > query.limit;
  const items = hasMore ? results.slice(0, query.limit) : results;
  const last = items.at(-1);
  const nextCursor =
    hasMore && last
      ? encodeCursor({
          kind: "history",
          id: last._id.toString(),
          value: last.movedAt.toISOString(),
        })
      : null;

  return { items, page: { limit: query.limit, nextCursor } };
};
