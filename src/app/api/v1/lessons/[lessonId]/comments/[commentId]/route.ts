import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, notFound, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import { AcademyMemberRole, LessonComment } from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { assertStudentCanAccessLesson, getLessonInAcademy } from "@/modules/lessons/access";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const PatchBodySchema = z.object({
  body: z.string().min(1).max(5000),
});

export const PATCH = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.STUDENT_COMMENT_CREATE);

  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.STUDENT) {
    throw forbidden("Only student can edit lesson comments");
  }

  const params = await routeCtx.params;
  const lessonId = toObjectId(params.lessonId, "lessonId");
  const commentId = toObjectId(params.commentId, "commentId");
  const body = PatchBodySchema.parse(await req.json());

  const lesson = await getLessonInAcademy({
    academyId: ctx.membership.academyId,
    lessonId,
  });
  await assertStudentCanAccessLesson({ ctx, lesson });

  const comment = await LessonComment.findOne({
    _id: commentId,
    academyId: ctx.membership.academyId,
    lessonId: lesson._id,
  }).lean<any>();

  if (!comment) {
    throw notFound("Comment not found");
  }
  if (comment.studentId.toString() !== ctx.userId.toString()) {
    throw forbidden("You can edit only your own comments");
  }

  await LessonComment.updateOne(
    { _id: commentId },
    { $set: { body: body.body.trim(), editedAt: new Date() } }
  );

  return { updated: true };
});

export const DELETE = withErrorHandling(async (req, routeCtx) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  requireAction(ctx, Action.STUDENT_COMMENT_CREATE);

  if (!ctx.membership || ctx.membership.role !== AcademyMemberRole.STUDENT) {
    throw forbidden("Only student can delete lesson comments");
  }

  const params = await routeCtx.params;
  const lessonId = toObjectId(params.lessonId, "lessonId");
  const commentId = toObjectId(params.commentId, "commentId");

  const lesson = await getLessonInAcademy({
    academyId: ctx.membership.academyId,
    lessonId,
  });
  await assertStudentCanAccessLesson({ ctx, lesson });

  const comment = await LessonComment.findOne({
    _id: commentId,
    academyId: ctx.membership.academyId,
    lessonId: lesson._id,
  }).lean<any>();

  if (!comment) {
    throw notFound("Comment not found");
  }
  if (comment.studentId.toString() !== ctx.userId.toString()) {
    throw forbidden("You can delete only your own comments");
  }

  await LessonComment.deleteOne({ _id: commentId });
  return { deleted: true };
});
