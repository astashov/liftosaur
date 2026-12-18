import * as Cookie from "cookie";
import JWT from "jsonwebtoken";

export const SessionCookie_RENEW_AFTER_SECONDS = 30 * 24 * 60 * 60;

export function SessionCookie_build(userId: string, secret: string, now: number): { session: string; cookie: string } {
  const session = JWT.sign({ userId, iat: Math.floor(now / 1000) }, secret);
  const cookie = Cookie.serialize("session", session, {
    httpOnly: true,
    domain: ".liftosaur.com",
    path: "/",
    // iOS and Chrome cap this at 400 days, so a session outlives that only through SessionCookie_renew.
    expires: new Date(new Date(now).getFullYear() + 10, 0, 1),
  });
  return { session, cookie };
}

export function SessionCookie_renew(cookieHeader: string | undefined, secret: string, now: number): string | undefined {
  const token = Cookie.parse(cookieHeader || "").session;
  const payload = token ? verify(token, secret) : undefined;
  if (payload?.userId == null) {
    return undefined;
  }
  const ageSeconds = now / 1000 - (payload.iat ?? 0);
  return ageSeconds > SessionCookie_RENEW_AFTER_SECONDS
    ? SessionCookie_build(payload.userId, secret, now).cookie
    : undefined;
}

function verify(token: string, secret: string): { userId?: string; iat?: number } | undefined {
  try {
    const payload = JWT.verify(token, secret);
    return typeof payload === "string" ? undefined : payload;
  } catch {
    return undefined;
  }
}
