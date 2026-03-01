import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMember,
  AcademyMemberRole,
  Course,
  CourseModule,
  Enrollment,
  EnrollmentStatus,
  GlobalRole,
  Lesson,
  LessonProgress,
  ModuleProgress,
  ModuleProgressStatus,
  UserStatus,
} from "@/models";
import { Types } from "mongoose";
import { getRequestContext } from "@/modules/auth/context";
import { assertCourseManageAccess } from "@/modules/courses/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  includeLessons: z
    .union([z.literal("1"), z.literal("0")])
    .optional()
    .transform((v) => v !== "0"),
});

const PatchBodySchema = z.object({
  title: z.string().min(2).max(180).optional(),
  description: z.string().max(5000).optional(),
  isFree: z.boolean().optional(),
  price: z.number().min(0).optional(),
  published: z.boolean().optional(),
  mentorIds: z.array(z.string().min(1)).optional(),
});

export const GET = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const query = QuerySchema.parse({
    includeLessons: req.nextUrl.searchParams.get("includeLessons") ?? "1",
  });

  const courseId = toObjectId(params.courseId, "courseId");

  const course = await Course.findById(courseId).lean<any>();
  if (!course || course.deletedAt) {
    throw notFound("Course not found");
  }

  if (ctx.globalRole !== GlobalRole.SUPERADMIN) {
    if (!ctx.membership || course.academyId.toString() !== ctx.membership.academyId.toString()) {
      throw notFound("Course not found");
    }

    if (ctx.membership.role === AcademyMemberRole.ADMIN) {
      requireAction(ctx, Action.ADMIN_COURSE_MANAGE);
    }

    if (ctx.membership.role === AcademyMemberRole.MENTOR) {
      requireAction(ctx, Action.MENTOR_COURSE_MANAGE_ASSIGNED);

      const assigned =
        course.mentorIds.some(
          (mentorId: Types.ObjectId) => mentorId.toString() === ctx.userId.toString()
        ) ||
        ctx.membership.assignedCourseIds.some(
          (assignedCourseId) => assignedCourseId.toString() === courseId.toString()
        );

      if (!assigned) {
        throw forbidden("Mentor is not assigned to this course");
      }
    }

    if (ctx.membership.role === AcademyMemberRole.STUDENT) {
      requireAction(ctx, Action.STUDENT_COURSE_READ_OWNED);

      const enrollment = await Enrollment.findOne({
        academyId: ctx.membership.academyId,
        studentId: ctx.userId,
        courseId,
        status: EnrollmentStatus.ACTIVE,
      })
        .select({ _id: 1 })
        .lean();

      if (!enrollment && !course.isFree) {
        throw forbidden("Course is not available for this student");
      }
    }
  }

  const modules = await CourseModule.find({
    academyId: course.academyId,
    courseId,
    deletedAt: null,
    published: true,
  })
    .sort({ order: 1 })
    .lean<any[]>();

  if (!query.includeLessons) {
    return { course, modules };
  }

  const lessons = await Lesson.find({
    academyId: course.academyId,
    courseId,
    deletedAt: null,
    published: true,
  })
    .sort({ moduleId: 1, order: 1 })
    .lean<any[]>();

  let moduleProgressMap = new Map<string, ModuleProgressStatus>();
  let lessonCompletionMap = new Map<string, boolean>();

  if (ctx.membership?.role === AcademyMemberRole.STUDENT) {
    const [moduleProgresses, lessonProgresses] = await Promise.all([
      ModuleProgress.find({
        academyId: ctx.membership.academyId,
        studentId: ctx.userId,
        courseId,
      })
        .select({ moduleId: 1, status: 1 })
        .lean<any[]>(),
      LessonProgress.find({
        academyId: ctx.membership.academyId,
        studentId: ctx.userId,
        courseId,
      })
        .select({ lessonId: 1, completedAt: 1 })
        .lean<any[]>(),
    ]);

    moduleProgressMap = new Map(moduleProgresses.map((m) => [m.moduleId.toString(), m.status]));
    lessonCompletionMap = new Map(
      lessonProgresses.map((l) => [l.lessonId.toString(), Boolean(l.completedAt)])
    );
  }

  const lessonsByModule = new Map<string, typeof lessons>();
  for (const lesson of lessons) {
    const key = lesson.moduleId.toString();
    const existing = lessonsByModule.get(key) ?? [];
    existing.push(lesson);
    lessonsByModule.set(key, existing);
  }

  const modulesWithLessons = modules.map((moduleItem) => {
    const moduleLessons = (lessonsByModule.get(moduleItem._id.toString()) ?? []).sort(
      (a, b) => a.order - b.order
    );

    if (ctx.membership?.role !== AcademyMemberRole.STUDENT) {
      return {
        ...moduleItem,
        moduleStatus: null,
        lessons: moduleLessons.map((lesson) => ({ ...lesson, unlocked: true })),
      };
    }

    const moduleStatus =
      moduleProgressMap.get(moduleItem._id.toString()) ?? ModuleProgressStatus.LOCKED;

    const lessonsWithAccess = moduleLessons.map((lesson, index) => {
      const prevLesson = index > 0 ? moduleLessons[index - 1] : null;
      const prevCompleted = prevLesson
        ? lessonCompletionMap.get(prevLesson._id.toString()) === true
        : true;
      const moduleUnlocked = moduleStatus !== ModuleProgressStatus.LOCKED;

      return {
        ...lesson,
        unlocked: moduleUnlocked && prevCompleted,
        completed: lessonCompletionMap.get(lesson._id.toString()) === true,
      };
    });

    return {
      ...moduleItem,
      moduleStatus,
      lessons: lessonsWithAccess,
    };
  });

  return {
    course,
    modules: modulesWithLessons,
  };
});

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const body = PatchBodySchema.parse(await req.json());
  const courseId = toObjectId(params.courseId, "courseId");

  const course = await assertCourseManageAccess(ctx, courseId);

  const patch: Record<string, unknown> = {};
  if (typeof body.title === "string") {
    patch.title = body.title.trim();
  }
  if (typeof body.description === "string") {
    patch.description = body.description.trim();
  }
  if (typeof body.isFree === "boolean") {
    patch.isFree = body.isFree;
    if (body.isFree) {
      patch.price = 0;
    }
  }
  if (typeof body.price === "number" && !body.isFree) {
    patch.price = body.price;
  }
  if (typeof body.published === "boolean") {
    patch.published = body.published;
  }

  if (body.mentorIds) {
    if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.ADMIN) {
      throw forbidden("Only admin can reassign mentors");
    }

    const mentorIds = body.mentorIds.map((id) => toObjectId(id, "mentorId"));
    const mentorsCount = await AcademyMember.countDocuments({
        academyId: ctx.membership.academyId,
        userId: { $in: mentorIds },
        role: AcademyMemberRole.MENTOR,
        status: UserStatus.ACTIVE,
      });

    if (mentorsCount !== mentorIds.length) {
      throw forbidden("Some mentors are invalid for this academy");
    }
    patch.mentorIds = mentorIds;
  }

  if (Object.keys(patch).length === 0) {
    return { updated: false };
  }

  await Course.updateOne(
    {
      _id: course._id,
      academyId: course.academyId,
      deletedAt: null,
    },
    { $set: patch }
  );

  return { updated: true };
});
