import { InferSchemaType, model, models, Schema, Types } from "mongoose";

const AuditLogSchema = new Schema(
  {
    academyId: {
      type: Schema.Types.ObjectId,
      ref: "Academy",
      index: true,
      default: null,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
    },
    resourceId: {
      type: Schema.Types.ObjectId,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ip: {
      type: String,
      default: "",
      trim: true,
    },
    ua: {
      type: String,
      default: "",
      trim: true,
    },
    at: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
  },
  { timestamps: false, versionKey: false }
);

AuditLogSchema.index({ academyId: 1, at: -1 });
AuditLogSchema.index({ actorId: 1, at: -1 });

export type AuditLogDocument = InferSchemaType<typeof AuditLogSchema> & {
  _id: Types.ObjectId;
};

export const AuditLog = models.AuditLog || model("AuditLog", AuditLogSchema);
