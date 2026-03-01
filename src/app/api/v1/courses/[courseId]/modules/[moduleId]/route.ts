import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { CourseModule } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertCourseManageAccess } from "@/modules/courses/access";

const BodySchema = z.object({
  order: z.number().int().min(1).optional(),
  title: z.string().min(2).max(180).optional(),
  description: z.string().max(3000).optional(),
  published: z.boolean().optional(),
});

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());

  const courseId = toObjectId(params.courseId, "courseId");
  const moduleId = toObjectId(params.moduleId, "moduleId");

  const course = await assertCourseManageAccess(ctx, courseId);

  const moduleItem = await CourseModule.findOne({
    _id: moduleId,
    courseId: course._id,
    academyId: course.academyId,
    deletedAt: null,
  }).lean<any>();

  if (!moduleItem) {
    throw notFound("Module not found");
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.order === "number") {
    patch.order = body.order;
  }
  if (typeof body.title === "string") {
    patch.title = body.title.trim();
  }
  if (typeof body.description === "string") {
    patch.description = body.description.trim();
  }
  if (typeof body.published === "boolean") {
    patch.published = body.published;
  }

  if (Object.keys(patch).length === 0) {
    return { updated: false };
  }

  await CourseModule.updateOne({ _id: moduleItem._id }, { $set: patch });
  return { updated: true };
});
