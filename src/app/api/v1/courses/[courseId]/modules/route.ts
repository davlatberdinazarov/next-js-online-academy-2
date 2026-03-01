import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { CourseModule } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertCourseManageAccess } from "@/modules/courses/access";

const BodySchema = z.object({
  order: z.number().int().min(1),
  title: z.string().min(2).max(180),
  description: z.string().max(3000).optional(),
  published: z.boolean().default(false),
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());
  const courseId = toObjectId(params.courseId, "courseId");

  const course = await assertCourseManageAccess(ctx, courseId);

  const created = await CourseModule.create({
    academyId: course.academyId,
    courseId: course._id,
    order: body.order,
    title: body.title.trim(),
    description: body.description?.trim() ?? "",
    published: body.published,
  });

  return { moduleId: created._id };
});
