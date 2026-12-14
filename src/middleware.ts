import { jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";

import { PREVIEW_COOKIE } from "@/lib/market-jobs/pure";

// TODO(next16): Migrate this file to `proxy.ts` once routing behavior is validated in staging.
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  /**
   * THE JOBS SECTION IS NOT GATED ANY MORE, 6 August 2026.
   *
   * The key was the reason arbeidmatch.no/jobs answered 404 on his phone while it
   * opened on his desktop: the desktop carried the cookie from the day he tapped the
   * link in Slack, the phone never had one, and a gate that admits one device and
   * refuses the next is a gate nobody can reason about. He asked three times to reach
   * this page from a plain link.
   *
   * Nothing is exposed by removing it. The page carries `noindex`, so it cannot arrive
   * in a search result, and what is behind it is a list of our own open jobs that is
   * already readable on the ATS board without any key at all.
   *
   * To close it again, gate it here deliberately rather than reviving a key nobody can
   * remember which devices hold.
   */
  /** Article routes stay public for SEO; access control is enforced client-side via PaywallOverlay. */
  // ORDER 253: a registration link from a general advert carries ?ga=<advert>&ch=<site|facebook>;
  // the advert is kept for 30 days on .arbeidmatch.no, so RecOS counts the registration on it.
  if (pathname === "/jobs") {
    return jobsForVisitor(request);
  }
  if (pathname.startsWith("/register/") || pathname === "/candidate-register") {
    return withAdvertSource(request);
  }
  const isBrowse = pathname.startsWith("/premium/browse");
  if (!isBrowse) {
    return NextResponse.next();
  }

  const jwtSecret = process.env.PREMIUM_JWT_SECRET?.trim();
  if (!jwtSecret) {
    return NextResponse.redirect(new URL("/premium?locked=true", request.url));
  }

  const token = request.cookies.get("premium_token")?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/premium?locked=true", request.url));
  }

  try {
    const key = new TextEncoder().encode(jwtSecret);
    await jwtVerify(token, key);
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/premium?locked=true", request.url));
  }
}

/**
 * ORDER 1067 (DO 8): the job list from the edge for everybody but staff.
 *
 * The platform keys its cache on the address and refuses Vary: Cookie, so the
 * staff preview cookie cannot be part of the key. The two are parted here,
 * before the cache: a plain page load of /jobs without the cookie is rewritten
 * to /jobs/edge/list, an incremental page the edge keeps five minutes and
 * refreshes in the background. Everything else goes on to /jobs, rendered per
 * request and never kept: the cookie, the router's own RSC requests, and any
 * query the list reads (a filter or a language), so the cache holds one copy.
 * Tracking parameters a link from an advert carries do not change the list.
 */
const TRACKING_PARAM = /^(utm_[a-z]+|fbclid|gclid|msclkid)$/;

function jobsForVisitor(request: NextRequest): NextResponse {
  const routerRequest = request.headers.has("rsc") || request.nextUrl.searchParams.has("_rsc");
  const reads = [...request.nextUrl.searchParams.keys()].some((k) => !TRACKING_PARAM.test(k));
  if (request.cookies.has(PREVIEW_COOKIE) || routerRequest || reads) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/jobs/edge/list";
  url.search = "";
  return NextResponse.rewrite(url);
}

const ADVERT_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

/** The advert and channel of a registration link, as a cookie RecOS reads at the first sign-in; nothing about the person. */
function withAdvertSource(request: NextRequest): NextResponse {
  const res = NextResponse.next();
  const ga = (request.nextUrl.searchParams.get("ga") ?? "").trim().toLowerCase();
  if (!ADVERT_ID.test(ga)) return res;
  const channel = request.nextUrl.searchParams.get("ch") === "facebook" ? "facebook" : "site";
  const host = request.nextUrl.hostname;
  res.cookies.set("am_ga", `${ga}.${channel}`, {
    path: "/",
    maxAge: 30 * 86_400,
    sameSite: "lax",
    secure: true,
    httpOnly: true,
    ...(host === "arbeidmatch.no" || host.endsWith(".arbeidmatch.no") ? { domain: ".arbeidmatch.no" } : {}),
  });
  return res;
}

export const config = {
  matcher: ["/premium/browse", "/premium/article/:path*", "/jobs", "/jobs/:path*", "/register/:path*", "/candidate-register"],
};
