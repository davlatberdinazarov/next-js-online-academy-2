import { jwtVerify } from "jose";
import { env } from "@/lib/env";
import { unauthorized } from "@/lib/http";
import type { AuthTokenPayload } from "@/modules/auth/types";

const secret = new TextEncoder().encode(env.JWT_SECRET);

export async function verifyAccessToken(token: string): Promise<AuthTokenPayload> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (payload.tokenType !== "access") {
      throw unauthorized("Invalid token type");
    }

    return {
      sub: String(payload.sub),
      globalRole: (payload.globalRole as AuthTokenPayload["globalRole"]) ?? "NONE",
      sessionId: String(payload.sessionId ?? ""),
      iat: Number(payload.iat ?? 0),
      exp: Number(payload.exp ?? 0),
      iss: String(payload.iss ?? ""),
      aud: String(payload.aud ?? ""),
    };
  } catch {
    throw unauthorized("Invalid or expired token");
  }
}

export async function verifyRefreshToken(token: string): Promise<AuthTokenPayload> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (payload.tokenType !== "refresh") {
      throw unauthorized("Invalid refresh token");
    }

    return {
      sub: String(payload.sub),
      globalRole: (payload.globalRole as AuthTokenPayload["globalRole"]) ?? "NONE",
      sessionId: String(payload.sessionId ?? ""),
      iat: Number(payload.iat ?? 0),
      exp: Number(payload.exp ?? 0),
      iss: String(payload.iss ?? ""),
      aud: String(payload.aud ?? ""),
    };
  } catch {
    throw unauthorized("Invalid or expired refresh token");
  }
}
