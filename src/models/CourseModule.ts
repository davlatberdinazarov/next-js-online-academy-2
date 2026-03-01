import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const CourseModuleSchema = new Schema(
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
    description: {
      type: String,
      default: "",
      trim: true,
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

CourseModuleSchema.index({ courseId: 1, order: 1 }, { unique: true });
CourseModuleSchema.index({ academyId: 1, courseId: 1, deletedAt: 1 });

export type CourseModuleDocument = InferSchemaType<typeof CourseModuleSchema> & {
  _id: Types.ObjectId;
};

export const CourseModule =
  models.CourseModule || model("CourseModule", CourseModuleSchema);
