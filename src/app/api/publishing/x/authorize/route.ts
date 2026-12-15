import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getPublishSettings } from "@/features/publishing/lib/settings";
import { buildXAuthorizeUrl, requestOrigin } from "@/features/publishing/lib/x-client";
import { isAuthenticated } from "@/lib/nav/auth";

export async function GET(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const siteUrl = requestOrigin(request);
  const settings = await getPublishSettings();
  if (!siteUrl || !settings.x_client_id || !settings.x_client_secret) {
    return NextResponse.json({ error: "X client ID, client secret and SITE_URL are required" }, { status: 400 });
  }

  const state = randomBytes(16).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(
    buildXAuthorizeUrl({ settings, siteUrl, state, verifier })
  );
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/api/publishing/x",
    maxAge: 600,
  };
  response.cookies.set("x_oauth_state", state, cookieOptions);
  response.cookies.set("x_oauth_verifier", verifier, cookieOptions);
  return response;
}
