import { Types } from "mongoose";
import { AuditLog } from "@/models";

export async function writeAuditLog(input: {
  academyId?: Types.ObjectId | null;
  actorId: Types.ObjectId;
  action: string;
  resourceType: string;
  resourceId?: Types.ObjectId;
  metadata?: Record<string, unknown>;
  ip?: string;
  ua?: string;
}) {
  await AuditLog.create({
    academyId: input.academyId ?? null,
    actorId: input.actorId,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    metadata: input.metadata ?? {},
    ip: input.ip ?? "",
    ua: input.ua ?? "",
    at: new Date(),
  });
}
