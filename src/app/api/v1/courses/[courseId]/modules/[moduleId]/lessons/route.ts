import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { CourseModule, Lesson } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertCourseManageAccess } from "@/modules/courses/access";

const BodySchema = z.object({
  order: z.number().int().min(1),
  title: z.string().min(2).max(180),
  videoAssetId: z.string().min(2).max(255),
  durationSec: z.number().int().min(1),
  isPreview: z.boolean().default(false),
  published: z.boolean().default(false),
});

export const POST = withErrorHandling(async (req, routeCtx) => {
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

  const lesson = await Lesson.create({
    academyId: course.academyId,
    courseId: course._id,
    moduleId,
    order: body.order,
    title: body.title.trim(),
    videoAssetId: body.videoAssetId.trim(),
    durationSec: body.durationSec,
    isPreview: body.isPreview,
    published: body.published,
  });

  return { lessonId: lesson._id };
});
