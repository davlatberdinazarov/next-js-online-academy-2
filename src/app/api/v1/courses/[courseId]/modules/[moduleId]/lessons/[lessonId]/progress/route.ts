import { z } from "zod";
import { withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { getRequestContext } from "@/modules/auth/context";
import { recordLessonWatch } from "@/modules/progression/service";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const BodySchema = z.object({
  watchedSec: z.number().min(0),
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.STUDENT_LESSON_PROGRESS_UPDATE_SELF);

  const body = BodySchema.parse(await req.json());
  const params = await routeCtx.params;

  return recordLessonWatch({
    ctx,
    courseId: toObjectId(params.courseId, "courseId"),
    moduleId: toObjectId(params.moduleId, "moduleId"),
    lessonId: toObjectId(params.lessonId, "lessonId"),
    watchedSec: body.watchedSec,
  });
});
