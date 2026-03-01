export const Action = {
  SUPERADMIN_ADMIN_CREATE: "superadmin.admin.create",
  SUPERADMIN_ADMIN_MANAGE: "superadmin.admin.manage",
  SUPERADMIN_ACADEMY_READ_ALL: "superadmin.academy.read_all",

  ADMIN_MENTOR_MANAGE: "admin.mentor.manage",
  ADMIN_STUDENT_MANAGE: "admin.student.manage",
  ADMIN_COURSE_MANAGE: "admin.course.manage",
  ADMIN_PROGRESSION_APPROVE: "admin.progression.approve",
  ADMIN_ANALYTICS_READ: "admin.analytics.read",

  MENTOR_COURSE_MANAGE_ASSIGNED: "mentor.course.manage_assigned",
  MENTOR_STUDENT_READ_OWN: "mentor.student.read_own",
  MENTOR_PROGRESSION_APPROVE: "mentor.progression.approve",
  MENTOR_ANALYTICS_READ: "mentor.analytics.read",
  MENTOR_FEEDBACK_CREATE: "mentor.feedback.create",

  STUDENT_COURSE_READ_OWNED: "student.course.read_owned",
  STUDENT_LESSON_PROGRESS_UPDATE_SELF: "student.lesson_progress.update_self",
  STUDENT_COMMENT_CREATE: "student.comment.create",
} as const;

export type Action = (typeof Action)[keyof typeof Action];
