import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMember,
  AcademyMemberRole,
  User,
  UserStatus,
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const PatchBodySchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]).optional(),
  assignedCourseIds: z.array(z.string().min(1)).optional(),
});

function assertAdmin(ctx: Awaited<ReturnType<typeof getRequestContext>>) {
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.ADMIN) {
    throw forbidden("Only admin can manage academy members");
  }

  return ctx.membership;
}

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const membership = assertAdmin(ctx);

  const params = await routeCtx.params;
  const body = PatchBodySchema.parse(await req.json());
  const memberId = toObjectId(params.memberId, "memberId");

  const member = await AcademyMember.findOne({
    _id: memberId,
    academyId: membership.academyId,
  }).lean<any>();

  if (!member) {
    throw notFound("Member not found");
  }
  if (member.role === AcademyMemberRole.ADMIN) {
    throw forbidden("Admin membership cannot be modified here");
  }

  if (member.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.ADMIN_MENTOR_MANAGE);
  }
  if (member.role === AcademyMemberRole.STUDENT) {
    requireAction(ctx, Action.ADMIN_STUDENT_MANAGE);
  }

  const memberPatch: Record<string, unknown> = {};
  const userPatch: Record<string, unknown> = {};

  if (body.status) {
    memberPatch.status = body.status;
    userPatch.status = body.status;
  }

  if (typeof body.fullName === "string") {
    userPatch.fullName = body.fullName.trim();
  }

  if (body.assignedCourseIds) {
    if (member.role !== AcademyMemberRole.MENTOR) {
      throw forbidden("Only mentor can have assigned courses");
    }
    memberPatch.assignedCourseIds = body.assignedCourseIds.map((id) =>
      toObjectId(id, "assignedCourseId")
    );
  }

  if (Object.keys(memberPatch).length > 0) {
    await AcademyMember.updateOne(
      { _id: member._id, academyId: membership.academyId },
      { $set: memberPatch }
    );
  }

  if (Object.keys(userPatch).length > 0) {
    await User.updateOne({ _id: member.userId }, { $set: userPatch });
  }

  return { updated: true };
});

export const DELETE = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const membership = assertAdmin(ctx);

  const params = await routeCtx.params;
  const memberId = toObjectId(params.memberId, "memberId");

  const member = await AcademyMember.findOne({
    _id: memberId,
    academyId: membership.academyId,
  }).lean<any>();

  if (!member) {
    throw notFound("Member not found");
  }
  if (member.role === AcademyMemberRole.ADMIN) {
    throw forbidden("Admin membership cannot be deleted here");
  }

  if (member.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.ADMIN_MENTOR_MANAGE);
  }
  if (member.role === AcademyMemberRole.STUDENT) {
    requireAction(ctx, Action.ADMIN_STUDENT_MANAGE);
  }

  await Promise.all([
    AcademyMember.updateOne(
      { _id: member._id, academyId: membership.academyId },
      { $set: { status: UserStatus.INACTIVE } }
    ),
    User.updateOne({ _id: member.userId }, { $set: { status: UserStatus.INACTIVE } }),
  ]);

  return { deleted: true };
});
