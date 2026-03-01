import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, details?: unknown) {
  return new ApiError(400, "BAD_REQUEST", message, details);
}

export function unauthorized(message = "Unauthorized") {
  return new ApiError(401, "UNAUTHORIZED", message);
}

export function forbidden(message = "Forbidden") {
  return new ApiError(403, "FORBIDDEN", message);
}

export function notFound(message = "Not found") {
  return new ApiError(404, "NOT_FOUND", message);
}

export function conflict(message = "Conflict") {
  return new ApiError(409, "CONFLICT", message);
}

export function unprocessable(message = "Unprocessable entity", details?: unknown) {
  return new ApiError(422, "UNPROCESSABLE_ENTITY", message, details);
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, data }, init);
}

export function fail(error: ApiError) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    },
    { status: error.statusCode }
  );
}

type RouteHandler = (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response | NextResponse | unknown>;

export function withErrorHandling(handler: RouteHandler) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      const result = await handler(req, ctx);
      if (result instanceof Response) {
        return result;
      }
      return ok(result);
    } catch (error) {
      if (error instanceof ApiError) {
        return fail(error);
      }

      if (error instanceof ZodError) {
        return fail(new ApiError(400, "VALIDATION_ERROR", "Invalid request payload", error.issues));
      }

      const fallback = new ApiError(500, "INTERNAL_SERVER_ERROR", "Unexpected server error");
      return fail(fallback);
    }
  };
}
