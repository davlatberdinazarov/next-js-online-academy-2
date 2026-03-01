import { forbidden, unauthorized } from "@/lib/http";
import { AcademyMemberRole, GlobalRole } from "@/models";
import { Action } from "@/modules/rbac/actions";
import type { RequestContext } from "@/modules/auth/types";

const superadminActions = new Set<string>([
  Action.SUPERADMIN_ADMIN_CREATE,
  Action.SUPERADMIN_ADMIN_MANAGE,
  Action.SUPERADMIN_ACADEMY_READ_ALL,
]);

const roleActions: Record<AcademyMemberRole, Set<string>> = {
  [AcademyMemberRole.ADMIN]: new Set<string>([
    Action.ADMIN_MENTOR_MANAGE,
    Action.ADMIN_STUDENT_MANAGE,
    Action.ADMIN_COURSE_MANAGE,
    Action.ADMIN_PROGRESSION_APPROVE,
    Action.ADMIN_ANALYTICS_READ,
  ]),
  [AcademyMemberRole.MENTOR]: new Set<string>([
    Action.MENTOR_COURSE_MANAGE_ASSIGNED,
    Action.MENTOR_STUDENT_READ_OWN,
    Action.MENTOR_PROGRESSION_APPROVE,
    Action.MENTOR_ANALYTICS_READ,
    Action.MENTOR_FEEDBACK_CREATE,
  ]),
  [AcademyMemberRole.STUDENT]: new Set<string>([
    Action.STUDENT_COURSE_READ_OWNED,
    Action.STUDENT_LESSON_PROGRESS_UPDATE_SELF,
    Action.STUDENT_COMMENT_CREATE,
  ]),
};

export function requireAction(ctx: RequestContext, action: Action) {
  if (ctx.globalRole === GlobalRole.SUPERADMIN) {
    if (!superadminActions.has(action)) {
      throw forbidden("Superadmin cannot execute this tenant action directly");
    }
    return;
  }

  if (!ctx.membership) {
    throw unauthorized("Missing academy membership");
  }

  const allowed = roleActions[ctx.membership.role];
  if (!allowed.has(action)) {
    throw forbidden("Action not allowed for your role");
  }
}
