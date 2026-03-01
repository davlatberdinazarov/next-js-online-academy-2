import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMember,
  AcademyMemberRole,
  CourseEnrollmentSource,
  Enrollment,
  EnrollmentStatus,
  UserStatus,
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertCourseManageAccess } from "@/modules/courses/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const BodySchema = z.object({
  studentId: z.string().min(1),
  source: z.enum(["FREE", "PURCHASE"]).default("PURCHASE"),
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.ADMIN) {
    throw forbidden("Only admin can enroll students directly");
  }

  requireAction(ctx, Action.ADMIN_STUDENT_MANAGE);

  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());

  const courseId = toObjectId(params.courseId, "courseId");
  const studentId = toObjectId(body.studentId, "studentId");

  const course = await assertCourseManageAccess(ctx, courseId);

  const studentMember = await AcademyMember.findOne({
    academyId: ctx.membership.academyId,
    userId: studentId,
    role: AcademyMemberRole.STUDENT,
    status: UserStatus.ACTIVE,
  })
    .select({ _id: 1 })
    .lean();

  if (!studentMember) {
    throw forbidden("Student is not active in this academy");
  }

  await Enrollment.updateOne(
    {
      academyId: ctx.membership.academyId,
      studentId,
      courseId: course._id,
    },
    {
      $set: {
        academyId: ctx.membership.academyId,
        studentId,
        courseId: course._id,
        source:
          body.source === "FREE"
            ? CourseEnrollmentSource.FREE
            : CourseEnrollmentSource.PURCHASE,
        status: EnrollmentStatus.ACTIVE,
      },
    },
    { upsert: true }
  );

  return { enrolled: true };
});
