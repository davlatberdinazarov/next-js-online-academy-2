import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { badRequest, forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMember,
  AcademyMemberRole,
  GlobalRole,
  User,
  UserStatus,
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  role: z.enum(["ADMIN", "MENTOR", "STUDENT"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]).optional(),
  q: z.string().max(120).optional(),
});

const CreateBodySchema = z.object({
  role: z.enum(["MENTOR", "STUDENT"]),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  assignedCourseIds: z.array(z.string().min(1)).optional(),
});

export const GET = withErrorHandling(async (req) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.ADMIN) {
    throw forbidden("Only admin can view academy members list");
  }

  const query = QuerySchema.parse({
    role: req.nextUrl.searchParams.get("role") ?? undefined,
    status: req.nextUrl.searchParams.get("status") ?? undefined,
    q: req.nextUrl.searchParams.get("q") ?? undefined,
  });

  if (query.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.ADMIN_MENTOR_MANAGE);
  }
  if (query.role === AcademyMemberRole.STUDENT) {
    requireAction(ctx, Action.ADMIN_STUDENT_MANAGE);
  }
  if (!query.role) {
    requireAction(ctx, Action.ADMIN_STUDENT_MANAGE);
    requireAction(ctx, Action.ADMIN_MENTOR_MANAGE);
  }

  const filter: Record<string, unknown> = {
    academyId: ctx.membership.academyId,
    role: { $in: [AcademyMemberRole.MENTOR, AcademyMemberRole.STUDENT] },
  };

  if (query.role) {
    filter.role = query.role;
  }
  if (query.status) {
    filter.status = query.status;
  }

  const members = await AcademyMember.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean<any[]>();

  const userIds = members.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds } })
    .select({ _id: 1, fullName: 1, email: 1, status: 1, createdAt: 1 })
    .lean<any[]>();

  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const q = query.q?.trim().toLowerCase();
  const result = members
    .map((member) => {
      const user = userMap.get(member.userId.toString());
      return {
        memberId: member._id,
        academyId: member.academyId,
        userId: member.userId,
        role: member.role,
        status: member.status,
        assignedCourseIds: member.assignedCourseIds ?? [],
        user: user
          ? {
              fullName: user.fullName,
              email: user.email,
              status: user.status,
              createdAt: user.createdAt,
            }
          : null,
      };
    })
    .filter((item) => {
      if (!q) {
        return true;
      }
      const hay = `${item.user?.fullName ?? ""} ${item.user?.email ?? ""}`.toLowerCase();
      return hay.includes(q);
    });

  return { members: result };
});

export const POST = withErrorHandling(async (req) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.ADMIN) {
    throw forbidden("Only admin can create members");
  }

  const body = CreateBodySchema.parse(await req.json());
  if (body.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.ADMIN_MENTOR_MANAGE);
  } else {
    requireAction(ctx, Action.ADMIN_STUDENT_MANAGE);
  }

  const normalizedEmail = body.email.trim().toLowerCase();
  const academyId = ctx.membership.academyId;

  const session = await mongoose.startSession();
  try {
    let created: any = null;

    await session.withTransaction(async () => {
      const exists = await User.findOne({ email: normalizedEmail })
        .session(session)
        .select({ _id: 1 })
        .lean();
      if (exists) {
        throw badRequest("User with this email already exists");
      }

      const assignedCourseIds = (body.assignedCourseIds ?? []).map((id) =>
        toObjectId(id, "assignedCourseId")
      );

      const passwordHash = await bcrypt.hash(body.password, 12);
      const [user] = await User.create(
        [
          {
            email: normalizedEmail,
            passwordHash,
            fullName: body.fullName.trim(),
            globalRole: GlobalRole.NONE,
            status: UserStatus.ACTIVE,
          },
        ],
        { session }
      );

      const [member] = await AcademyMember.create(
        [
          {
            academyId,
            userId: user._id,
            role: body.role,
            status: UserStatus.ACTIVE,
            assignedCourseIds: body.role === AcademyMemberRole.MENTOR ? assignedCourseIds : [],
          },
        ],
        { session }
      );

      created = {
        memberId: member._id,
        userId: user._id,
        role: member.role,
        email: user.email,
      };
    });

    return created;
  } finally {
    await session.endSession();
  }
});
