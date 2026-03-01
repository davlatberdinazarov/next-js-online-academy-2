import { InferSchemaType, model, models, Schema, Types } from "mongoose";
import { AcademyStatus } from "@/models/enums";

const AcademySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    ownerAdminUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: Object.values(AcademyStatus),
      default: AcademyStatus.ACTIVE,
      required: true,
    },
    archivedAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

AcademySchema.index({ status: 1, createdAt: -1 });

export type AcademyDocument = InferSchemaType<typeof AcademySchema> & {
  _id: Types.ObjectId;
};

export const Academy = models.Academy || model("Academy", AcademySchema);
