import { Types } from "mongoose";
import { forbidden } from "@/lib/http";
import { Course, Enrollment, EnrollmentStatus } from "@/models";
import type { RequestContext } from "@/modules/auth/types";

export async function assertMentorCanViewStudentInCourse(input: {
  ctx: RequestContext;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
}) {
  const { ctx, studentId, courseId } = input;

  if (!ctx.membership) {
    throw forbidden("Membership required");
  }

  const [course, enrollment] = await Promise.all([
    Course.findOne({
      _id: courseId,
      academyId: ctx.membership.academyId,
      deletedAt: null,
    })
      .select({ mentorIds: 1 })
      .lean<any>(),
    Enrollment.findOne({
      academyId: ctx.membership.academyId,
      studentId,
      courseId,
      status: EnrollmentStatus.ACTIVE,
    })
      .select({ _id: 1 })
      .lean(),
  ]);

  if (!course || !enrollment) {
    throw forbidden("Student-course relation not available");
  }

  const assigned = course.mentorIds.some(
    (mentorId: Types.ObjectId) => mentorId.toString() === ctx.userId.toString()
  );
  const isAssignedViaMembership = ctx.membership.assignedCourseIds.some(
    (assignedCourseId) => assignedCourseId.toString() === courseId.toString()
  );
  if (!assigned && !isAssignedViaMembership) {
    throw forbidden("Mentor cannot access this student");
  }
}
