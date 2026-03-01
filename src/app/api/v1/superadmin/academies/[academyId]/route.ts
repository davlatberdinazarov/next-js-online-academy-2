import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { Academy, AcademyStatus, User } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const PatchBodySchema = z.object({
  name: z.string().min(2).max(150).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export const GET = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ACADEMY_READ_ALL);

  const params = await routeCtx.params;
  const academyId = toObjectId(params.academyId, "academyId");

  const academy = await Academy.findById(academyId).lean<any>();
  if (!academy) {
    throw notFound("Academy not found");
  }

  const owner = await User.findById(academy.ownerAdminUserId)
    .select({ _id: 1, fullName: 1, email: 1, status: 1, lastLoginAt: 1 })
    .lean<any>();

  return { academy: { ...academy, owner: owner ?? null } };
});

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ACADEMY_READ_ALL);

  const params = await routeCtx.params;
  const academyId = toObjectId(params.academyId, "academyId");
  const body = PatchBodySchema.parse(await req.json());

  const academy = await Academy.findById(academyId).select({ _id: 1 }).lean<any>();
  if (!academy) {
    throw notFound("Academy not found");
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.name === "string") {
    patch.name = body.name.trim();
  }
  if (body.status) {
    patch.status = body.status;
    patch.archivedAt = body.status === AcademyStatus.ARCHIVED ? new Date() : null;
  }

  if (Object.keys(patch).length === 0) {
    return { updated: false };
  }

  await Academy.updateOne({ _id: academyId }, { $set: patch });
  return { updated: true };
});
