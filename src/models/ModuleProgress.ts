import { InferSchemaType, model, models, Schema, Types } from "mongoose";
import { ModuleProgressStatus } from "@/models/enums";

const ModuleProgressSchema = new Schema(
  {
    academyId: {
      type: Schema.Types.ObjectId,
      ref: "Academy",
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    courseId: {
      type: Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    moduleId: {
      type: Schema.Types.ObjectId,
      ref: "CourseModule",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(ModuleProgressStatus),
      default: ModuleProgressStatus.LOCKED,
      required: true,
      index: true,
    },
    completionRequestedAt: {
      type: Date,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: {
      type: Date,
    },
    rejectedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    rejectedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
    version: {
      type: Number,
      default: 0,
      required: true,
    },
  },
  { timestamps: true, versionKey: false }
);

ModuleProgressSchema.index({ studentId: 1, moduleId: 1 }, { unique: true });
ModuleProgressSchema.index({ academyId: 1, status: 1, updatedAt: -1 });

export type ModuleProgressDocument = InferSchemaType<typeof ModuleProgressSchema> & {
  _id: Types.ObjectId;
};

export const ModuleProgress =
  models.ModuleProgress || model("ModuleProgress", ModuleProgressSchema);
