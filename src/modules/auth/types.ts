import { Types } from "mongoose";
import type { AcademyMemberRole, GlobalRole, UserStatus } from "@/models/enums";

export type AuthTokenPayload = {
  sub: string;
  globalRole: GlobalRole;
  sessionId: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
};

export type MembershipSnapshot = {
  academyId: Types.ObjectId;
  role: AcademyMemberRole;
  status: UserStatus;
  assignedCourseIds: Types.ObjectId[];
};

export type RequestContext = {
  userId: Types.ObjectId;
  globalRole: GlobalRole;
  membership: MembershipSnapshot | null;
  ip: string;
  userAgent: string;
};
