import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const TOKEN_COOKIE_NAME = "nml_session_token";

function getSecretKey(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (!secret || !secret.trim()) {
    return null;
  }
  return new TextEncoder().encode(secret.trim());
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Static assets, public files, and Next.js internal paths are bypassed
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon.png" ||
    pathname === "/cbcmp-logo.png" ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".ico")
  ) {
    return NextResponse.next();
  }

  const isProtectedApi =
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/items") ||
    pathname.startsWith("/api/stock") ||
    pathname.startsWith("/api/stock-transactions") ||
    pathname.startsWith("/api/users") ||
    pathname.startsWith("/api/transactions") ||
    pathname.startsWith("/api/dashboard") ||
    pathname.startsWith("/api/notifications") ||
    pathname.startsWith("/api/master");

  const isProtectedPage =
    pathname === "/dashboard" ||
    pathname.startsWith("/inventory") ||
    pathname.startsWith("/stock-in") ||
    pathname.startsWith("/stock-out") ||
    pathname.startsWith("/transactions") ||
    pathname.startsWith("/qr-scanner") ||
    pathname.startsWith("/generate-label") ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/audit-logs") ||
    pathname.startsWith("/users") ||
    pathname.startsWith("/admin");

  const secretKey = getSecretKey();
  if (!secretKey && (isProtectedApi || isProtectedPage)) {
    console.error("SECURITY ERROR: JWT_SECRET environment variable is missing or unconfigured.");
    if (isProtectedApi) {
      return NextResponse.json(
        { success: false, error: "Server Configuration Error: Auth Secret missing." },
        { status: 500 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("error", "server_config_error");
    return NextResponse.redirect(loginUrl);
  }

  const token = request.cookies.get(TOKEN_COOKIE_NAME)?.value;

  let payload: any = null;
  if (token && secretKey) {
    try {
      const verified = await jwtVerify(token, secretKey);
      payload = verified.payload;
    } catch (e) {
      payload = null;
    }
  }

  // Unauthenticated requests handling
  if (!payload) {
    if (isProtectedApi) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access: Authentication required." },
        { status: 401 }
      );
    }
    if (isProtectedPage) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Admin-only routes handling
  const isAdminRoute = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  if (isAdminRoute && payload?.role !== "ADMIN") {
    if (isProtectedApi) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Admin access required." },
        { status: 403 }
      );
    }
    const dashboardUrl = new URL("/dashboard", request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
