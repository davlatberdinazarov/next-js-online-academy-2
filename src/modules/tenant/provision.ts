import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { conflict, forbidden } from "@/lib/http";
import {
  Academy,
  AcademyMember,
  AcademyMemberRole,
  GlobalRole,
  User,
  UserStatus,
} from "@/models";
import { writeAuditLog } from "@/modules/audit/service";
import type { RequestContext } from "@/modules/auth/types";

export async function provisionAdminWithAcademy(input: {
  ctx: RequestContext;
  email: string;
  password: string;
  fullName: string;
  academyName: string;
  academySlug: string;
}) {
  if (input.ctx.globalRole !== GlobalRole.SUPERADMIN) {
    throw forbidden("Only superadmin can provision academy admins");
  }

  await connectToDatabase();

  const session = await mongoose.startSession();
  try {
    let created: {
      userId: string;
      academyId: string;
      academyMemberId: string;
    } | null = null;

    await session.withTransaction(async () => {
      const normalizedEmail = input.email.trim().toLowerCase();
      const normalizedSlug = input.academySlug.trim().toLowerCase();

      const [existingUser, existingAcademy] = await Promise.all([
        User.findOne({ email: normalizedEmail }).session(session).select({ _id: 1 }).lean(),
        Academy.findOne({ slug: normalizedSlug }).session(session).select({ _id: 1 }).lean(),
      ]);

      if (existingUser) {
        throw conflict("User with this email already exists");
      }

      if (existingAcademy) {
        throw conflict("Academy slug already exists");
      }

      const passwordHash = await bcrypt.hash(input.password, 12);

      const adminUser = await User.create(
        [
          {
            email: normalizedEmail,
            passwordHash,
            fullName: input.fullName.trim(),
            globalRole: GlobalRole.NONE,
            status: UserStatus.ACTIVE,
          },
        ],
        { session }
      );

      const academy = await Academy.create(
        [
          {
            name: input.academyName.trim(),
            slug: normalizedSlug,
            ownerAdminUserId: adminUser[0]._id,
          },
        ],
        { session }
      );

      const member = await AcademyMember.create(
        [
          {
            academyId: academy[0]._id,
            userId: adminUser[0]._id,
            role: AcademyMemberRole.ADMIN,
            status: UserStatus.ACTIVE,
          },
        ],
        { session }
      );

      created = {
        userId: adminUser[0]._id.toString(),
        academyId: academy[0]._id.toString(),
        academyMemberId: member[0]._id.toString(),
      };
    });

    await writeAuditLog({
      actorId: input.ctx.userId,
      academyId: null,
      action: "superadmin.provision_admin",
      resourceType: "academy",
      metadata: {
        created,
        email: input.email,
      },
      ip: input.ctx.ip,
      ua: input.ctx.userAgent,
    });

    return created;
  } finally {
    await session.endSession();
  }
}
