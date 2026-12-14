import { NextRequest, NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { getPublishSettings } from "@/features/publishing/lib/settings";
import { exchangeXCode } from "@/features/publishing/lib/x-client";
import { isAuthenticated } from "@/lib/nav/auth";

export async function GET(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const code = request.nextUrl.searchParams.get("code") ?? "";
  const state = request.nextUrl.searchParams.get("state") ?? "";
  const savedState = request.cookies.get("x_oauth_state")?.value ?? "";
  const verifier = request.cookies.get("x_oauth_verifier")?.value ?? "";
  const response = NextResponse.redirect(new URL("/admin", request.url));
  response.cookies.delete("x_oauth_state");
  response.cookies.delete("x_oauth_verifier");

  if (!code || !state || state !== savedState || !verifier) {
    return NextResponse.redirect(new URL("/admin?x_auth_error=invalid_state", request.url));
  }

  try {
    const siteUrl = siteConfig.url;
    await exchangeXCode({ code, verifier, settings: await getPublishSettings(), siteUrl });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "oauth_failed";
    return NextResponse.redirect(
      new URL(`/admin?x_auth_error=${encodeURIComponent(message.slice(0, 120))}`, request.url)
    );
  }
}
