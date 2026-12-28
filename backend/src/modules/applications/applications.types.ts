import type { Types } from "mongoose";

export const APPLICATION_STAGES = [
  "wishlist",
  "applied",
  "oa",
  "interview",
  "offer",
  "accepted",
  "declined",
  "rejected",
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export const WORK_TYPES = ["remote", "hybrid", "onsite"] as const;

export type WorkType = (typeof WORK_TYPES)[number];

export const JOB_SOURCES = [
  "linkedin",
  "company_website",
  "referral",
  "recruiter",
  "job_board",
  "other",
] as const;

export type JobSource = (typeof JOB_SOURCES)[number];

export const STAGE_VIA_VALUES = ["user", "import", "system"] as const;

export type StageVia = (typeof STAGE_VIA_VALUES)[number];

export interface IApplicationOffer {
  fixedPay?: number;
  variablePay?: number;
  joiningBonus?: number;
  noticePeriodDays?: number;
  joiningDate?: Date;
  notes?: string;
}

export interface IApplicationAiMatch {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  analyzedAt: Date;
  inputHash: string;
}

export interface IApplicationNote {
  _id: Types.ObjectId;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IApplicationContact {
  _id: Types.ObjectId;
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IApplication {
  userId: Types.ObjectId;
  company: string;
  jobTitle: string;
  jobLink?: string;
  location?: string;
  workType?: WorkType;
  source?: JobSource;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  experienceYearsMin?: number;
  jobDescription?: string;
  stage: ApplicationStage;
  stageChangedAt: Date;
  position: number;
  appliedAt: Date | null;
  resumeId: Types.ObjectId | null;
  offer?: IApplicationOffer;
  aiMatch: IApplicationAiMatch | null;
  notes: IApplicationNote[];
  contacts: IApplicationContact[];
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IApplicationStageHistory {
  applicationId: Types.ObjectId;
  userId: Types.ObjectId;
  fromStage: ApplicationStage | null;
  toStage: ApplicationStage;
  movedAt: Date;
  via: StageVia;
  note?: string;
  createdAt: Date;
}
