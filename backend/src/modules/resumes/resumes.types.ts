import type { Types } from "mongoose";

export const RESUME_RESOURCE_TYPE = "raw" as const;
export const RESUME_DELIVERY_TYPE = "authenticated" as const;
export const MAX_RESUME_FILE_SIZE_BYTES = 2 * 1024 * 1024;
export const RESUME_DOWNLOAD_TTL_SECONDS = 5 * 60;

export interface IResume {
  userId: Types.ObjectId;
  title: string;
  storageId: string;
  resourceType: typeof RESUME_RESOURCE_TYPE;
  deliveryType: typeof RESUME_DELIVERY_TYPE;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResumeMetadata {
  _id: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeDownloadData {
  url: string;
  expiresAt: string;
  expiresInSeconds: number;
}
