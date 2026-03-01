import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMember,
  AcademyMemberRole,
  Enrollment,
  EnrollmentStatus,
  LessonFeedback,
  User,
  UserStatus,
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertMentorCanAccessLesson, getLessonInAcademy } from "@/modules/lessons/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  studentId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const BodySchema = z.object({
  studentId: z.string().min(1),
  body: z.string().min(1).max(5000),
});

export const GET = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  if (!ctx.membership) {
    throw forbidden("Tenant membership required");
  }

  const params = await routeCtx.params;
  const query = QuerySchema.parse({
    studentId: req.nextUrl.searchParams.get("studentId") ?? undefined,
    limit: req.nextUrl.searchParams.get("limit") ?? "50",
  });
  const lessonId = toObjectId(params.lessonId, "lessonId");
  const lesson = await getLessonInAcademy({
    academyId: ctx.membership.academyId,
    lessonId,
  });

  if (ctx.membership.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.MENTOR_FEEDBACK_CREATE);
    await assertMentorCanAccessLesson({ ctx, lesson });
  } else if (ctx.membership.role !== AcademyMemberRole.ADMIN) {
    throw forbidden("Role cannot view lesson feedback");
  }

  const filter: Record<string, unknown> = {
    academyId: ctx.membership.academyId,
    lessonId: lesson._id,
  };
  if (query.studentId) {
    filter.studentId = toObjectId(query.studentId, "studentId");
  }
  if (ctx.membership.role === AcademyMemberRole.MENTOR) {
    filter.mentorId = ctx.userId;
  }

  const feedbacks = await LessonFeedback.find(filter)
    .sort({ createdAt: -1 })
    .limit(query.limit)
    .lean<any[]>();

  const userIds = [
    ...new Set(
      feedbacks.flatMap((feedback) => [
        feedback.studentId.toString(),
        feedback.mentorId.toString(),
      ])
    ),
  ].map((id) => toObjectId(id, "userId"));

  const users = await User.find({ _id: { $in: userIds } })
    .select({ _id: 1, fullName: 1, email: 1 })
    .lean<any[]>();
  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  return {
    feedback: feedbacks.map((item) => ({
      feedbackId: item._id,
      studentId: item.studentId,
      mentorId: item.mentorId,
      body: item.body,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      student: userMap.get(item.studentId.toString()) ?? null,
      mentor: userMap.get(item.mentorId.toString()) ?? null,
    })),
  };
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.MENTOR_FEEDBACK_CREATE);

  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.MENTOR) {
    throw forbidden("Only mentor can leave lesson feedback");
  }

  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());
  const lessonId = toObjectId(params.lessonId, "lessonId");
  const studentId = toObjectId(body.studentId, "studentId");
  const lesson = await getLessonInAcademy({
    academyId: ctx.membership.academyId,
    lessonId,
  });

  await assertMentorCanAccessLesson({ ctx, lesson });

  const [studentMembership, enrollment] = await Promise.all([
    AcademyMember.findOne({
      academyId: ctx.membership.academyId,
      userId: studentId,
      role: AcademyMemberRole.STUDENT,
      status: UserStatus.ACTIVE,
    })
      .select({ _id: 1 })
      .lean<any>(),
    Enrollment.findOne({
      academyId: ctx.membership.academyId,
      studentId,
      courseId: lesson.courseId,
      status: EnrollmentStatus.ACTIVE,
    })
      .select({ _id: 1 })
      .lean<any>(),
  ]);

  if (!studentMembership || !enrollment) {
    throw notFound("Student is not active in this lesson course");
  }

  const feedback = await LessonFeedback.findOneAndUpdate(
    {
      academyId: ctx.membership.academyId,
      lessonId: lesson._id,
      studentId,
      mentorId: ctx.userId,
    },
    {
      $set: {
        academyId: ctx.membership.academyId,
        lessonId: lesson._id,
        studentId,
        mentorId: ctx.userId,
        body: body.body.trim(),
      },
    },
    { upsert: true, new: true }
  ).lean<any>();

  return { feedbackId: feedback._id };
});
