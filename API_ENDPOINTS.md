# API Endpoints (Single Reference)

Base URL: `http://localhost:3000`

Auth header (protected endpoints):
- `Authorization: Bearer <access_token>`

Swagger docs:
- UI: `http://localhost:3000/swagger.html`
- OpenAPI JSON: `http://localhost:3000/api/openapi`

## Auth

1. `POST /api/v1/auth/login` (`PUBLIC`)
2. `POST /api/v1/auth/refresh` (`PUBLIC`)
3. `GET /api/v1/auth/me` (`SUPERADMIN`, `ADMIN`, `MENTOR`, `STUDENT`)

## Superadmin

1. `POST /api/v1/superadmin/admins` (`SUPERADMIN`)
2. `GET /api/v1/superadmin/admins?q=&status=&academyId=` (`SUPERADMIN`)
3. `PATCH /api/v1/superadmin/admins/:adminId` (`SUPERADMIN`)
4. `DELETE /api/v1/superadmin/admins/:adminId` (`SUPERADMIN`)
5. `GET /api/v1/superadmin/academies?q=&status=` (`SUPERADMIN`)
6. `GET /api/v1/superadmin/academies/:academyId` (`SUPERADMIN`)
7. `PATCH /api/v1/superadmin/academies/:academyId` (`SUPERADMIN`)

## Academy Members (Admin)

1. `GET /api/v1/academy/members?role=&status=&q=` (`ADMIN`)
2. `POST /api/v1/academy/members` (`ADMIN`)
3. `PATCH /api/v1/academy/members/:memberId` (`ADMIN`)
4. `DELETE /api/v1/academy/members/:memberId` (`ADMIN`)

## Courses

1. `GET /api/v1/courses?q=&published=&academyId=` (`SUPERADMIN`, `ADMIN`, `MENTOR`, `STUDENT`)
2. `POST /api/v1/courses` (`ADMIN`, `MENTOR`)
3. `GET /api/v1/courses/:courseId?includeLessons=1` (`SUPERADMIN`, `ADMIN`, `MENTOR`, `STUDENT`)
4. `PATCH /api/v1/courses/:courseId` (`ADMIN`, `MENTOR`)
5. `POST /api/v1/courses/:courseId/enrollments` (`ADMIN`)

## Modules

1. `POST /api/v1/courses/:courseId/modules` (`ADMIN`, `MENTOR`)
2. `PATCH /api/v1/courses/:courseId/modules/:moduleId` (`ADMIN`, `MENTOR`)

## Lessons

1. `POST /api/v1/courses/:courseId/modules/:moduleId/lessons` (`ADMIN`, `MENTOR`)
2. `PATCH /api/v1/courses/:courseId/modules/:moduleId/lessons/:lessonId` (`ADMIN`, `MENTOR`)
3. `GET /api/v1/lessons/:lessonId/comments?limit=` (`ADMIN`, `MENTOR`, `STUDENT`)
4. `POST /api/v1/lessons/:lessonId/comments` (`STUDENT`)
5. `PATCH /api/v1/lessons/:lessonId/comments/:commentId` (`STUDENT`)
6. `DELETE /api/v1/lessons/:lessonId/comments/:commentId` (`STUDENT`)
7. `GET /api/v1/lessons/:lessonId/feedback?studentId=&limit=` (`ADMIN`, `MENTOR`)
8. `POST /api/v1/lessons/:lessonId/feedback` (`MENTOR`)

## Progression

1. `POST /api/v1/courses/:courseId/modules/:moduleId/lessons/:lessonId/progress` (`STUDENT`)
2. `POST /api/v1/progression/modules/:moduleId/request` (`STUDENT`)
3. `POST /api/v1/progression/modules/:moduleId/approve` (`ADMIN`, `MENTOR`)

## Student Analytics

1. `GET /api/v1/students/:studentId/progress?courseId=` (`ADMIN`, `MENTOR`, `STUDENT:self`)

## Course Analytics

1. `GET /api/v1/analytics/courses/:courseId/overview` (`SUPERADMIN`, `ADMIN`, `MENTOR`)

## Quick request body examples

### Login
```json
{
  "email": "admin@academy.com",
  "password": "StrongPassword123"
}
```

### Create member
```json
{
  "role": "MENTOR",
  "email": "mentor@academy.com",
  "password": "StrongPassword123",
  "fullName": "Mentor One",
  "assignedCourseIds": []
}
```

### Create course
```json
{
  "slug": "nodejs-backend",
  "title": "Node.js Backend",
  "description": "API fundamentals",
  "isFree": false,
  "price": 49,
  "published": false,
  "mentorIds": []
}
```

### Create module
```json
{
  "order": 1,
  "title": "Getting Started",
  "description": "Intro module",
  "published": true
}
```

### Create lesson
```json
{
  "order": 1,
  "title": "Course Overview",
  "videoAssetId": "vid_abc123",
  "durationSec": 600,
  "isPreview": true,
  "published": true
}
```

### Record lesson progress
```json
{
  "watchedSec": 540
}
```

### Approve module progression
```json
{
  "studentId": "65ab12cd34ef56aa78bb90dd",
  "decision": "APPROVED",
  "note": "Good progress"
}
```

### Create lesson comment
```json
{
  "body": "Lesson was very useful"
}
```

### Create lesson feedback
```json
{
  "studentId": "65ab12cd34ef56aa78bb90dd",
  "body": "Please rewatch dependency injection part"
}
```
