import { Schema, model, type Types } from "mongoose";

export interface IAiUsage {
  userId: Types.ObjectId;
  month: string;
  used: number;
  createdAt: Date;
  updatedAt: Date;
}

const aiUsageSchema = new Schema<IAiUsage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    used: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
  },
  { timestamps: true }
);

aiUsageSchema.index({ userId: 1, month: 1 }, { unique: true });

const AiUsage = model<IAiUsage>("AiUsage", aiUsageSchema);
export default AiUsage;
