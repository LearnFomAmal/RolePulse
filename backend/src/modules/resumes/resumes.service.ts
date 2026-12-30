import { randomUUID } from "node:crypto";
import { basename, extname } from "node:path";
import mongoose, { Types, type ClientSession } from "mongoose";
import Application from "../applications/applications.model.js";
import cloudinary from "../../config/cloudinary.js";
import Resume from "./resumes.model.js";
import {
  RESUME_DELIVERY_TYPE,
  RESUME_DOWNLOAD_TTL_SECONDS,
  RESUME_RESOURCE_TYPE,
  type IResume,
  type ResumeDownloadData,
  type ResumeMetadata,
} from "./resumes.types.js";

export class ResumeServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string
  ) {
    super(message);
    this.name = "ResumeServiceError";
  }
}

interface ResumeFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

type DiagnosticRecord = Record<string, unknown>;

const asRecord = (value: unknown): DiagnosticRecord | null =>
  value !== null && typeof value === "object" ? value as DiagnosticRecord : null;

const safeDiagnosticString = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const credentials = [process.env.CLOUDINARY_API_SECRET, process.env.CLOUDINARY_API_KEY]
    .filter((credential): credential is string => Boolean(credential));
  const redacted = credentials.reduce((message, credential) => message.split(credential).join("[REDACTED]"), value);
  return redacted
    .replace(/((?:authorization|api[_ -]?(?:key|secret)|password|token|credential)\s*[:=]\s*)([^\s,;]+)/gi, "$1[REDACTED]")
    .slice(0, 8_000);
};

const safeDiagnosticValue = (value: unknown, depth = 0): unknown => {
  if (depth > 4) return "[truncated]";
  if (typeof value === "string") return safeDiagnosticString(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => safeDiagnosticValue(item, depth + 1));
  const record = asRecord(value);
  if (!record) return undefined;
  return Object.fromEntries(Object.entries(record).slice(0, 40).map(([key, entry]) => [
    key,
    /authorization|api[_ -]?(?:key|secret)|password|token|credential|file|buffer/i.test(key)
      ? "[REDACTED]"
      : safeDiagnosticValue(entry, depth + 1),
  ]));
};

const readHeader = (headers: DiagnosticRecord | null, name: string): string | undefined => {
  if (!headers) return undefined;
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
  return safeDiagnosticString(Array.isArray(entry) ? entry[0] : entry);
};

const cloudinaryUploadDiagnostics = (error: unknown): DiagnosticRecord => {
  const root = asRecord(error);
  const nestedError = asRecord(root?.error);
  const details = nestedError ?? root;
  const response = asRecord(details?.response) ?? asRecord(root?.response);
  const headers = asRecord(response?.headers) ?? asRecord(details?.headers) ?? asRecord(root?.headers);
  const responseBody = details?.response_body ?? details?.responseBody ?? details?.body ?? response?.body ?? response?.data ?? root?.response_body ?? root?.responseBody ?? root?.body;
  const httpCode = details?.http_code ?? root?.http_code ?? response?.statusCode ?? response?.status;
  const requestId = details?.request_id ?? details?.requestId ?? root?.request_id ?? root?.requestId
    ?? readHeader(headers, "x-request-id") ?? readHeader(headers, "x-cld-request-id");

  return {
    message: safeDiagnosticString(details?.message ?? root?.message),
    http_code: typeof httpCode === "number" || typeof httpCode === "string" ? httpCode : undefined,
    name: safeDiagnosticString(details?.name ?? root?.name),
    responseBody: responseBody === undefined ? undefined : safeDiagnosticValue(responseBody),
    xCldError: readHeader(headers, "x-cld-error"),
    requestId: safeDiagnosticString(requestId),
  };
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

const withResumeTransaction = async <T>(
  operation: (session: ClientSession) => Promise<T>
): Promise<T> => {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await operation(session);
    }, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupported(error)) {
      throw new ResumeServiceError(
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

const toMetadata = (resume: IResume & { _id: Types.ObjectId }): ResumeMetadata => ({
  _id: resume._id.toString(),
  title: resume.title,
  originalName: resume.originalName,
  mimeType: resume.mimeType,
  sizeBytes: resume.sizeBytes,
  archivedAt: resume.archivedAt?.toISOString() ?? null,
  createdAt: resume.createdAt.toISOString(),
  updatedAt: resume.updatedAt.toISOString(),
});

const throwIfDuplicateTitle = (error: unknown): never => {
  if (
    error && typeof error === "object" &&
    "code" in error && error.code === 11000
  ) {
    throw new ResumeServiceError(
      "A resume with this title already exists.",
      409,
      "RESUME_TITLE_EXISTS"
    );
  }
  throw error;
};

const uploadBuffer = (
  file: ResumeFile,
  userId: string
): Promise<{ public_id: string }> => {
  const extension = extname(file.originalname).toLowerCase();
  const publicId = `rolepulse/resumes/${userId}/${randomUUID()}${extension}`;
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: RESUME_RESOURCE_TYPE,
        type: RESUME_DELIVERY_TYPE,
        overwrite: false,
        use_filename: false,
      },
      (error, result) => {
        if (error) reject(error);
        else if (!result?.public_id) reject(new Error("Cloudinary returned no public ID."));
        else resolve({ public_id: result.public_id });
      }
    );
    stream.end(file.buffer);
  });
};

const deleteCloudinaryAsset = async (storageId: string): Promise<void> => {
  const result = await cloudinary.uploader.destroy(storageId, {
    resource_type: RESUME_RESOURCE_TYPE,
    type: RESUME_DELIVERY_TYPE,
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found") {
    throw new Error(`Cloudinary did not delete the resume asset: ${result.result}.`);
  }
};

export const createResume = async (
  userId: string,
  title: string,
  file: ResumeFile
): Promise<ResumeMetadata> => {
  const normalizedTitle = title.trim();
  if (await Resume.exists({ userId, title: normalizedTitle })) {
    throw new ResumeServiceError("A resume with this title already exists.", 409, "RESUME_TITLE_EXISTS");
  }

  let uploaded: { public_id: string };
  try {
    uploaded = await uploadBuffer(file, userId);
  } catch (error) {
    console.error("Cloudinary resume upload failed:", cloudinaryUploadDiagnostics(error));
    throw new ResumeServiceError("The resume could not be uploaded to secure storage.", 502, "RESUME_UPLOAD_FAILED");
  }

  try {
    const resume = await Resume.create({
      userId: new Types.ObjectId(userId),
      title: normalizedTitle,
      storageId: uploaded.public_id,
      resourceType: RESUME_RESOURCE_TYPE,
      deliveryType: RESUME_DELIVERY_TYPE,
      originalName: basename(file.originalname),
      mimeType: file.mimetype,
      sizeBytes: file.size,
      archivedAt: null,
    });
    return toMetadata(resume);
  } catch (error) {
    try {
      await deleteCloudinaryAsset(uploaded.public_id);
    } catch (cleanupError) {
      console.error("Cloudinary cleanup failed after resume metadata creation failed:", cleanupError);
    }
    return throwIfDuplicateTitle(error);
  }
};

export const listResumes = async (userId: string): Promise<ResumeMetadata[]> => {
  const resumes = await Resume.find({ userId, archivedAt: null })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  return resumes.map((resume) => toMetadata(resume as IResume & { _id: Types.ObjectId }));
};

export const getResume = async (
  userId: string,
  resumeId: Types.ObjectId
): Promise<ResumeMetadata> => {
  const resume = await Resume.findOne({ _id: resumeId, userId }).lean();
  if (!resume) throw new ResumeServiceError("Resume not found.", 404, "RESUME_NOT_FOUND");
  return toMetadata(resume as IResume & { _id: Types.ObjectId });
};

export const getResumeDownload = async (
  userId: string,
  resumeId: Types.ObjectId
): Promise<ResumeDownloadData> => {
  const resume = await Resume.findOne({ _id: resumeId, userId });
  if (!resume) throw new ResumeServiceError("Resume not found.", 404, "RESUME_NOT_FOUND");
  const now = Math.floor(Date.now() / 1_000);
  const expiresAt = now + RESUME_DOWNLOAD_TTL_SECONDS;
  const format = extname(resume.originalName).slice(1).toLowerCase();
  const url = cloudinary.utils.private_download_url(resume.storageId, format, {
    resource_type: resume.resourceType,
    type: resume.deliveryType,
    expires_at: expiresAt,
  });
  return {
    url,
    expiresAt: new Date(expiresAt * 1_000).toISOString(),
    expiresInSeconds: RESUME_DOWNLOAD_TTL_SECONDS,
  };
};

export const archiveResume = async (
  userId: string,
  resumeId: Types.ObjectId
): Promise<ResumeMetadata> => {
  const archivedAt = new Date();
  const updated = await Resume.findOneAndUpdate(
    { _id: resumeId, userId, archivedAt: null },
    { $set: { archivedAt }, $inc: { __v: 1 } },
    { new: true, runValidators: true }
  );
  if (updated) return toMetadata(updated);

  const existing = await Resume.findOne({ _id: resumeId, userId });
  if (!existing) throw new ResumeServiceError("Resume not found.", 404, "RESUME_NOT_FOUND");
  return toMetadata(existing);
};

export const permanentlyDeleteResume = async (
  userId: string,
  resumeId: Types.ObjectId
): Promise<void> => {
  await withResumeTransaction(async (session) => {
    const resume = await Resume.findOne({ _id: resumeId, userId }).session(session);
    if (!resume) throw new ResumeServiceError("Resume not found.", 404, "RESUME_NOT_FOUND");

    // This write serializes deletion against the link transaction, which also writes this resume row.
    const locked = await Resume.updateOne(
      { _id: resumeId, userId },
      { $inc: { __v: 1 } },
      { session }
    );
    if (locked.matchedCount !== 1) {
      throw new ResumeServiceError("Resume changed during deletion. Try again.", 409, "RESUME_UPDATE_CONFLICT");
    }

    const linkedApplication = await Application.exists({ userId, resumeId }).session(session);
    if (linkedApplication) {
      throw new ResumeServiceError(
        "This resume is linked to an application. Unlink it before permanently deleting it.",
        409,
        "RESUME_IN_USE"
      );
    }

    // Cloudinary cannot join the MongoDB transaction; a later Mongo commit failure can leave metadata for a missing asset.
    try {
      await deleteCloudinaryAsset(resume.storageId);
    } catch (error) {
      console.error("Cloudinary resume deletion failed:", error);
      throw new ResumeServiceError("The resume could not be deleted from secure storage.", 502, "RESUME_DELETE_FAILED");
    }

    await Resume.deleteOne({ _id: resumeId, userId }).session(session);
  });
};

