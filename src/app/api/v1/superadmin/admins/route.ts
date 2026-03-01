import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { toObjectId } from "@/lib/object-id";
import { withErrorHandling } from "@/lib/http";
import { Academy, AcademyMember, AcademyMemberRole, User, UserStatus } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";
import { provisionAdminWithAcademy } from "@/modules/tenant/provision";

const BodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  academyName: z.string().min(2).max(150),
  academySlug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});

const QuerySchema = z.object({
  q: z.string().max(120).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]).optional(),
  academyId: z.string().optional(),
});

export const GET = withErrorHandling(async (req) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ADMIN_MANAGE);

  const query = QuerySchema.parse({
    q: req.nextUrl.searchParams.get("q") ?? undefined,
    status: req.nextUrl.searchParams.get("status") ?? undefined,
    academyId: req.nextUrl.searchParams.get("academyId") ?? undefined,
  });

  const filter: Record<string, unknown> = {
    role: AcademyMemberRole.ADMIN,
  };

  if (query.status) {
    filter.status = query.status;
  }
  if (query.academyId) {
    filter.academyId = toObjectId(query.academyId, "academyId");
  }

  const members = await AcademyMember.find(filter).sort({ createdAt: -1 }).limit(300).lean<any[]>();
  const userIds = members.map((m) => m.userId);
  const academyIds = members.map((m) => m.academyId);

  const [users, academies] = await Promise.all([
    User.find({ _id: { $in: userIds } })
      .select({ _id: 1, email: 1, fullName: 1, status: 1, lastLoginAt: 1, createdAt: 1 })
      .lean<any[]>(),
    Academy.find({ _id: { $in: academyIds } })
      .select({ _id: 1, name: 1, slug: 1, status: 1, createdAt: 1, archivedAt: 1 })
      .lean<any[]>(),
  ]);

  const userMap = new Map(users.map((u) => [u._id.toString(), u]));
  const academyMap = new Map(academies.map((a) => [a._id.toString(), a]));

  const q = query.q?.trim().toLowerCase();
  const admins = members
    .map((member) => {
      const user = userMap.get(member.userId.toString()) ?? null;
      const academy = academyMap.get(member.academyId.toString()) ?? null;

      return {
        adminId: member.userId,
        memberId: member._id,
        status: member.status,
        assignedCourseIds: member.assignedCourseIds ?? [],
        user,
        academy,
      };
    })
    .filter((item) => {
      if (!q) {
        return true;
      }
      const hay = `${item.user?.fullName ?? ""} ${item.user?.email ?? ""} ${item.academy?.name ?? ""} ${item.academy?.slug ?? ""}`.toLowerCase();
      return hay.includes(q);
    });

  return { admins };
});

export const POST = withErrorHandling(async (req) => {
  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ADMIN_CREATE);

  const body = BodySchema.parse(await req.json());
  return provisionAdminWithAcademy({
    ctx,
    ...body,
  });
});
