import { z } from "zod";
import { withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { getRequestContext } from "@/modules/auth/context";
import { requestModuleApproval } from "@/modules/progression/service";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const BodySchema = z.object({
  courseId: z.string().min(1),
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.STUDENT_LESSON_PROGRESS_UPDATE_SELF);

  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());

  return requestModuleApproval({
    ctx,
    courseId: toObjectId(body.courseId, "courseId"),
    moduleId: toObjectId(params.moduleId, "moduleId"),
  });
});
