import { NextRequest, NextResponse } from "next/server";
import { buildOpenApiDocument } from "@/lib/openapi";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const document = buildOpenApiDocument(origin);

  return NextResponse.json(document, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
