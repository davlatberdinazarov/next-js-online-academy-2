import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { AcademyMember, AcademyMemberRole, User, UserStatus } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const PatchBodySchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]).optional(),
});

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ADMIN_MANAGE);

  const params = await routeCtx.params;
  const body = PatchBodySchema.parse(await req.json());
  const adminId = toObjectId(params.adminId, "adminId");

  const member = await AcademyMember.findOne({
    userId: adminId,
    role: AcademyMemberRole.ADMIN,
  }).lean<any>();

  if (!member) {
    throw notFound("Admin not found");
  }

  if (ctx.userId.toString() === adminId.toString() && body.status === UserStatus.INACTIVE) {
    throw forbidden("Cannot deactivate current superadmin session owner admin");
  }

  const userPatch: Record<string, unknown> = {};
  const memberPatch: Record<string, unknown> = {};

  if (typeof body.fullName === "string") {
    userPatch.fullName = body.fullName.trim();
  }
  if (body.status) {
    userPatch.status = body.status;
    memberPatch.status = body.status;
  }

  if (Object.keys(userPatch).length > 0) {
    await User.updateOne({ _id: adminId }, { $set: userPatch });
  }
  if (Object.keys(memberPatch).length > 0) {
    await AcademyMember.updateOne({ _id: member._id }, { $set: memberPatch });
  }

  return { updated: true };
});

export const DELETE = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ADMIN_MANAGE);

  const params = await routeCtx.params;
  const adminId = toObjectId(params.adminId, "adminId");

  const member = await AcademyMember.findOne({
    userId: adminId,
    role: AcademyMemberRole.ADMIN,
  }).lean<any>();

  if (!member) {
    throw notFound("Admin not found");
  }

  await Promise.all([
    User.updateOne({ _id: adminId }, { $set: { status: UserStatus.INACTIVE } }),
    AcademyMember.updateOne({ _id: member._id }, { $set: { status: UserStatus.INACTIVE } }),
  ]);

  return { deleted: true };
});
