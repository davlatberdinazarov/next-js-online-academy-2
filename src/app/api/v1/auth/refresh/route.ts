import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { unauthorized, withErrorHandling } from "@/lib/http";
import { AcademyMember, GlobalRole, User, UserStatus } from "@/models";
import { verifyRefreshToken } from "@/modules/auth/jwt";
import {
  generateSessionId,
  issueAccessToken,
  issueRefreshToken,
} from "@/modules/auth/tokens";

const BodySchema = z.object({
  refreshToken: z.string().min(16),
});

export const POST = withErrorHandling(async (req) => {
  await connectToDatabase();

  const body = BodySchema.parse(await req.json());
  const payload = await verifyRefreshToken(body.refreshToken);

  const user = await User.findById(payload.sub).lean<any>();
  if (!user || user.status !== UserStatus.ACTIVE) {
    throw unauthorized("User is not active");
  }

  if (user.globalRole !== GlobalRole.SUPERADMIN) {
    const membership = await AcademyMember.findOne({
      userId: user._id,
      status: UserStatus.ACTIVE,
    })
      .select({ _id: 1 })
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

  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    expiresInSec: 900,
  };
});
