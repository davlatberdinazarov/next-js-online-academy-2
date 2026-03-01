import { connectToDatabase } from "@/lib/db";
import { forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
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
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertMentorAssignedToCourse } from "@/modules/courses/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

export const GET = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const params = await routeCtx.params;
  const courseId = toObjectId(params.courseId, "courseId");

  let academyIdFilter = {};
  if (ctx.globalRole === GlobalRole.SUPERADMIN) {
    requireAction(ctx, Action.SUPERADMIN_ACADEMY_READ_ALL);
  } else {
    if (!ctx.membership) {
      throw forbidden("Tenant membership required");
    }

    academyIdFilter = { academyId: ctx.membership.academyId };

    if (ctx.membership.role === AcademyMemberRole.ADMIN) {
      requireAction(ctx, Action.ADMIN_ANALYTICS_READ);
    } else if (ctx.membership.role === AcademyMemberRole.MENTOR) {
      requireAction(ctx, Action.MENTOR_ANALYTICS_READ);
      await assertMentorAssignedToCourse(ctx, courseId);
    } else {
      throw forbidden("Role cannot access analytics overview");
    }
  }

  const course = await Course.findOne({
    _id: courseId,
    ...academyIdFilter,
    deletedAt: null,
  })
    .select({ _id: 1, academyId: 1, title: 1, slug: 1 })
    .lean<any>();

  if (!course) {
    throw notFound("Course not found");
  }

  const [totalStudents, modulesCount, lessonsCount, pendingApprovals] = await Promise.all([
    Enrollment.countDocuments({
      academyId: course.academyId,
      courseId: course._id,
      status: EnrollmentStatus.ACTIVE,
    }),
    CourseModule.countDocuments({
      academyId: course.academyId,
      courseId: course._id,
      deletedAt: null,
      published: true,
    }),
    Lesson.countDocuments({
      academyId: course.academyId,
      courseId: course._id,
      deletedAt: null,
      published: true,
    }),
    ModuleProgress.countDocuments({
      academyId: course.academyId,
      courseId: course._id,
      status: ModuleProgressStatus.PENDING_APPROVAL,
    }),
  ]);

  let completedStudents = 0;
  if (modulesCount > 0) {
    const completedAgg = await ModuleProgress.aggregate([
      {
        $match: {
          academyId: course.academyId,
          courseId: course._id,
          status: ModuleProgressStatus.APPROVED,
        },
      },
      { $group: { _id: "$studentId", approvedModules: { $sum: 1 } } },
      { $match: { approvedModules: modulesCount } },
      { $count: "count" },
    ]);
    completedStudents = completedAgg[0]?.count ?? 0;
  }

  const lessonProgressAgg = await LessonProgress.aggregate([
    {
      $match: {
        academyId: course.academyId,
        courseId: course._id,
      },
    },
    {
      $group: {
        _id: null,
        avgCompletionRatio: { $avg: "$completionRatio" },
        completedLessons: {
          $sum: {
            $cond: [{ $ne: ["$completedAt", null] }, 1, 0],
          },
        },
        progressRecords: { $sum: 1 },
      },
    },
  ]);

  const activeStudentsWithProgress = await LessonProgress.distinct("studentId", {
    academyId: course.academyId,
    courseId: course._id,
  });

  return {
    course: {
      courseId: course._id,
      title: course.title,
      slug: course.slug,
    },
    metrics: {
      totalStudents,
      modulesCount,
      lessonsCount,
      pendingApprovals,
      completedStudents,
      completionRatePercent:
        totalStudents > 0 ? Number(((completedStudents / totalStudents) * 100).toFixed(2)) : 0,
      avgLessonCompletionRatio: Number((lessonProgressAgg[0]?.avgCompletionRatio ?? 0).toFixed(4)),
      completedLessonRecords: lessonProgressAgg[0]?.completedLessons ?? 0,
      totalLessonProgressRecords: lessonProgressAgg[0]?.progressRecords ?? 0,
      activeStudentsWithProgress: activeStudentsWithProgress.length,
    },
  };
});
