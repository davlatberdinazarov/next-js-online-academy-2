import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const LessonCommentSchema = new Schema(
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
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    editedAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

LessonCommentSchema.index({ lessonId: 1, createdAt: -1 });
LessonCommentSchema.index({ academyId: 1, studentId: 1, createdAt: -1 });

export type LessonCommentDocument = InferSchemaType<typeof LessonCommentSchema> & {
  _id: Types.ObjectId;
};

export const LessonComment =
  models.LessonComment || model("LessonComment", LessonCommentSchema);
