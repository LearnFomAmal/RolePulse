import { Schema, model, type HydratedDocument } from "mongoose";
import {
  APPLICATION_STAGES,
  STAGE_VIA_VALUES,
  type IApplicationStageHistory,
} from "./applications.types.js";

export type ApplicationStageHistoryDocument = HydratedDocument<IApplicationStageHistory>;

const applicationStageHistorySchema = new Schema<IApplicationStageHistory>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
      immutable: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    fromStage: {
      type: String,
      enum: [...APPLICATION_STAGES, null],
      default: null,
    },
    toStage: {
      type: String,
      enum: APPLICATION_STAGES,
      required: true,
    },
    movedAt: { type: Date, required: true },
    via: {
      type: String,
      enum: STAGE_VIA_VALUES,
      required: true,
    },
    note: { type: String, trim: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

applicationStageHistorySchema.index({ applicationId: 1, movedAt: -1, _id: -1 });
applicationStageHistorySchema.index({ userId: 1, toStage: 1, movedAt: -1 });

const ApplicationStageHistory = model<IApplicationStageHistory>(
  "ApplicationStageHistory",
  applicationStageHistorySchema
);

export default ApplicationStageHistory;
