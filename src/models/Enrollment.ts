import { InferSchemaType, model, models, Schema, Types } from "mongoose";
import { CourseEnrollmentSource, EnrollmentStatus } from "@/models/enums";

const EnrollmentSchema = new Schema(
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
    source: {
      type: String,
      enum: Object.values(CourseEnrollmentSource),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(EnrollmentStatus),
      default: EnrollmentStatus.ACTIVE,
      required: true,
    },
  },
  { timestamps: true, versionKey: false }
);

EnrollmentSchema.index({ academyId: 1, studentId: 1, courseId: 1 }, { unique: true });
EnrollmentSchema.index({ academyId: 1, studentId: 1, status: 1 });

export type EnrollmentDocument = InferSchemaType<typeof EnrollmentSchema> & {
  _id: Types.ObjectId;
};

export const Enrollment = models.Enrollment || model("Enrollment", EnrollmentSchema);
