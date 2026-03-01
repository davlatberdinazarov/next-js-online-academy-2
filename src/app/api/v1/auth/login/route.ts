import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { unauthorized, withErrorHandling } from "@/lib/http";
import { AcademyMember, GlobalRole, User, UserStatus } from "@/models";
import {
  generateSessionId,
  issueAccessToken,
  issueRefreshToken,
} from "@/modules/auth/tokens";

const BodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export const POST = withErrorHandling(async (req) => {
  await connectToDatabase();

  const body = BodySchema.parse(await req.json());
  const email = body.email.trim().toLowerCase();

  const user = await User.findOne({ email }).lean<any>();
  if (!user || user.status !== UserStatus.ACTIVE) {
    throw unauthorized("Invalid credentials");
  }

  const matched = await bcrypt.compare(body.password, user.passwordHash);
  if (!matched) {
    throw unauthorized("Invalid credentials");
  }

  let membership: any = null;
  if (user.globalRole !== GlobalRole.SUPERADMIN) {
    membership = await AcademyMember.findOne({
      userId: user._id,
      status: UserStatus.ACTIVE,
    })
      .select({ academyId: 1, role: 1, status: 1, assignedCourseIds: 1 })
      .lean();

    if (!membership) {
      throw unauthorized("No active academy membership");
    }
  }

  const sessionId = generateSessionId();
  const accessToken = await issueAccessToken({
    userId: user._id.toString(),
    globalRole: user.globalRole,
    sessionId,
  });
  const refreshToken = await issueRefreshToken({
    userId: user._id.toString(),
    globalRole: user.globalRole,
    sessionId,
  });

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    expiresInSec: 900,
    user: {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
      globalRole: user.globalRole,
      membership,
    },
  };
});
