import crypto from "node:crypto";
import { SignJWT } from "jose";
import { env } from "@/lib/env";
import type { GlobalRole } from "@/models";

type TokenType = "access" | "refresh";

type IssueTokenInput = {
  userId: string;
  globalRole: GlobalRole;
  sessionId: string;
  tokenType: TokenType;
  expiresIn: string;
};

const secret = new TextEncoder().encode(env.JWT_SECRET);

async function issueToken(input: IssueTokenInput) {
  return new SignJWT({
    globalRole: input.globalRole,
    sessionId: input.sessionId,
    tokenType: input.tokenType,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setSubject(input.userId)
    .setIssuedAt()
    .setExpirationTime(input.expiresIn)
    .sign(secret);
}

export function generateSessionId() {
  return crypto.randomUUID();
}

export async function issueAccessToken(input: {
  userId: string;
  globalRole: GlobalRole;
  sessionId: string;
}) {
  return issueToken({
    ...input,
    tokenType: "access",
    expiresIn: "15m",
  });
}

export async function issueRefreshToken(input: {
  userId: string;
  globalRole: GlobalRole;
  sessionId: string;
}) {
  return issueToken({
    ...input,
    tokenType: "refresh",
    expiresIn: "7d",
  });
}
