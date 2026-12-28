import { Types, type ClientSession } from "mongoose";
import Application from "./applications.model.js";
import ApplicationBoard from "./application-board.model.js";
import type { ApplicationStage } from "./applications.types.js";

interface PositionableApplication {
  _id: Types.ObjectId;
  position: number;
  __v: number;
}

export class ApplicationPositionConflictError extends Error {
  constructor() {
    super("Application positions changed while the board was being updated.");
    this.name = "ApplicationPositionConflictError";
  }
}

export const ensureApplicationBoard = async (
  userId: Types.ObjectId
): Promise<void> => {
  try {
    await ApplicationBoard.updateOne(
      { _id: userId },
      { $setOnInsert: { _id: userId, userId, version: 0 } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    const candidate = error as { code?: number };
    if (candidate?.code !== 11000) throw error;
    // A concurrent request may have created this user's unique board record.
    const boardExists = await ApplicationBoard.exists({ _id: userId });
    if (!boardExists) throw error;
  }
};

export const getApplicationBoardVersion = async (
  userId: Types.ObjectId,
  session?: ClientSession
): Promise<number> => {
  let query = ApplicationBoard.findOne({ _id: userId }).select("version");
  if (session) query = query.session(session);
  const board = await query.lean();
  return board?.version ?? 0;
};

export const incrementApplicationBoardVersion = async (
  userId: Types.ObjectId,
  session: ClientSession,
  expectedVersion?: number
): Promise<number | null> => {
  const filter: Record<string, unknown> = { _id: userId };
  if (expectedVersion !== undefined) filter.version = expectedVersion;

  const board = await ApplicationBoard.findOneAndUpdate(
    filter as never,
    { $inc: { version: 1 } },
    { new: true, session }
  );
  return board?.version ?? null;
};

export const getNextActivePosition = async (
  userId: Types.ObjectId,
  stage: ApplicationStage,
  session: ClientSession
): Promise<number> => {
  const lastApplication = await Application.findOne({
    userId,
    stage,
    archivedAt: null,
  })
    .sort({ position: -1, _id: -1 })
    .select("position")
    .session(session)
    .lean();
  return (lastApplication?.position ?? -1) + 1;
};

export const assignDensePositions = async (
  userId: Types.ObjectId,
  stage: ApplicationStage,
  orderedApplications: readonly PositionableApplication[],
  session: ClientSession
): Promise<void> => {
  const operations = orderedApplications.flatMap((application, position) =>
    application.position === position
      ? []
      : [
          {
            updateOne: {
              filter: {
                _id: application._id,
                userId,
                stage,
                archivedAt: null,
                __v: application.__v,
              },
              update: {
                $set: { position },
                $inc: { __v: 1 },
              },
            },
          },
        ]
  );
  if (operations.length === 0) return;

  const result = await Application.bulkWrite(operations, {
    ordered: true,
    session,
  });
  if (result.matchedCount !== operations.length) {
    throw new ApplicationPositionConflictError();
  }
};

export const compactActiveStage = async (
  userId: Types.ObjectId,
  stage: ApplicationStage,
  session: ClientSession
): Promise<void> => {
  const applications = await Application.find({
    userId,
    stage,
    archivedAt: null,
  })
    .select("position __v")
    .sort({ position: 1, _id: 1 })
    .session(session)
    .lean();

  await assignDensePositions(userId, stage, applications, session);
};
