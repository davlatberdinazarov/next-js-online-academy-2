import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const LessonProgressSchema = new Schema(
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
    lessonId: {
      type: Schema.Types.ObjectId,
      ref: "Lesson",
      required: true,
      index: true,
    },
    watchedSec: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },
    completionRatio: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
      required: true,
    },
    completedAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

LessonProgressSchema.index({ studentId: 1, lessonId: 1 }, { unique: true });
LessonProgressSchema.index({ academyId: 1, studentId: 1, moduleId: 1, completedAt: 1 });

export type LessonProgressDocument = InferSchemaType<typeof LessonProgressSchema> & {
  _id: Types.ObjectId;
};

export const LessonProgress =
  models.LessonProgress || model("LessonProgress", LessonProgressSchema);
