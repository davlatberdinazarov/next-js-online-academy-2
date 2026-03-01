import { InferSchemaType, model, models, Schema, Types } from "mongoose";
import {
  AcademyMemberRole,
  ProgressionDecision,
} from "@/models/enums";

const ProgressionApprovalSchema = new Schema(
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
    decision: {
      type: String,
      enum: Object.values(ProgressionDecision),
      required: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    actorRole: {
      type: String,
      enum: [AcademyMemberRole.ADMIN, AcademyMemberRole.MENTOR],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true, versionKey: false }
);

ProgressionApprovalSchema.index({ studentId: 1, moduleId: 1, createdAt: -1 });
ProgressionApprovalSchema.index({ academyId: 1, actorId: 1, createdAt: -1 });

export type ProgressionApprovalDocument = InferSchemaType<
  typeof ProgressionApprovalSchema
> & {
  _id: Types.ObjectId;
};

export const ProgressionApproval =
  models.ProgressionApproval ||
  model("ProgressionApproval", ProgressionApprovalSchema);
