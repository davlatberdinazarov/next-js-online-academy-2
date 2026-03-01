import { InferSchemaType, model, models, Schema } from "mongoose";
import { GlobalRole, UserStatus } from "@/models/enums";

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    globalRole: {
      type: String,
      enum: Object.values(GlobalRole),
      default: GlobalRole.NONE,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(UserStatus),
      default: UserStatus.ACTIVE,
      required: true,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

export type UserDocument = InferSchemaType<typeof UserSchema>;

export const User = models.User || model("User", UserSchema);
