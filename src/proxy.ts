import { NextResponse, type NextRequest } from "next/server";
import { gateRequest } from "@/lib/auth/proxy";

// Exact routes only. Each operation independently verifies the tester key.
const toolPaths = new Set([
  "/api/mcp", "/api/v1/check-stairs", "/api/v1/check-glazing",
  "/api/v1/explain-check", "/api/v1/openapi.json",
]);

export function proxy(request: NextRequest) {
  if (toolPaths.has(request.nextUrl.pathname)) return NextResponse.next();
  return gateRequest(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
