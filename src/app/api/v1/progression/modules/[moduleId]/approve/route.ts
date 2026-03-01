import { z } from "zod";
import { badRequest, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { AcademyMemberRole } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import {
  approveModuleProgress,
  rejectModuleProgress,
} from "@/modules/progression/service";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const BodySchema = z.object({
  studentId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().max(1000).optional(),
  reason: z.string().max(1000).optional(),
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());

  if (ctx.membership?.role === AcademyMemberRole.ADMIN) {
    requireAction(ctx, Action.ADMIN_PROGRESSION_APPROVE);
  } else if (ctx.membership?.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.MENTOR_PROGRESSION_APPROVE);
  }

  if (body.decision === "APPROVED") {
    return approveModuleProgress({
      ctx,
      studentId: toObjectId(body.studentId, "studentId"),
      moduleId: toObjectId(params.moduleId, "moduleId"),
      note: body.note,
    });
  }

  if (!body.reason || body.reason.trim().length < 3) {
    throw badRequest("Rejection reason is required");
  }

  return rejectModuleProgress({
    ctx,
    studentId: toObjectId(body.studentId, "studentId"),
    moduleId: toObjectId(params.moduleId, "moduleId"),
    reason: body.reason,
  });
});
