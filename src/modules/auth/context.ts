import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { unauthorized } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { AcademyMember, GlobalRole, UserStatus } from "@/models";
import { verifyAccessToken } from "@/modules/auth/jwt";
import type { RequestContext } from "@/modules/auth/types";

function extractBearerToken(req: NextRequest) {
  const header = req.headers.get("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    throw unauthorized("Missing bearer token");
  }
  return token;
}

function getIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
}

export async function getRequestContext(req: NextRequest): Promise<RequestContext> {
  const token = extractBearerToken(req);
  const payload = await verifyAccessToken(token);
  const userId = toObjectId(payload.sub, "token subject");

  const baseContext: RequestContext = {
    userId,
    globalRole: payload.globalRole,
    membership: null,
    ip: getIp(req),
    userAgent: req.headers.get("user-agent") ?? "",
  };

  if (payload.globalRole === GlobalRole.SUPERADMIN) {
    return baseContext;
  }

  await connectToDatabase();

  const membership = await AcademyMember.findOne({
    userId,
    status: UserStatus.ACTIVE,
  })
    .select({ academyId: 1, role: 1, status: 1, assignedCourseIds: 1 })
    .lean<any>();

  if (!membership) {
    throw unauthorized("No active academy membership");
  }

  return {
    ...baseContext,
    membership: {
      academyId: membership.academyId,
      role: membership.role,
      status: membership.status,
      assignedCourseIds: membership.assignedCourseIds ?? [],
    },
  };
}
