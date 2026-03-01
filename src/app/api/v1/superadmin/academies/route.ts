import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { withErrorHandling } from "@/lib/http";
import { Academy, User } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  q: z.string().max(120).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export const GET = withErrorHandling(async (req) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.SUPERADMIN_ACADEMY_READ_ALL);

  const query = QuerySchema.parse({
    q: req.nextUrl.searchParams.get("q") ?? undefined,
    status: req.nextUrl.searchParams.get("status") ?? undefined,
  });

  const filter: Record<string, unknown> = {};
  if (query.status) {
    filter.status = query.status;
  }

  const academies = await Academy.find(filter).sort({ createdAt: -1 }).limit(300).lean<any[]>();
  const ownerIds = academies.map((academy) => academy.ownerAdminUserId);
  const owners = await User.find({ _id: { $in: ownerIds } })
    .select({ _id: 1, fullName: 1, email: 1, status: 1, lastLoginAt: 1 })
    .lean<any[]>();
  const ownerMap = new Map(owners.map((owner) => [owner._id.toString(), owner]));

  const q = query.q?.trim().toLowerCase();
  const result = academies
    .map((academy) => ({
      ...academy,
      owner: ownerMap.get(academy.ownerAdminUserId.toString()) ?? null,
    }))
    .filter((academy) => {
      if (!q) {
        return true;
      }
      const hay = `${academy.name ?? ""} ${academy.slug ?? ""} ${academy.owner?.fullName ?? ""} ${academy.owner?.email ?? ""}`.toLowerCase();
      return hay.includes(q);
    });

  return { academies: result };
});
