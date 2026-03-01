import { InferSchemaType, model, models, Schema, Types } from "mongoose";
import { AcademyMemberRole, UserStatus } from "@/models/enums";

const AcademyMemberSchema = new Schema(
  {
    academyId: {
      type: Schema.Types.ObjectId,
      ref: "Academy",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: Object.values(AcademyMemberRole),
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(UserStatus),
      default: UserStatus.ACTIVE,
      required: true,
    },
    assignedCourseIds: {
      type: [Schema.Types.ObjectId],
      ref: "Course",
      default: [],
    },
  },
  { timestamps: true, versionKey: false }
);

AcademyMemberSchema.index({ academyId: 1, userId: 1 }, { unique: true });
AcademyMemberSchema.index({ academyId: 1, role: 1, status: 1 });
AcademyMemberSchema.index({ userId: 1 }, { unique: true });

export type AcademyMemberDocument = InferSchemaType<typeof AcademyMemberSchema> & {
  _id: Types.ObjectId;
};

export const AcademyMember =
  models.AcademyMember || model("AcademyMember", AcademyMemberSchema);
