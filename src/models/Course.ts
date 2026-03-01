import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const CourseSchema = new Schema(
  {
    academyId: {
      type: Schema.Types.ObjectId,
      ref: "Academy",
      required: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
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
    mentorIds: {
      type: [Schema.Types.ObjectId],
      ref: "User",
      default: [],
    },
    isFree: {
      type: Boolean,
      default: false,
      required: true,
    },
    price: {
      type: Number,
      min: 0,
      default: 0,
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

CourseSchema.index({ academyId: 1, slug: 1 }, { unique: true });
CourseSchema.index({ academyId: 1, published: 1, deletedAt: 1 });

export type CourseDocument = InferSchemaType<typeof CourseSchema> & {
  _id: Types.ObjectId;
};

export const Course = models.Course || model("Course", CourseSchema);
