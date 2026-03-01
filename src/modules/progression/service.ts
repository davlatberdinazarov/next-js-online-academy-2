import mongoose, { ClientSession, Types } from "mongoose";
import {
  AcademyMemberRole,
  Course,
  CourseEnrollmentSource,
  CourseModule,
  Enrollment,
  EnrollmentStatus,
  Lesson,
  LessonProgress,
  ModuleProgress,
  ModuleProgressStatus,
  ProgressionApproval,
  ProgressionDecision,
} from "@/models";
import { connectToDatabase } from "@/lib/db";
import { conflict, forbidden, notFound } from "@/lib/http";
import { LESSON_COMPLETION_THRESHOLD } from "@/modules/progression/constants";
import { writeAuditLog } from "@/modules/audit/service";
import type { RequestContext } from "@/modules/auth/types";

function requireStudent(ctx: RequestContext) {
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.STUDENT) {
    throw forbidden("Student role required");
  }
  return ctx.membership;
}

function requireApprover(ctx: RequestContext) {
  if (
    !ctx.membership ||
    (ctx.membership.role !== AcademyMemberRole.ADMIN &&
      ctx.membership.role !== AcademyMemberRole.MENTOR)
  ) {
    throw forbidden("Admin or mentor role required");
  }

  return ctx.membership;
}

async function ensureModuleProgressDocuments(input: {
  academyId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  session?: ClientSession;
}) {
  const { academyId, studentId, courseId, session } = input;

  const modules = await CourseModule.find({
    academyId,
    courseId,
    deletedAt: null,
  })
    .sort({ order: 1 })
    .select({ _id: 1, order: 1 })
    .session(session ?? null)
    .lean<any[]>();

  if (modules.length === 0) {
    throw notFound("Course has no modules");
  }

  const existing = await ModuleProgress.find({
    academyId,
    studentId,
    courseId,
    moduleId: { $in: modules.map((m) => m._id) },
  })
    .select({ moduleId: 1 })
    .session(session ?? null)
    .lean<any[]>();

  const existingIds = new Set(existing.map((m) => m.moduleId.toString()));
  const missing = modules.filter((m) => !existingIds.has(m._id.toString()));

  if (missing.length === 0) {
    return;
  }

  try {
    await ModuleProgress.insertMany(
      missing.map((module) => ({
        academyId,
        studentId,
        courseId,
        moduleId: module._id,
        status:
          module.order === 1
            ? ModuleProgressStatus.IN_PROGRESS
            : ModuleProgressStatus.LOCKED,
        version: 0,
      })),
      { session, ordered: false }
    );
  } catch (error) {
    const maybeMongoError = error as { code?: number };
    if (maybeMongoError.code !== 11000) {
      throw error;
    }
  }
}

async function assertStudentEnrollment(input: {
  academyId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  session?: ClientSession;
}) {
  const enrollment = await Enrollment.findOne({
    academyId: input.academyId,
    studentId: input.studentId,
    courseId: input.courseId,
    status: EnrollmentStatus.ACTIVE,
  })
    .session(input.session ?? null)
    .lean<any>();

  if (!enrollment) {
    const course = await Course.findOne({
      _id: input.courseId,
      academyId: input.academyId,
      deletedAt: null,
    })
      .select({ isFree: 1 })
      .session(input.session ?? null)
      .lean<any>();

    if (!course) {
      throw notFound("Course not found");
    }

    if (!course.isFree) {
      throw forbidden("Student is not actively enrolled in this course");
    }

    try {
      await Enrollment.create(
        [
          {
            academyId: input.academyId,
            studentId: input.studentId,
            courseId: input.courseId,
            source: CourseEnrollmentSource.FREE,
            status: EnrollmentStatus.ACTIVE,
          },
        ],
        { session: input.session }
      );
    } catch (error) {
      const maybeMongoError = error as { code?: number };
      if (maybeMongoError.code !== 11000) {
        throw error;
      }
    }
  }
}

async function assertMentorAssigned(input: {
  academyId: Types.ObjectId;
  mentorId: Types.ObjectId;
  courseId: Types.ObjectId;
  assignedCourseIds?: Types.ObjectId[];
  session?: ClientSession;
}) {
  const course = await Course.findOne({
    _id: input.courseId,
    academyId: input.academyId,
    deletedAt: null,
  })
    .select({ mentorIds: 1 })
    .session(input.session ?? null)
    .lean<any>();

  if (!course) {
    throw notFound("Course not found");
  }

  const assigned =
    course.mentorIds.some(
      (mentorId: Types.ObjectId) => mentorId.toString() === input.mentorId.toString()
    ) ||
    (input.assignedCourseIds ?? []).some(
      (assignedCourseId) => assignedCourseId.toString() === input.courseId.toString()
    );

  if (!assigned) {
    throw forbidden("Mentor is not assigned to this course");
  }
}

export async function recordLessonWatch(input: {
  ctx: RequestContext;
  courseId: Types.ObjectId;
  moduleId: Types.ObjectId;
  lessonId: Types.ObjectId;
  watchedSec: number;
}) {
  await connectToDatabase();

  const membership = requireStudent(input.ctx);
  const academyId = membership.academyId;
  const studentId = input.ctx.userId;

  await assertStudentEnrollment({ academyId, studentId, courseId: input.courseId });

  const lesson = await Lesson.findOne({
    _id: input.lessonId,
    academyId,
    courseId: input.courseId,
    moduleId: input.moduleId,
    deletedAt: null,
    published: true,
  }).lean<any>();

  if (!lesson) {
    throw notFound("Lesson not found");
  }

  await ensureModuleProgressDocuments({
    academyId,
    studentId,
    courseId: input.courseId,
  });

  const moduleProgress = await ModuleProgress.findOne({
    academyId,
    studentId,
    courseId: input.courseId,
    moduleId: input.moduleId,
  }).lean<any>();

  if (!moduleProgress) {
    throw notFound("Module progress not found");
  }

  if (moduleProgress.status === ModuleProgressStatus.LOCKED) {
    throw forbidden("Module is locked");
  }

  if (moduleProgress.status === ModuleProgressStatus.PENDING_APPROVAL) {
    throw conflict("Module is pending approval");
  }

  const previousLesson = await Lesson.findOne({
    academyId,
    courseId: input.courseId,
    moduleId: input.moduleId,
    order: { $lt: lesson.order },
    deletedAt: null,
    published: true,
  })
    .sort({ order: -1 })
    .select({ _id: 1 })
    .lean<any>();

  if (previousLesson) {
    const previousProgress = await LessonProgress.findOne({
      academyId,
      studentId,
      lessonId: previousLesson._id,
      completedAt: { $ne: null },
    })
      .select({ _id: 1 })
      .lean<any>();

    if (!previousProgress) {
      throw forbidden("Complete previous lesson first");
    }
  }

  const safeWatchedSec = Math.max(0, Math.min(input.watchedSec, lesson.durationSec));
  const currentProgress = await LessonProgress.findOne({
    academyId,
    studentId,
    lessonId: input.lessonId,
  }).lean<any>();

  const nextWatchedSec = Math.max(currentProgress?.watchedSec ?? 0, safeWatchedSec);
  const completionRatio = Math.min(1, nextWatchedSec / lesson.durationSec);
  const isCompleted = completionRatio >= LESSON_COMPLETION_THRESHOLD;

  await LessonProgress.updateOne(
    {
      academyId,
      studentId,
      lessonId: input.lessonId,
    },
    {
      $set: {
        academyId,
        studentId,
        courseId: input.courseId,
        moduleId: input.moduleId,
        lessonId: input.lessonId,
        watchedSec: nextWatchedSec,
        completionRatio,
        completedAt: isCompleted
          ? currentProgress?.completedAt ?? new Date()
          : currentProgress?.completedAt,
      },
    },
    { upsert: true }
  );

  const moduleLessons = await Lesson.find({
    academyId,
    courseId: input.courseId,
    moduleId: input.moduleId,
    deletedAt: null,
    published: true,
  })
    .select({ _id: 1 })
    .lean<any[]>();

  const lessonIds = moduleLessons.map((l) => l._id);
  const completedLessons = await LessonProgress.countDocuments({
    academyId,
    studentId,
    moduleId: input.moduleId,
    lessonId: { $in: lessonIds },
    completedAt: { $ne: null },
  });

  let moduleStatus = moduleProgress.status;
  if (
    lessonIds.length > 0 &&
    completedLessons === lessonIds.length &&
    (moduleProgress.status === ModuleProgressStatus.IN_PROGRESS ||
      moduleProgress.status === ModuleProgressStatus.REJECTED)
  ) {
    await ModuleProgress.updateOne(
      {
        _id: moduleProgress._id,
        status: moduleProgress.status,
      },
      {
        $set: {
          status: ModuleProgressStatus.PENDING_APPROVAL,
          completionRequestedAt: new Date(),
          rejectionReason: "",
          rejectedAt: null,
          rejectedBy: null,
        },
        $inc: { version: 1 },
      }
    );
    moduleStatus = ModuleProgressStatus.PENDING_APPROVAL;
  }

  return {
    lessonId: input.lessonId,
    watchedSec: nextWatchedSec,
    completionRatio,
    completed: isCompleted,
    moduleStatus,
  };
}

export async function requestModuleApproval(input: {
  ctx: RequestContext;
  courseId: Types.ObjectId;
  moduleId: Types.ObjectId;
}) {
  await connectToDatabase();

  const membership = requireStudent(input.ctx);
  const academyId = membership.academyId;
  const studentId = input.ctx.userId;

  await assertStudentEnrollment({ academyId, studentId, courseId: input.courseId });

  await ensureModuleProgressDocuments({ academyId, studentId, courseId: input.courseId });

  const moduleProgress = await ModuleProgress.findOne({
    academyId,
    studentId,
    courseId: input.courseId,
    moduleId: input.moduleId,
  }).lean<any>();

  if (!moduleProgress) {
    throw notFound("Module progress not found");
  }

  if (moduleProgress.status === ModuleProgressStatus.LOCKED) {
    throw forbidden("Module is locked");
  }

  if (moduleProgress.status === ModuleProgressStatus.PENDING_APPROVAL) {
    return { status: ModuleProgressStatus.PENDING_APPROVAL };
  }

  const moduleLessons = await Lesson.find({
    academyId,
    courseId: input.courseId,
    moduleId: input.moduleId,
    deletedAt: null,
    published: true,
  })
    .select({ _id: 1 })
    .lean<any[]>();

  if (moduleLessons.length === 0) {
    throw conflict("Module has no active lessons");
  }

  const completedCount = await LessonProgress.countDocuments({
    academyId,
    studentId,
    moduleId: input.moduleId,
    lessonId: { $in: moduleLessons.map((m) => m._id) },
    completedAt: { $ne: null },
  });

  if (completedCount !== moduleLessons.length) {
    throw conflict("Not all lessons are completed");
  }

  await ModuleProgress.updateOne(
    {
      _id: moduleProgress._id,
      status: { $in: [ModuleProgressStatus.IN_PROGRESS, ModuleProgressStatus.REJECTED] },
    },
    {
      $set: {
        status: ModuleProgressStatus.PENDING_APPROVAL,
        completionRequestedAt: new Date(),
      },
      $inc: { version: 1 },
    }
  );

  return { status: ModuleProgressStatus.PENDING_APPROVAL };
}

export async function approveModuleProgress(input: {
  ctx: RequestContext;
  studentId: Types.ObjectId;
  moduleId: Types.ObjectId;
  note?: string;
}) {
  await connectToDatabase();

  const membership = requireApprover(input.ctx);
  const academyId = membership.academyId;

  const session = await mongoose.startSession();
  try {
    let output: {
      status: ModuleProgressStatus;
      nextModuleUnlocked: boolean;
    } = {
      status: ModuleProgressStatus.APPROVED,
      nextModuleUnlocked: false,
    };

    await session.withTransaction(async () => {
      const moduleProgress = await ModuleProgress.findOne({
        academyId,
        studentId: input.studentId,
        moduleId: input.moduleId,
      }).session(session);

      if (!moduleProgress) {
        throw notFound("Module progress not found");
      }

      if (moduleProgress.status !== ModuleProgressStatus.PENDING_APPROVAL) {
        throw conflict("Module is not pending approval");
      }

      await assertStudentEnrollment({
        academyId,
        studentId: input.studentId,
        courseId: moduleProgress.courseId,
        session,
      });

      if (membership.role === AcademyMemberRole.MENTOR) {
        await assertMentorAssigned({
          academyId,
          mentorId: input.ctx.userId,
          courseId: moduleProgress.courseId,
          assignedCourseIds: membership.assignedCourseIds,
          session,
        });
      }

      const updated = await ModuleProgress.updateOne(
        {
          _id: moduleProgress._id,
          status: ModuleProgressStatus.PENDING_APPROVAL,
          version: moduleProgress.version,
        },
        {
          $set: {
            status: ModuleProgressStatus.APPROVED,
            approvedBy: input.ctx.userId,
            approvedAt: new Date(),
            rejectionReason: "",
            rejectedAt: null,
            rejectedBy: null,
          },
          $inc: { version: 1 },
        },
        { session }
      );

      if (updated.modifiedCount !== 1) {
        throw conflict("Progression was updated concurrently");
      }

      const currentModule = await CourseModule.findOne({
        _id: input.moduleId,
        academyId,
        courseId: moduleProgress.courseId,
        deletedAt: null,
      })
        .session(session)
        .lean<any>();

      if (!currentModule) {
        throw notFound("Module definition not found");
      }

      const nextModule = await CourseModule.findOne({
        academyId,
        courseId: moduleProgress.courseId,
        order: { $gt: currentModule.order },
        deletedAt: null,
      })
        .sort({ order: 1 })
        .session(session)
        .lean<any>();

      if (nextModule) {
        await ModuleProgress.updateOne(
          {
            academyId,
            studentId: input.studentId,
            courseId: moduleProgress.courseId,
            moduleId: nextModule._id,
          },
          {
            $setOnInsert: {
              academyId,
              studentId: input.studentId,
              courseId: moduleProgress.courseId,
              moduleId: nextModule._id,
              status: ModuleProgressStatus.LOCKED,
              version: 0,
            },
          },
          { upsert: true, session }
        );

        const unlock = await ModuleProgress.updateOne(
          {
            academyId,
            studentId: input.studentId,
            courseId: moduleProgress.courseId,
            moduleId: nextModule._id,
            status: ModuleProgressStatus.LOCKED,
          },
          {
            $set: { status: ModuleProgressStatus.IN_PROGRESS },
            $inc: { version: 1 },
          },
          { session }
        );

        output = {
          status: ModuleProgressStatus.APPROVED,
          nextModuleUnlocked: unlock.modifiedCount === 1,
        };
      }

      await ProgressionApproval.create(
        [
          {
            academyId,
            studentId: input.studentId,
            courseId: moduleProgress.courseId,
            moduleId: input.moduleId,
            decision: ProgressionDecision.APPROVED,
            actorId: input.ctx.userId,
            actorRole: membership.role,
            note: input.note ?? "",
          },
        ],
        { session }
      );
    });

    await writeAuditLog({
      academyId,
      actorId: input.ctx.userId,
      action: "progression.approve",
      resourceType: "module_progress",
      resourceId: input.moduleId,
      metadata: {
        studentId: input.studentId.toString(),
        decision: ProgressionDecision.APPROVED,
      },
      ip: input.ctx.ip,
      ua: input.ctx.userAgent,
    });

    return output;
  } finally {
    await session.endSession();
  }
}

export async function rejectModuleProgress(input: {
  ctx: RequestContext;
  studentId: Types.ObjectId;
  moduleId: Types.ObjectId;
  reason: string;
}) {
  await connectToDatabase();

  const membership = requireApprover(input.ctx);
  const academyId = membership.academyId;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const moduleProgress = await ModuleProgress.findOne({
        academyId,
        studentId: input.studentId,
        moduleId: input.moduleId,
      }).session(session);

      if (!moduleProgress) {
        throw notFound("Module progress not found");
      }

      if (moduleProgress.status !== ModuleProgressStatus.PENDING_APPROVAL) {
        throw conflict("Module is not pending approval");
      }

      if (membership.role === AcademyMemberRole.MENTOR) {
        await assertMentorAssigned({
          academyId,
          mentorId: input.ctx.userId,
          courseId: moduleProgress.courseId,
          assignedCourseIds: membership.assignedCourseIds,
          session,
        });
      }

      const updated = await ModuleProgress.updateOne(
        {
          _id: moduleProgress._id,
          status: ModuleProgressStatus.PENDING_APPROVAL,
          version: moduleProgress.version,
        },
        {
          $set: {
            status: ModuleProgressStatus.REJECTED,
            rejectedBy: input.ctx.userId,
            rejectedAt: new Date(),
            rejectionReason: input.reason,
          },
          $inc: { version: 1 },
        },
        { session }
      );

      if (updated.modifiedCount !== 1) {
        throw conflict("Progression was updated concurrently");
      }

      await ProgressionApproval.create(
        [
          {
            academyId,
            studentId: input.studentId,
            courseId: moduleProgress.courseId,
            moduleId: input.moduleId,
            decision: ProgressionDecision.REJECTED,
            actorId: input.ctx.userId,
            actorRole: membership.role,
            note: input.reason,
          },
        ],
        { session }
      );
    });

    await writeAuditLog({
      academyId,
      actorId: input.ctx.userId,
      action: "progression.reject",
      resourceType: "module_progress",
      resourceId: input.moduleId,
      metadata: {
        studentId: input.studentId.toString(),
        decision: ProgressionDecision.REJECTED,
      },
      ip: input.ctx.ip,
      ua: input.ctx.userAgent,
    });

    return { status: ModuleProgressStatus.REJECTED };
  } finally {
    await session.endSession();
  }
}
