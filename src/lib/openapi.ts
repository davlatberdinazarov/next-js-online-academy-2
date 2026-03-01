type OpenApiDocument = Record<string, unknown>;

export function buildOpenApiDocument(serverUrl: string): OpenApiDocument {
  return {
    openapi: "3.0.3",
    info: {
      title: "Online Academy API",
      version: "1.1.0",
      description:
        "Multi-tenant online academy backend with strict RBAC and backend-enforced progression.",
    },
    servers: [{ url: serverUrl }],
    tags: [
      { name: "Auth" },
      { name: "Superadmin" },
      { name: "AcademyMembers" },
      { name: "Courses" },
      { name: "Lessons" },
      { name: "Progression" },
      { name: "Students" },
      { name: "Analytics" },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: {
                code: { type: "string" },
                message: { type: "string" },
                details: {},
              },
              required: ["code", "message"],
            },
          },
          required: ["success", "error"],
        },
        LoginBody: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8, maxLength: 128 },
          },
        },
        RefreshBody: {
          type: "object",
          required: ["refreshToken"],
          properties: {
            refreshToken: { type: "string", minLength: 16 },
          },
        },
        CreateAdminBody: {
          type: "object",
          required: [
            "email",
            "password",
            "fullName",
            "academyName",
            "academySlug",
          ],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8, maxLength: 128 },
            fullName: { type: "string", minLength: 2, maxLength: 120 },
            academyName: { type: "string", minLength: 2, maxLength: 150 },
            academySlug: {
              type: "string",
              pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
              minLength: 2,
              maxLength: 80,
            },
          },
        },
        PatchAdminBody: {
          type: "object",
          properties: {
            fullName: { type: "string", minLength: 2, maxLength: 120 },
            status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "INACTIVE"] },
          },
        },
        PatchAcademyBody: {
          type: "object",
          properties: {
            name: { type: "string", minLength: 2, maxLength: 150 },
            status: { type: "string", enum: ["ACTIVE", "ARCHIVED"] },
          },
        },
        CreateMemberBody: {
          type: "object",
          required: ["role", "email", "password", "fullName"],
          properties: {
            role: { type: "string", enum: ["MENTOR", "STUDENT"] },
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8, maxLength: 128 },
            fullName: { type: "string", minLength: 2, maxLength: 120 },
            assignedCourseIds: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
        PatchMemberBody: {
          type: "object",
          properties: {
            fullName: { type: "string", minLength: 2, maxLength: 120 },
            status: {
              type: "string",
              enum: ["ACTIVE", "SUSPENDED", "INACTIVE"],
            },
            assignedCourseIds: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
        CreateCourseBody: {
          type: "object",
          required: ["slug", "title"],
          properties: {
            slug: {
              type: "string",
              pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
            },
            title: { type: "string", minLength: 2, maxLength: 180 },
            description: { type: "string", maxLength: 5000 },
            isFree: { type: "boolean" },
            price: { type: "number", minimum: 0 },
            published: { type: "boolean" },
            mentorIds: { type: "array", items: { type: "string" } },
          },
        },
        PatchCourseBody: {
          type: "object",
          properties: {
            title: { type: "string", minLength: 2, maxLength: 180 },
            description: { type: "string", maxLength: 5000 },
            isFree: { type: "boolean" },
            price: { type: "number", minimum: 0 },
            published: { type: "boolean" },
            mentorIds: { type: "array", items: { type: "string" } },
          },
        },
        CreateModuleBody: {
          type: "object",
          required: ["order", "title"],
          properties: {
            order: { type: "integer", minimum: 1 },
            title: { type: "string", minLength: 2, maxLength: 180 },
            description: { type: "string", maxLength: 3000 },
            published: { type: "boolean" },
          },
        },
        PatchModuleBody: {
          type: "object",
          properties: {
            order: { type: "integer", minimum: 1 },
            title: { type: "string", minLength: 2, maxLength: 180 },
            description: { type: "string", maxLength: 3000 },
            published: { type: "boolean" },
          },
        },
        CreateLessonBody: {
          type: "object",
          required: ["order", "title", "videoAssetId", "durationSec"],
          properties: {
            order: { type: "integer", minimum: 1 },
            title: { type: "string", minLength: 2, maxLength: 180 },
            videoAssetId: { type: "string", minLength: 2, maxLength: 255 },
            durationSec: { type: "integer", minimum: 1 },
            isPreview: { type: "boolean" },
            published: { type: "boolean" },
          },
        },
        PatchLessonBody: {
          type: "object",
          properties: {
            order: { type: "integer", minimum: 1 },
            title: { type: "string", minLength: 2, maxLength: 180 },
            videoAssetId: { type: "string", minLength: 2, maxLength: 255 },
            durationSec: { type: "integer", minimum: 1 },
            isPreview: { type: "boolean" },
            published: { type: "boolean" },
          },
        },
        LessonProgressBody: {
          type: "object",
          required: ["watchedSec"],
          properties: {
            watchedSec: { type: "number", minimum: 0, example: 540 },
          },
        },
        EnrollBody: {
          type: "object",
          required: ["studentId"],
          properties: {
            studentId: { type: "string" },
            source: { type: "string", enum: ["FREE", "PURCHASE"] },
          },
        },
        RequestModuleApprovalBody: {
          type: "object",
          required: ["courseId"],
          properties: {
            courseId: { type: "string" },
          },
        },
        ApproveModuleBody: {
          type: "object",
          required: ["studentId", "decision"],
          properties: {
            studentId: { type: "string" },
            decision: { type: "string", enum: ["APPROVED", "REJECTED"] },
            note: { type: "string", maxLength: 1000 },
            reason: { type: "string", maxLength: 1000 },
          },
        },
        LessonCommentBody: {
          type: "object",
          required: ["body"],
          properties: {
            body: { type: "string", minLength: 1, maxLength: 5000 },
          },
        },
        LessonFeedbackBody: {
          type: "object",
          required: ["studentId", "body"],
          properties: {
            studentId: { type: "string" },
            body: { type: "string", minLength: 1, maxLength: 5000 },
          },
        },
      },
    },
    security: [{ BearerAuth: [] }],
    paths: {
      "/api/v1/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Login and issue access/refresh tokens",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginBody" },
              },
            },
          },
          responses: { "200": { description: "Logged in" }, "401": { description: "Unauthorized" } },
        },
      },
      "/api/v1/auth/refresh": {
        post: {
          tags: ["Auth"],
          summary: "Refresh access token",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RefreshBody" },
              },
            },
          },
          responses: { "200": { description: "Token refreshed" }, "401": { description: "Unauthorized" } },
        },
      },
      "/api/v1/auth/me": {
        get: {
          tags: ["Auth"],
          summary: "Get current authenticated user context",
          responses: { "200": { description: "User context" }, "401": { description: "Unauthorized" } },
        },
      },
      "/api/v1/superadmin/admins": {
        get: {
          tags: ["Superadmin"],
          summary: "List all provisioned admins",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "SUSPENDED", "INACTIVE"] } },
            { name: "academyId", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "Admins list" }, "403": { description: "Forbidden" } },
        },
        post: {
          tags: ["Superadmin"],
          summary: "Provision academy admin and academy",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateAdminBody" },
              },
            },
          },
          responses: { "200": { description: "Provisioned" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/superadmin/admins/{adminId}": {
        patch: {
          tags: ["Superadmin"],
          summary: "Update admin profile or status",
          parameters: [{ name: "adminId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PatchAdminBody" },
              },
            },
          },
          responses: { "200": { description: "Admin updated" }, "404": { description: "Not found" } },
        },
        delete: {
          tags: ["Superadmin"],
          summary: "Deactivate admin",
          parameters: [{ name: "adminId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Admin deactivated" }, "404": { description: "Not found" } },
        },
      },
      "/api/v1/superadmin/academies": {
        get: {
          tags: ["Superadmin"],
          summary: "List all academies",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "ARCHIVED"] } },
          ],
          responses: { "200": { description: "Academies list" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/superadmin/academies/{academyId}": {
        get: {
          tags: ["Superadmin"],
          summary: "Get academy details",
          parameters: [{ name: "academyId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Academy details" }, "404": { description: "Not found" } },
        },
        patch: {
          tags: ["Superadmin"],
          summary: "Update academy name or status",
          parameters: [{ name: "academyId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PatchAcademyBody" },
              },
            },
          },
          responses: { "200": { description: "Academy updated" }, "404": { description: "Not found" } },
        },
      },
      "/api/v1/academy/members": {
        get: {
          tags: ["AcademyMembers"],
          summary: "List members in current academy",
          parameters: [
            { name: "role", in: "query", schema: { type: "string", enum: ["ADMIN", "MENTOR", "STUDENT"] } },
            { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "SUSPENDED", "INACTIVE"] } },
            { name: "q", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "Members" }, "403": { description: "Forbidden" } },
        },
        post: {
          tags: ["AcademyMembers"],
          summary: "Create mentor/student in current academy",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateMemberBody" },
              },
            },
          },
          responses: { "200": { description: "Member created" }, "400": { description: "Bad request" } },
        },
      },
      "/api/v1/academy/members/{memberId}": {
        patch: {
          tags: ["AcademyMembers"],
          summary: "Update member status/profile/assignments",
          parameters: [{ name: "memberId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PatchMemberBody" },
              },
            },
          },
          responses: { "200": { description: "Updated" }, "404": { description: "Not found" } },
        },
        delete: {
          tags: ["AcademyMembers"],
          summary: "Deactivate member",
          parameters: [{ name: "memberId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Deactivated" }, "404": { description: "Not found" } },
        },
      },
      "/api/v1/courses": {
        get: {
          tags: ["Courses"],
          summary: "List courses by role/academy scope",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "published", in: "query", schema: { type: "string", enum: ["0", "1"] } },
            { name: "academyId", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "Courses" } },
        },
        post: {
          tags: ["Courses"],
          summary: "Create course",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateCourseBody" },
              },
            },
          },
          responses: { "200": { description: "Course created" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/courses/{courseId}": {
        get: {
          tags: ["Courses"],
          summary: "Get course tree with modules and lessons",
          parameters: [
            { name: "courseId", in: "path", required: true, schema: { type: "string" } },
            { name: "includeLessons", in: "query", schema: { type: "string", enum: ["0", "1"] } },
          ],
          responses: { "200": { description: "Course payload" } },
        },
        patch: {
          tags: ["Courses"],
          summary: "Update course",
          parameters: [{ name: "courseId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PatchCourseBody" },
              },
            },
          },
          responses: { "200": { description: "Course updated" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/courses/{courseId}/modules": {
        post: {
          tags: ["Courses"],
          summary: "Create module",
          parameters: [{ name: "courseId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateModuleBody" },
              },
            },
          },
          responses: { "200": { description: "Module created" } },
        },
      },
      "/api/v1/courses/{courseId}/modules/{moduleId}": {
        patch: {
          tags: ["Courses"],
          summary: "Update module",
          parameters: [
            { name: "courseId", in: "path", required: true, schema: { type: "string" } },
            { name: "moduleId", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PatchModuleBody" },
              },
            },
          },
          responses: { "200": { description: "Module updated" } },
        },
      },
      "/api/v1/courses/{courseId}/modules/{moduleId}/lessons": {
        post: {
          tags: ["Courses"],
          summary: "Create lesson",
          parameters: [
            { name: "courseId", in: "path", required: true, schema: { type: "string" } },
            { name: "moduleId", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateLessonBody" },
              },
            },
          },
          responses: { "200": { description: "Lesson created" } },
        },
      },
      "/api/v1/courses/{courseId}/modules/{moduleId}/lessons/{lessonId}": {
        patch: {
          tags: ["Courses"],
          summary: "Update lesson",
          parameters: [
            { name: "courseId", in: "path", required: true, schema: { type: "string" } },
            { name: "moduleId", in: "path", required: true, schema: { type: "string" } },
            { name: "lessonId", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PatchLessonBody" },
              },
            },
          },
          responses: { "200": { description: "Lesson updated" } },
        },
      },
      "/api/v1/courses/{courseId}/modules/{moduleId}/lessons/{lessonId}/progress": {
        post: {
          tags: ["Progression"],
          summary: "Record lesson watch progress (student)",
          parameters: [
            { name: "courseId", in: "path", required: true, schema: { type: "string" } },
            { name: "moduleId", in: "path", required: true, schema: { type: "string" } },
            { name: "lessonId", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LessonProgressBody" },
              },
            },
          },
          responses: { "200": { description: "Progress recorded" } },
        },
      },
      "/api/v1/courses/{courseId}/enrollments": {
        post: {
          tags: ["Courses"],
          summary: "Enroll student to course (admin)",
          parameters: [{ name: "courseId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EnrollBody" },
              },
            },
          },
          responses: { "200": { description: "Enrolled" } },
        },
      },
      "/api/v1/progression/modules/{moduleId}/request": {
        post: {
          tags: ["Progression"],
          summary: "Request module approval (student)",
          parameters: [{ name: "moduleId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RequestModuleApprovalBody" },
              },
            },
          },
          responses: { "200": { description: "Request submitted" } },
        },
      },
      "/api/v1/progression/modules/{moduleId}/approve": {
        post: {
          tags: ["Progression"],
          summary: "Approve/reject module progression",
          parameters: [{ name: "moduleId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApproveModuleBody" },
              },
            },
          },
          responses: { "200": { description: "Decision applied" } },
        },
      },
      "/api/v1/lessons/{lessonId}/comments": {
        get: {
          tags: ["Lessons"],
          summary: "List lesson comments",
          parameters: [
            { name: "lessonId", in: "path", required: true, schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          ],
          responses: { "200": { description: "Lesson comments" }, "403": { description: "Forbidden" } },
        },
        post: {
          tags: ["Lessons"],
          summary: "Create lesson comment (student)",
          parameters: [{ name: "lessonId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LessonCommentBody" },
              },
            },
          },
          responses: { "200": { description: "Comment created" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/lessons/{lessonId}/comments/{commentId}": {
        patch: {
          tags: ["Lessons"],
          summary: "Update lesson comment (student owner)",
          parameters: [
            { name: "lessonId", in: "path", required: true, schema: { type: "string" } },
            { name: "commentId", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LessonCommentBody" },
              },
            },
          },
          responses: { "200": { description: "Comment updated" }, "404": { description: "Not found" } },
        },
        delete: {
          tags: ["Lessons"],
          summary: "Delete lesson comment (student owner)",
          parameters: [
            { name: "lessonId", in: "path", required: true, schema: { type: "string" } },
            { name: "commentId", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Comment deleted" }, "404": { description: "Not found" } },
        },
      },
      "/api/v1/lessons/{lessonId}/feedback": {
        get: {
          tags: ["Lessons"],
          summary: "List lesson feedback",
          parameters: [
            { name: "lessonId", in: "path", required: true, schema: { type: "string" } },
            { name: "studentId", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          ],
          responses: { "200": { description: "Lesson feedback list" }, "403": { description: "Forbidden" } },
        },
        post: {
          tags: ["Lessons"],
          summary: "Create or update lesson feedback (mentor)",
          parameters: [{ name: "lessonId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LessonFeedbackBody" },
              },
            },
          },
          responses: { "200": { description: "Feedback saved" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/students/{studentId}/progress": {
        get: {
          tags: ["Students"],
          summary: "Get student progress by course",
          parameters: [
            { name: "studentId", in: "path", required: true, schema: { type: "string" } },
            { name: "courseId", in: "query", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Progress details" } },
        },
      },
      "/api/v1/analytics/courses/{courseId}/overview": {
        get: {
          tags: ["Analytics"],
          summary: "Course analytics overview",
          parameters: [{ name: "courseId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Analytics payload" }, "403": { description: "Forbidden" } },
        },
      },
    },
  };
}
