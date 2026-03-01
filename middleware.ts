import { NextRequest, NextResponse } from "next/server";

const PUBLIC_API_PATHS = new Set<string>([
  "/api/v1/auth/login",
  "/api/v1/auth/refresh",
]);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith("/api/v1")) {
    return NextResponse.next();
  }

  if (PUBLIC_API_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const hasBearer = (req.headers.get("authorization") ?? "").startsWith("Bearer ");
  if (!hasBearer) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Missing bearer token",
        },
      },
      { status: 401 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
