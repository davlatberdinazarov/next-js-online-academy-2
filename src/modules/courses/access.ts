import { Types } from "mongoose";
import { forbidden, notFound } from "@/lib/http";
import { AcademyMemberRole, Course } from "@/models";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";
import type { RequestContext } from "@/modules/auth/types";

export async function assertMentorAssignedToCourse(
  ctx: RequestContext,
  courseId: Types.ObjectId
) {
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.MENTOR) {
    throw forbidden("Mentor role required");
  }

  const course = await Course.findOne({
    _id: courseId,
    academyId: ctx.membership.academyId,
    deletedAt: null,
  })
    .select({ _id: 1, mentorIds: 1 })
    .lean<any>();

  if (!course) {
    throw forbidden("Course unavailable in your academy");
  }

  const assigned =
    course.mentorIds.some((mentorId: Types.ObjectId) => mentorId.toString() === ctx.userId.toString()) ||
    ctx.membership.assignedCourseIds.some(
      (assignedCourseId) => assignedCourseId.toString() === courseId.toString()
    );

  if (!assigned) {
    throw forbidden("Mentor is not assigned to this course");
  }
}

export async function getCourseInTenant(
  ctx: RequestContext,
  courseId: Types.ObjectId
) {
  if (!ctx.membership) {
    throw forbidden("Tenant membership required");
  }

  const course = await Course.findOne({
    _id: courseId,
    academyId: ctx.membership.academyId,
    deletedAt: null,
  }).lean<any>();

  if (!course) {
    throw notFound("Course not found");
  }

  return course;
}

export async function assertCourseManageAccess(
  ctx: RequestContext,
  courseId: Types.ObjectId
) {
  if (!ctx.membership) {
    throw forbidden("Tenant membership required");
  }

  if (ctx.membership.role === AcademyMemberRole.ADMIN) {
    requireAction(ctx, Action.ADMIN_COURSE_MANAGE);
    return getCourseInTenant(ctx, courseId);
  }

  if (ctx.membership.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.MENTOR_COURSE_MANAGE_ASSIGNED);
    const course = await getCourseInTenant(ctx, courseId);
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

    return course;
  }

  throw forbidden("Only admin or mentor can manage courses");
}
