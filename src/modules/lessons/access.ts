import { Types } from "mongoose";
import { forbidden, notFound } from "@/lib/http";
import {
  AcademyMemberRole,
  Course,
  Enrollment,
  EnrollmentStatus,
  Lesson,
  LessonProgress,
  ModuleProgress,
  ModuleProgressStatus,
} from "@/models";
import { assertMentorAssignedToCourse } from "@/modules/courses/access";
import type { RequestContext } from "@/modules/auth/types";

export async function getLessonInAcademy(input: {
  academyId: Types.ObjectId;
  lessonId: Types.ObjectId;
}) {
  const lesson = await Lesson.findOne({
    _id: input.lessonId,
    academyId: input.academyId,
    deletedAt: null,
    published: true,
  })
    .select({ _id: 1, academyId: 1, courseId: 1, moduleId: 1, order: 1, title: 1 })
    .lean<any>();

  if (!lesson) {
    throw notFound("Lesson not found");
  }

  return lesson;
}

export async function assertStudentCanAccessLesson(input: {
  ctx: RequestContext;
  lesson: {
    _id: Types.ObjectId;
    academyId: Types.ObjectId;
    courseId: Types.ObjectId;
    moduleId: Types.ObjectId;
    order: number;
  };
}) {
  const { ctx, lesson } = input;
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.STUDENT) {
    throw forbidden("Student role required");
  }

  if (ctx.membership.academyId.toString() !== lesson.academyId.toString()) {
    throw forbidden("Cross-academy lesson access denied");
  }

  const [course, enrollment, moduleProgress] = await Promise.all([
    Course.findOne({
      _id: lesson.courseId,
      academyId: lesson.academyId,
      deletedAt: null,
    })
      .select({ _id: 1, isFree: 1 })
      .lean<any>(),
    Enrollment.findOne({
      academyId: lesson.academyId,
      studentId: ctx.userId,
      courseId: lesson.courseId,
      status: EnrollmentStatus.ACTIVE,
    })
      .select({ _id: 1 })
      .lean<any>(),
    ModuleProgress.findOne({
      academyId: lesson.academyId,
      studentId: ctx.userId,
      courseId: lesson.courseId,
      moduleId: lesson.moduleId,
    })
      .select({ status: 1 })
      .lean<any>(),
  ]);

  if (!course) {
    throw notFound("Course not found");
  }
  if (!enrollment && !course.isFree) {
    throw forbidden("Student is not enrolled in this course");
  }
  if (!moduleProgress || moduleProgress.status === ModuleProgressStatus.LOCKED) {
    throw forbidden("Module is locked");
  }

  const previousLesson = await Lesson.findOne({
    academyId: lesson.academyId,
    courseId: lesson.courseId,
    moduleId: lesson.moduleId,
    order: { $lt: lesson.order },
    deletedAt: null,
    published: true,
  })
    .sort({ order: -1 })
    .select({ _id: 1 })
    .lean<any>();

  if (!previousLesson) {
    return;
  }

  const previousProgress = await LessonProgress.findOne({
    academyId: lesson.academyId,
    studentId: ctx.userId,
    lessonId: previousLesson._id,
    completedAt: { $ne: null },
  })
    .select({ _id: 1 })
    .lean<any>();

  if (!previousProgress) {
    throw forbidden("Complete previous lesson first");
  }
}

export async function assertMentorCanAccessLesson(input: {
  ctx: RequestContext;
  lesson: { courseId: Types.ObjectId };
}) {
  const { ctx, lesson } = input;
  await assertMentorAssignedToCourse(ctx, lesson.courseId);
}
