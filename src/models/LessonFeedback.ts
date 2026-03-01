import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const LessonFeedbackSchema = new Schema(
  {
    academyId: {
      type: Schema.Types.ObjectId,
      ref: "Academy",
      required: true,
      index: true,
    },
    lessonId: {
      type: Schema.Types.ObjectId,
      ref: "Lesson",
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    mentorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
  },
  { timestamps: true, versionKey: false }
);

LessonFeedbackSchema.index({ lessonId: 1, studentId: 1, mentorId: 1 }, { unique: true });
LessonFeedbackSchema.index({ academyId: 1, mentorId: 1, createdAt: -1 });

export type LessonFeedbackDocument = InferSchemaType<typeof LessonFeedbackSchema> & {
  _id: Types.ObjectId;
};

export const LessonFeedback =
  models.LessonFeedback || model("LessonFeedback", LessonFeedbackSchema);
