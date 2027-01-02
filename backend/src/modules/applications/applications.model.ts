import { Schema, model, type HydratedDocument } from "mongoose";
import {
  APPLICATION_STAGES,
  JOB_SOURCES,
  WORK_TYPES,
  type IApplication,
} from "./applications.types.js";

export const MAX_JOB_DESCRIPTION_LENGTH = 50_000;
export const MAX_APPLICATION_NOTES = 30;
export const MAX_APPLICATION_NOTE_CONTENT_LENGTH = 2_000;
export const MAX_APPLICATION_CONTACTS = 10;

export type ApplicationDocument = HydratedDocument<IApplication>;

const offerSchema = new Schema(
  {
    fixedPay: {
      type: Number,
      min: 0,
      validate: { validator: Number.isInteger, message: "Fixed pay must be a whole currency unit." },
    },
    variablePay: {
      type: Number,
      min: 0,
      validate: { validator: Number.isInteger, message: "Variable pay must be a whole currency unit." },
    },
    joiningBonus: {
      type: Number,
      min: 0,
      validate: { validator: Number.isInteger, message: "Joining bonus must be a whole currency unit." },
    },
    noticePeriodDays: {
      type: Number,
      min: 0,
      validate: { validator: Number.isInteger, message: "Notice period must be a whole number of days." },
    },
    joiningDate: { type: Date },
    notes: { type: String },
  },
  { _id: false }
);

const aiMatchSchema = new Schema(
  {
    score: { type: Number, required: true, min: 0, max: 100, validate: { validator: Number.isInteger, message: "Match score must be a whole number." } },
    matchedSkills: { type: [String], required: true, default: [] },
    missingSkills: { type: [String], required: true, default: [] },
    analyzedAt: { type: Date, required: true },
    inputHash: { type: String, required: true },
  },
  { _id: false }
);

const noteSchema = new Schema(
  {
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_APPLICATION_NOTE_CONTENT_LENGTH,
    },
  },
  { timestamps: true }
);

const contactSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    linkedinUrl: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

const applicationSchema = new Schema<IApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: false,
    },
    company: { type: String, required: true, trim: true },
    jobTitle: { type: String, required: true, trim: true },
    jobLink: { type: String, trim: true },
    location: { type: String, trim: true },
    workType: { type: String, enum: WORK_TYPES },
    source: { type: String, enum: JOB_SOURCES },
    salaryMin: {
      type: Number,
      min: 0,
      validate: { validator: Number.isInteger, message: "Minimum salary must be a whole currency unit." },
    },
    salaryMax: {
      type: Number,
      min: 0,
      validate: { validator: Number.isInteger, message: "Maximum salary must be a whole currency unit." },
    },
    salaryCurrency: { type: String, trim: true, uppercase: true },
    experienceYearsMin: { type: Number, min: 0 },
    jobDescription: {
      type: String,
      maxlength: MAX_JOB_DESCRIPTION_LENGTH,
    },
    stage: {
      type: String,
      enum: APPLICATION_STAGES,
      required: true,
      default: "wishlist",
    },
    // Intentionally has no default: the creation service must set this value.
    stageChangedAt: { type: Date, required: true },
    position: { type: Number, required: true, default: 0 },
    appliedAt: { type: Date, default: null },
    resumeId: {
      type: Schema.Types.ObjectId,
      ref: "Resume",
      default: null,
    },
    offer: { type: offerSchema, default: undefined },
    aiMatch: { type: aiMatchSchema, default: null },
    notes: {
      type: [noteSchema],
      default: [],
      validate: {
        validator: (notes: unknown[]) => notes.length <= MAX_APPLICATION_NOTES,
        message: `An application can have at most ${MAX_APPLICATION_NOTES} notes.`,
      },
    },
    contacts: {
      type: [contactSchema],
      default: [],
      validate: {
        validator: (contacts: unknown[]) =>
          contacts.length <= MAX_APPLICATION_CONTACTS,
        message: `An application can have at most ${MAX_APPLICATION_CONTACTS} contacts.`,
      },
    },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

applicationSchema.index(
  { userId: 1, stage: 1, position: 1, _id: 1 },
  { partialFilterExpression: { archivedAt: null } }
);
applicationSchema.index(
  { userId: 1, archivedAt: 1, updatedAt: -1, _id: -1 },
  { partialFilterExpression: { archivedAt: { $type: "date" } } }
);
applicationSchema.index({ userId: 1, appliedAt: 1 });
applicationSchema.index({ userId: 1, company: 1, jobTitle: 1 });
applicationSchema.index({ userId: 1, resumeId: 1 });

const Application = model<IApplication>("Application", applicationSchema);

export default Application;
