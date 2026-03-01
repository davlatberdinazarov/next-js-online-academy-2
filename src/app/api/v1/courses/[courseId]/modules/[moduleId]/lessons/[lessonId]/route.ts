import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { CourseModule, Lesson } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertCourseManageAccess } from "@/modules/courses/access";

const BodySchema = z.object({
  order: z.number().int().min(1).optional(),
  title: z.string().min(2).max(180).optional(),
  videoAssetId: z.string().min(2).max(255).optional(),
  durationSec: z.number().int().min(1).optional(),
  isPreview: z.boolean().optional(),
  published: z.boolean().optional(),
});

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());

  const courseId = toObjectId(params.courseId, "courseId");
  const moduleId = toObjectId(params.moduleId, "moduleId");
  const lessonId = toObjectId(params.lessonId, "lessonId");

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

  const lesson = await Lesson.findOne({
    _id: lessonId,
    moduleId,
    courseId: course._id,
    academyId: course.academyId,
    deletedAt: null,
  }).lean<any>();

  if (!lesson) {
    throw notFound("Lesson not found");
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.order === "number") {
    patch.order = body.order;
  }
  if (typeof body.title === "string") {
    patch.title = body.title.trim();
  }
  if (typeof body.videoAssetId === "string") {
    patch.videoAssetId = body.videoAssetId.trim();
  }
  if (typeof body.durationSec === "number") {
    patch.durationSec = body.durationSec;
  }
  if (typeof body.isPreview === "boolean") {
    patch.isPreview = body.isPreview;
  }
  if (typeof body.published === "boolean") {
    patch.published = body.published;
  }

  if (Object.keys(patch).length === 0) {
    return { updated: false };
  }

  await Lesson.updateOne({ _id: lesson._id }, { $set: patch });
  return { updated: true };
});
