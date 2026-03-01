import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { forbidden, withErrorHandling } from "@/lib/http";
import { toObjectId } from "@/lib/object-id";
import {
  AcademyMember,
  AcademyMemberRole,
  Course,
  Enrollment,
  EnrollmentStatus,
  GlobalRole,
  UserStatus,
} from "@/models";
import { getRequestContext } from "@/modules/auth/context";
import { Action } from "@/modules/rbac/actions";
import { requireAction } from "@/modules/rbac/policy";

const QuerySchema = z.object({
  q: z.string().max(120).optional(),
  published: z.enum(["0", "1"]).optional(),
  academyId: z.string().optional(),
});

const CreateBodySchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(2).max(180),
  description: z.string().max(5000).optional(),
  isFree: z.boolean().default(false),
  price: z.number().min(0).default(0),
  published: z.boolean().default(false),
  mentorIds: z.array(z.string().min(1)).optional(),
});

export const GET = withErrorHandling(async (req) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  const query = QuerySchema.parse({
    q: req.nextUrl.searchParams.get("q") ?? undefined,
    published: req.nextUrl.searchParams.get("published") ?? undefined,
    academyId: req.nextUrl.searchParams.get("academyId") ?? undefined,
  });

  const filter: Record<string, unknown> = {
    deletedAt: null,
  };

  if (ctx.globalRole === GlobalRole.SUPERADMIN) {
    if (query.academyId) {
      filter.academyId = toObjectId(query.academyId, "academyId");
    }
  } else {
    if (!ctx.membership) {
      throw forbidden("Academy membership required");
    }

    filter.academyId = ctx.membership.academyId;

    if (ctx.membership.role === AcademyMemberRole.ADMIN) {
      requireAction(ctx, Action.ADMIN_COURSE_MANAGE);
    }

    if (ctx.membership.role === AcademyMemberRole.MENTOR) {
      requireAction(ctx, Action.MENTOR_COURSE_MANAGE_ASSIGNED);
      filter.mentorIds = ctx.userId;
    }

    if (ctx.membership.role === AcademyMemberRole.STUDENT) {
      requireAction(ctx, Action.STUDENT_COURSE_READ_OWNED);

      const enrollments = await Enrollment.find({
        academyId: ctx.membership.academyId,
        studentId: ctx.userId,
        status: EnrollmentStatus.ACTIVE,
      })
        .select({ courseId: 1 })
        .lean<any[]>();

      const enrolledCourseIds = enrollments.map((e) => e.courseId);
      filter.$and = [{ $or: [{ isFree: true }, { _id: { $in: enrolledCourseIds } }] }];
      filter.published = true;
    }
  }

  if (query.published && ctx.membership?.role !== AcademyMemberRole.STUDENT) {
    filter.published = query.published === "1";
  }

  if (query.q) {
    const searchClause = {
      $or: [
        { title: { $regex: query.q, $options: "i" } },
        { slug: { $regex: query.q, $options: "i" } },
      ],
    };

    if (Array.isArray(filter.$and)) {
      (filter.$and as any[]).push(searchClause);
    } else {
      filter.$or = searchClause.$or;
    }
  }

  const courses = await Course.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return { courses };
});

export const POST = withErrorHandling(async (req) => {
  await connectToDatabase();

  const ctx = await getRequestContext(req);
  if (!ctx.membership) {
    throw forbidden("Academy membership required");
  }

  const body = CreateBodySchema.parse(await req.json());

  let mentorIds = (body.mentorIds ?? []).map((id) => toObjectId(id, "mentorId"));

  if (ctx.membership.role === AcademyMemberRole.ADMIN) {
    requireAction(ctx, Action.ADMIN_COURSE_MANAGE);
  } else if (ctx.membership.role === AcademyMemberRole.MENTOR) {
    requireAction(ctx, Action.MENTOR_COURSE_MANAGE_ASSIGNED);
    mentorIds = [ctx.userId];
  } else {
    throw forbidden("Only admin or mentor can create courses");
  }

  if (mentorIds.length > 0) {
    const mentorsCount = await AcademyMember.countDocuments({
      academyId: ctx.membership.academyId,
      userId: { $in: mentorIds },
      role: AcademyMemberRole.MENTOR,
      status: UserStatus.ACTIVE,
    });

    if (mentorsCount !== mentorIds.length) {
      throw forbidden("Some mentors are invalid for this academy");
    }
  }

  const course = await Course.create({
    academyId: ctx.membership.academyId,
    slug: body.slug.trim().toLowerCase(),
    title: body.title.trim(),
    description: body.description?.trim() ?? "",
    isFree: body.isFree,
    price: body.isFree ? 0 : body.price,
    published: body.published,
    mentorIds,
  });

  return { courseId: course._id };
});
