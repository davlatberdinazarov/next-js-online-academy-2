import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const LessonSchema = new Schema(
  {
    academyId: {
      type: Schema.Types.ObjectId,
      ref: "Academy",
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
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    videoAssetId: {
      type: String,
      required: true,
      trim: true,
    },
    durationSec: {
      type: Number,
      required: true,
      min: 1,
    },
    isPreview: {
      type: Boolean,
      default: false,
      required: true,
    },
    published: {
      type: Boolean,
      default: false,
      required: true,
    },
    deletedAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

LessonSchema.index({ moduleId: 1, order: 1 }, { unique: true });
LessonSchema.index({ academyId: 1, courseId: 1, moduleId: 1, deletedAt: 1 });

export type LessonDocument = InferSchemaType<typeof LessonSchema> & {
  _id: Types.ObjectId;
};

export const Lesson = models.Lesson || model("Lesson", LessonSchema);
