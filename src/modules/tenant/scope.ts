import { Types } from "mongoose";
import { forbidden, unauthorized } from "@/lib/http";
import { GlobalRole } from "@/models";
import type { RequestContext } from "@/modules/auth/types";

export function tenantFilter(ctx: RequestContext) {
  if (ctx.globalRole === GlobalRole.SUPERADMIN) {
    return {};
  }

  if (!ctx.membership) {
    throw unauthorized("Missing academy membership");
  }

  return { academyId: ctx.membership.academyId };
}

export function assertSameAcademy(ctx: RequestContext, academyId: Types.ObjectId) {
  if (ctx.globalRole === GlobalRole.SUPERADMIN) {
    return;
  }

  if (!ctx.membership) {
    throw unauthorized("Missing academy membership");
  }

  if (ctx.membership.academyId.toString() !== academyId.toString()) {
    throw forbidden("Cross-academy access denied");
  }
}

export function requireTenantContext(ctx: RequestContext) {
  if (ctx.globalRole === GlobalRole.SUPERADMIN || !ctx.membership) {
    throw forbidden("Tenant context required");
  }

  return ctx.membership;
}
