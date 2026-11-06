import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { signToken } from "@/lib/auth/jwt";
import { TOKEN_COOKIE_NAME } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit/auditLogger";

function isPlaceholderClientId(clientId: string): boolean {
  if (!clientId || !clientId.trim()) return true;
  const cleaned = clientId.trim().toLowerCase();
  return (
    cleaned === "00000000-0000-0000-0000-000000000000" ||
    cleaned.startsWith("mock") ||
    cleaned.startsWith("dev") ||
    cleaned.startsWith("your-") ||
    cleaned.startsWith("placeholder")
  );
}

export async function initiateMicrosoftAuth(request: Request) {
  const loginUrl = new URL("/login", request.url);

  try {
    const tenantId = process.env.MICROSOFT_TENANT_ID || "common";
    const clientId = process.env.MICROSOFT_CLIENT_ID || "";

    // Determine dynamic callback URI or use configured URI
    const reqUrl = new URL(request.url);
    const defaultRedirect = `${reqUrl.protocol}//${reqUrl.host}/api/auth/callback/microsoft`;
    const redirectUri = process.env.MICROSOFT_REDIRECT_URI || defaultRedirect;

    if (isPlaceholderClientId(clientId)) {
      console.warn(
        "Microsoft SSO configuration missing or invalid: MICROSOFT_CLIENT_ID must be set to a valid Microsoft Entra Application ID."
      );
      loginUrl.searchParams.set("error", "microsoft_config_missing");
      return NextResponse.redirect(loginUrl);
    }

    const state = randomBytes(16).toString("hex");

    // Genuine Microsoft Entra ID OAuth 2.0 Authorization Endpoint
    const authorizeUrl = new URL(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize`);
    authorizeUrl.searchParams.set("client_id", clientId.trim());
    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("redirect_uri", redirectUri);
    authorizeUrl.searchParams.set("response_mode", "query");
    authorizeUrl.searchParams.set("scope", "openid profile email User.Read");
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("prompt", "select_account");

    const response = NextResponse.redirect(authorizeUrl.toString());

    // Store state in secure HTTP-only cookie for CSRF validation
    response.cookies.set("ms_auth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600, // 10 minutes
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("Microsoft auth initiation error:", error);
    loginUrl.searchParams.set("error", "microsoft_initiation_failed");
    return NextResponse.redirect(loginUrl);
  }
}

export async function handleMicrosoftCallback(request: Request) {
  const loginUrl = new URL("/login", request.url);

  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const errorParam = searchParams.get("error");
    const errorDescription = searchParams.get("error_description");

    if (errorParam) {
      console.error("Microsoft auth error response from provider:", errorParam, errorDescription);
      loginUrl.searchParams.set("error", "microsoft_denied");
      return NextResponse.redirect(loginUrl);
    }

    if (!code || !state) {
      loginUrl.searchParams.set("error", "invalid_callback_params");
      return NextResponse.redirect(loginUrl);
    }

    // CSRF State Validation
    const cookiesHeader = request.headers.get("cookie") || "";
    const savedState = cookiesHeader
      .split(";")
      .find((c) => c.trim().startsWith("ms_auth_state="))
      ?.split("=")[1];

    if (savedState && savedState !== state) {
      console.error("Microsoft auth CSRF state mismatch:", { savedState, state });
      loginUrl.searchParams.set("error", "state_mismatch");
      return NextResponse.redirect(loginUrl);
    }

    const tenantId = process.env.MICROSOFT_TENANT_ID || "common";
    const clientId = process.env.MICROSOFT_CLIENT_ID || "";
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET || "";

    const reqUrl = new URL(request.url);
    const defaultRedirect = `${reqUrl.protocol}//${reqUrl.host}/api/auth/callback/microsoft`;
    const redirectUri = process.env.MICROSOFT_REDIRECT_URI || defaultRedirect;

    if (isPlaceholderClientId(clientId) || !clientSecret || clientSecret.startsWith("your-")) {
      console.warn("Microsoft SSO server credentials missing in callback processing.");
      loginUrl.searchParams.set("error", "microsoft_config_missing");
      return NextResponse.redirect(loginUrl);
    }

    // 1. Server-side token exchange with Microsoft Entra ID Token Endpoint
    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const tokenBody = new URLSearchParams({
      client_id: clientId.trim(),
      client_secret: clientSecret.trim(),
      code: code,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    });

    const tokenRes = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenBody.toString(),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("Microsoft OAuth token exchange failed:", tokenData);
      loginUrl.searchParams.set("error", "token_exchange_failed");
      return NextResponse.redirect(loginUrl);
    }

    // 2. Fetch authenticated user identity via Microsoft Graph API
    const graphRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const graphData = await graphRes.json();
    if (!graphRes.ok) {
      console.error("Microsoft Graph profile fetch failed:", graphData);
      loginUrl.searchParams.set("error", "profile_fetch_failed");
      return NextResponse.redirect(loginUrl);
    }

    const email = (graphData.mail || graphData.userPrincipalName || "").toLowerCase().trim();
    const name = graphData.displayName || graphData.givenName || "Microsoft User";

    if (!email) {
      console.error("Authenticated Microsoft identity does not contain an email/UPN address.");
      loginUrl.searchParams.set("error", "email_missing");
      return NextResponse.redirect(loginUrl);
    }

    // 3. Search database for existing authorized application user
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      if (!existingUser.isActive) {
        loginUrl.searchParams.set("error", "account_deactivated");
        return NextResponse.redirect(loginUrl);
      }

      // Existing active user: sign application session token preserving application role
      const token = await signToken({
        userId: existingUser.id,
        employeeId: existingUser.employeeId,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role,
        department: existingUser.department,
      });

      await logAudit({
        userId: existingUser.id,
        userName: existingUser.name,
        userRole: existingUser.role,
        action: "LOGIN_MICROSOFT",
        entity: "User",
        entityId: existingUser.id,
      });

      const dashboardUrl = new URL("/dashboard", request.url);
      const response = NextResponse.redirect(dashboardUrl);

      response.cookies.set(TOKEN_COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 86400,
        path: "/",
      });

      response.cookies.delete("ms_auth_state");
      return response;
    }

    // 4. Microsoft account authenticated, but user is NOT authorized in NML ELECTRIC IMS
    // Log pending registration request for administrator review
    const existingPending = await prisma.pendingRegistration.findUnique({
      where: { email },
    });

    if (!existingPending) {
      const generatedEmpId = `MS-${email.split("@")[0].toUpperCase().substring(0, 10)}`;
      await prisma.pendingRegistration.create({
        data: {
          employeeId: generatedEmpId,
          name: name,
          email: email,
          passwordHash: "MICROSOFT_AUTHENTICATED_ACCOUNT",
          department: "Microsoft SSO Access Request",
          status: "PENDING",
        },
      });
    }

    loginUrl.searchParams.set("error", "microsoft_unauthorized");
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete("ms_auth_state");
    return response;
  } catch (error: any) {
    console.error("Microsoft auth callback exception:", error);
    loginUrl.searchParams.set("error", "microsoft_auth_exception");
    return NextResponse.redirect(loginUrl);
  }
}
