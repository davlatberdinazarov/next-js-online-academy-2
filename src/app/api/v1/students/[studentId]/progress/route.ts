import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMemberRole,
  CourseModule,
  Lesson,
  LessonProgress,
  ModuleProgress,
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertMentorCanViewStudentInCourse } from "@/modules/students/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  courseId: z.string().min(1),
});

export const GET = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  if (!ctx.membership) {
    throw forbidden("Tenant membership required");
  }

  const params = await routeCtx.params;
  const query = QuerySchema.parse({
    courseId: req.nextUrl.searchParams.get("courseId"),
  });

  const studentId = toObjectId(params.studentId, "studentId");
  const courseId = toObjectId(query.courseId, "courseId");

  if (ctx.membership.role === AcademyMemberRole.ADMIN) {
    requireAction(ctx, Action.ADMIN_ANALYTICS_READ);
  } else if (ctx.membership.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.MENTOR_STUDENT_READ_OWN);
    await assertMentorCanViewStudentInCourse({
      ctx,
      studentId,
      courseId,
    });
  } else if (
    ctx.membership.role === AcademyMemberRole.STUDENT &&
    ctx.userId.toString() === studentId.toString()
  ) {
    requireAction(ctx, Action.STUDENT_COURSE_READ_OWNED);
  } else {
    throw forbidden("Role cannot view this student progress");
  }

  const [modules, lessons, moduleProgresses, lessonProgresses] = await Promise.all([
    CourseModule.find({
      academyId: ctx.membership.academyId,
      courseId,
      deletedAt: null,
      published: true,
    })
      .sort({ order: 1 })
      .lean<any[]>(),
    Lesson.find({
      academyId: ctx.membership.academyId,
      courseId,
      deletedAt: null,
      published: true,
    })
      .sort({ moduleId: 1, order: 1 })
      .lean<any[]>(),
    ModuleProgress.find({
      academyId: ctx.membership.academyId,
      studentId,
      courseId,
    }).lean<any[]>(),
    LessonProgress.find({
      academyId: ctx.membership.academyId,
      studentId,
      courseId,
    }).lean<any[]>(),
  ]);

  const moduleProgressById = new Map(
    moduleProgresses.map((item) => [item.moduleId.toString(), item])
  );
  const lessonProgressById = new Map(
    lessonProgresses.map((item) => [item.lessonId.toString(), item])
  );

  const lessonsByModule = new Map<string, any[]>();
  for (const lesson of lessons) {
    const key = lesson.moduleId.toString();
    const bucket = lessonsByModule.get(key) ?? [];
    bucket.push(lesson);
    lessonsByModule.set(key, bucket);
  }

  const modulesPayload = modules.map((moduleItem) => {
    const progress = moduleProgressById.get(moduleItem._id.toString()) ?? null;
    const moduleLessons = lessonsByModule.get(moduleItem._id.toString()) ?? [];

    return {
      moduleId: moduleItem._id,
      order: moduleItem.order,
      title: moduleItem.title,
      status: progress?.status ?? "LOCKED",
      completionRequestedAt: progress?.completionRequestedAt ?? null,
      approvedAt: progress?.approvedAt ?? null,
      lessons: moduleLessons.map((lesson) => {
        const p = lessonProgressById.get(lesson._id.toString()) ?? null;
        return {
          lessonId: lesson._id,
          order: lesson.order,
          title: lesson.title,
          watchedSec: p?.watchedSec ?? 0,
          completionRatio: p?.completionRatio ?? 0,
          completedAt: p?.completedAt ?? null,
        };
      }),
    };
  });

  return {
    studentId,
    courseId,
    modules: modulesPayload,
  };
});
