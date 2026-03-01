import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { AcademyMemberRole, LessonComment, User } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import {
  assertMentorCanAccessLesson,
  assertStudentCanAccessLesson,
  getLessonInAcademy,
} from "@/modules/lessons/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const BodySchema = z.object({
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
    limit: req.nextUrl.searchParams.get("limit") ?? "50",
  });
  const lessonId = toObjectId(params.lessonId, "lessonId");
  const lesson = await getLessonInAcademy({
    academyId: ctx.membership.academyId,
    lessonId,
  });

  if (ctx.membership.role === AcademyMemberRole.STUDENT) {
    requireAction(ctx, Action.STUDENT_COURSE_READ_OWNED);
    await assertStudentCanAccessLesson({ ctx, lesson });
  } else if (ctx.membership.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.MENTOR_COURSE_MANAGE_ASSIGNED);
    await assertMentorCanAccessLesson({ ctx, lesson });
  } else if (ctx.membership.role !== AcademyMemberRole.ADMIN) {
    throw forbidden("Role cannot access lesson comments");
  }

  const comments = await LessonComment.find({
    academyId: ctx.membership.academyId,
    lessonId: lesson._id,
  })
    .sort({ createdAt: -1 })
    .limit(query.limit)
    .lean<any[]>();

  const studentIds = [...new Set(comments.map((comment) => comment.studentId.toString()))].map(
    (id) => toObjectId(id, "studentId")
  );
  const students = await User.find({ _id: { $in: studentIds } })
    .select({ _id: 1, fullName: 1 })
    .lean<any[]>();
  const studentMap = new Map(students.map((student) => [student._id.toString(), student]));

  return {
    comments: comments.map((comment) => ({
      commentId: comment._id,
      studentId: comment.studentId,
      body: comment.body,
      editedAt: comment.editedAt ?? null,
      createdAt: comment.createdAt,
      student: studentMap.get(comment.studentId.toString()) ?? null,
    })),
  };
});

export const POST = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.STUDENT_COMMENT_CREATE);

  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.STUDENT) {
    throw forbidden("Only student can create lesson comments");
  }

  const params = await routeCtx.params;
  const body = BodySchema.parse(await req.json());
  const lessonId = toObjectId(params.lessonId, "lessonId");
  const lesson = await getLessonInAcademy({
    academyId: ctx.membership.academyId,
    lessonId,
  });

  await assertStudentCanAccessLesson({ ctx, lesson });

  const comment = await LessonComment.create({
    academyId: ctx.membership.academyId,
    lessonId: lesson._id,
    studentId: ctx.userId,
    body: body.body.trim(),
  });

  return { commentId: comment._id };
});
