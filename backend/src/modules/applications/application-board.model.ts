import { Schema, model, type HydratedDocument, type Types } from "mongoose";

export interface IApplicationBoard {
  userId: Types.ObjectId;
  version: number;
}

export type ApplicationBoardDocument = HydratedDocument<IApplicationBoard>;

const applicationBoardSchema = new Schema<IApplicationBoard>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    version: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: false }
);

const ApplicationBoard = model<IApplicationBoard>(
  "ApplicationBoard",
  applicationBoardSchema
);

export default ApplicationBoard;
