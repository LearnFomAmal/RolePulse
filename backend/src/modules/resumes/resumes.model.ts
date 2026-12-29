import { Schema, model, type HydratedDocument } from "mongoose";
import {
  RESUME_DELIVERY_TYPE,
  RESUME_RESOURCE_TYPE,
  type IResume,
} from "./resumes.types.js";

export type ResumeDocument = HydratedDocument<IResume>;

const resumeSchema = new Schema<IResume>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    storageId: { type: String, required: true },
    resourceType: {
      type: String,
      enum: [RESUME_RESOURCE_TYPE],
      required: true,
      default: RESUME_RESOURCE_TYPE,
    },
    deliveryType: {
      type: String,
      enum: [RESUME_DELIVERY_TYPE],
      required: true,
      default: RESUME_DELIVERY_TYPE,
    },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1, validate: Number.isInteger },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

resumeSchema.index({ userId: 1, archivedAt: 1, createdAt: -1 });
resumeSchema.index({ userId: 1, title: 1 }, { unique: true });

const Resume = model<IResume>("Resume", resumeSchema);

export default Resume;
