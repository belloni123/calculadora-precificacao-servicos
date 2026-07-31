import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const isProduction = process.env.NODE_ENV === "production";

function rateLimitFor(pathname: string, method: string) {
  if (method === "OPTIONS") return null;
  if (pathname === "/api/auth/login" && method === "POST") return { limit: 12, windowMs: 10 * 60 * 1000, name: "login" };
  if (pathname === "/api/auth/forgot-password" && method === "POST") return { limit: 5, windowMs: 60 * 60 * 1000, name: "forgot" };
  if (pathname === "/api/auth/reset-password" && method === "POST") return { limit: 8, windowMs: 60 * 60 * 1000, name: "reset" };
  if (pathname.startsWith("/api/webhooks/")) return { limit: 240, windowMs: 60 * 1000, name: "webhook" };
  if (pathname.startsWith("/api/public/")) return { limit: 120, windowMs: 60 * 1000, name: "public-api" };
  if (pathname.startsWith("/api/admin/")) return { limit: 180, windowMs: 60 * 1000, name: "admin-api" };
  if (pathname.startsWith("/api/user/")) return { limit: 120, windowMs: 60 * 1000, name: "user-api" };
  if (pathname.startsWith("/api/stock")) return { limit: 180, windowMs: 60 * 1000, name: "stock-api" };
  return null;
}

function isStateChanging(method: string) {
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
}

function isCsrfExempt(pathname: string) {
  return pathname.startsWith("/api/webhooks/") || pathname.startsWith("/api/public/");
}

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "");
  const expected = `${proto}://${host}`;

  if (origin) return origin === expected;
  if (referer) return referer.startsWith(`${expected}/`);
  return false;
}

function hasJsonBody(request: NextRequest) {
  const length = request.headers.get("content-length");
  return Boolean(length && Number(length) > 0);
}

function setSecurityHeaders(response: NextResponse) {
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-src https://www.youtube-nocookie.com",
    `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    isProduction ? "upgrade-insecure-requests" : ""
  ]
    .filter(Boolean)
    .join("; ");

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  if (isProduction) response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
}

function blocked(status: number, body: Record<string, string>, extraHeaders?: Record<string, string>) {
  const response = NextResponse.json(body, { status });
  for (const [key, value] of Object.entries(extraHeaders || {})) response.headers.set(key, value);
  setSecurityHeaders(response);
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const method = request.method;

  const rule = rateLimitFor(pathname, method);
  if (rule) {
    const ip = getClientIp(request.headers);
    const result = checkRateLimit(`${rule.name}:${ip}`, rule.limit, rule.windowMs);
    if (!result.allowed) {
      return blocked(
        429,
        { error: "Muitas tentativas. Tente novamente em alguns instantes." },
        { "Retry-After": String(result.retryAfter) }
      );
    }
  }

  if (pathname.startsWith("/api/") && isStateChanging(method) && hasJsonBody(request)) {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return blocked(415, { error: "Content-Type precisa ser application/json." });
    }
  }

  if (pathname.startsWith("/api/") && isStateChanging(method) && !isCsrfExempt(pathname)) {
    const hasAuthCookie = Boolean(request.cookies.get("b16_session"));
    const isAuthEndpoint = pathname.startsWith("/api/auth/");
    if ((hasAuthCookie || isAuthEndpoint) && !isSameOrigin(request)) {
      return blocked(403, { error: "Origem da requisição não permitida." });
    }
  }

  const response = NextResponse.next();
  setSecurityHeaders(response);

  if (pathname.startsWith("/api/") || pathname === "/admin" || pathname === "/dashboard") {
    response.headers.set("Cache-Control", "no-store");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|logo.svg).*)"]
};
