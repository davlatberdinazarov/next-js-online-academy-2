export const GlobalRole = {
  SUPERADMIN: "SUPERADMIN",
  NONE: "NONE",
} as const;

export type GlobalRole = (typeof GlobalRole)[keyof typeof GlobalRole];

export const AcademyMemberRole = {
  ADMIN: "ADMIN",
  MENTOR: "MENTOR",
  STUDENT: "STUDENT",
} as const;

export type AcademyMemberRole =
  (typeof AcademyMemberRole)[keyof typeof AcademyMemberRole];

export const UserStatus = {
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  INACTIVE: "INACTIVE",
} as const;

export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const AcademyStatus = {
  ACTIVE: "ACTIVE",
  ARCHIVED: "ARCHIVED",
} as const;

export type AcademyStatus = (typeof AcademyStatus)[keyof typeof AcademyStatus];

export const CourseEnrollmentSource = {
  FREE: "FREE",
  PURCHASE: "PURCHASE",
} as const;

export type CourseEnrollmentSource =
  (typeof CourseEnrollmentSource)[keyof typeof CourseEnrollmentSource];

export const EnrollmentStatus = {
  ACTIVE: "ACTIVE",
  CANCELLED: "CANCELLED",
  COMPLETED: "COMPLETED",
} as const;

export type EnrollmentStatus =
  (typeof EnrollmentStatus)[keyof typeof EnrollmentStatus];

export const ModuleProgressStatus = {
  LOCKED: "LOCKED",
  IN_PROGRESS: "IN_PROGRESS",
  PENDING_APPROVAL: "PENDING_APPROVAL",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

export type ModuleProgressStatus =
  (typeof ModuleProgressStatus)[keyof typeof ModuleProgressStatus];

export const ProgressionDecision = {
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

export type ProgressionDecision =
  (typeof ProgressionDecision)[keyof typeof ProgressionDecision];
