# Online Academy Backend (Next.js + MongoDB)

Production-oriented backend skeleton for a multi-tenant academy system with strict RBAC and backend-enforced progression.

## Architecture Summary

- Framework: Next.js App Router (`/api/v1/*` route handlers)
- Database: MongoDB + Mongoose
- Auth: JWT (verified with `jose`)
- Validation: `zod`
- Auditability: `audit_logs` collection + privileged action logging
- Multi-tenancy: `academyId` is required on all tenant-owned entities

## API Docs

- Swagger UI: `/swagger.html`
- OpenAPI JSON: `/api/openapi`

## Domain Model

Course hierarchy:

- `Course`
- `CourseModule` (child of course)
- `Lesson` (child of module)

Progression entities:

- `LessonProgress`
- `ModuleProgress`
- `ProgressionApproval`

Tenant and identity entities:

- `User`
- `Academy`
- `AcademyMember`
- `Enrollment`

## Role Permission Matrix

| Action | SUPERADMIN | ADMIN | MENTOR | STUDENT |
|---|---|---|---|---|
| Provision Admin | Allow | Deny | Deny | Deny |
| Manage all admins | Allow | Deny | Deny | Deny |
| View all academies | Allow | Deny | Deny | Deny |
| CRUD mentors (own academy) | Deny | Allow | Deny | Deny |
| CRUD students (own academy) | Deny | Allow | Deny | Deny |
| Manage courses/modules/lessons | Deny | Allow (own academy) | Allow (assigned courses) | Deny |
| View students | Deny | Own academy | Own students (course-assigned) | Self only |
| Approve module progression | Deny | Allow (own academy) | Allow (assigned course only) | Deny |
| Watch lessons | Deny | Deny | Deny | Own enrolled/free courses |
| Comment lesson | Deny | Deny | Deny | Allow |
| Leave lesson feedback | Deny | Optional | Allow | Deny |

## Backend-Enforced Progression Rules

State machine (`module_progress.status`):

- `LOCKED`
- `IN_PROGRESS`
- `PENDING_APPROVAL`
- `APPROVED`
- `REJECTED`

Rules:

1. Student can watch a lesson only if module is not `LOCKED`.
2. Lesson N unlocks only after lesson N-1 is completed.
3. A lesson becomes complete when watched ratio reaches `>= 95%`.
4. Free-course learners are auto-enrolled on first progression event.
5. When all lessons in module are complete, module moves to `PENDING_APPROVAL`.
6. Only `ADMIN` or assigned `MENTOR` can approve/reject.
7. Approval unlocks next module (`LOCKED -> IN_PROGRESS`) in transaction.
8. All progression-sensitive transitions happen in backend services.

## Tenant Isolation Strategy

- `academyId` stored on all tenant data models.
- Non-superadmin requests must resolve active membership from `academy_members`.
- Resource queries are always scoped by `academyId`.
- Cross-academy lookups return `404/forbidden` without leaking tenant existence.

## Key Endpoints

- `POST /api/v1/superadmin/admins`
  - Superadmin provisions admin + academy without registration.
- `GET /api/v1/courses/:courseId`
  - Role-aware read with student unlock metadata.
- `POST /api/v1/courses/:courseId/modules/:moduleId/lessons/:lessonId/progress`
  - Student reports watch progress, backend validates sequence.
- `POST /api/v1/progression/modules/:moduleId/request`
  - Student requests module approval after completion.
- `POST /api/v1/progression/modules/:moduleId/approve`
  - Admin/Mentor approve or reject.

## Security Controls and Edge Cases Covered

- Prevent tenant spoofing (`academyId` not trusted from client).
- Prevent IDOR on course/module/student IDs with scoped queries.
- Prevent mentor approving non-assigned course students.
- Prevent skipping lessons via direct endpoint calls.
- Prevent unlocking next module without explicit approval.
- Mitigate race conditions via transactions + optimistic `version` checks.
- Avoid duplicate enrollment/progress with compound unique indexes.
- Keep audit trail for privileged actions.

## Data Collections and Index Notes

Main indexes are declared in model schemas:

- Unique: `academyId + slug`, `courseId + order`, `moduleId + order`, `studentId + lessonId`, `studentId + moduleId`
- Lookup: `academyId + role`, `academyId + status`, `academyId + createdAt`
- Access-control oriented: `academyId + studentId + courseId`

## Project Structure

- `src/models/*`: Mongoose schemas with indexes and tenant fields
- `src/modules/auth/*`: JWT + request context
- `src/modules/rbac/*`: role-action policy engine
- `src/modules/tenant/*`: tenancy and provisioning service
- `src/modules/progression/*`: progression domain logic + transaction workflows
- `src/app/api/v1/*`: route handlers
- `middleware.ts`: early auth-header gate for `/api/v1`

## Run

1. Copy envs:
   - `cp .env.example .env`
2. Install dependencies:
   - `npm install`
3. Start dev server:
   - `npm run dev`
