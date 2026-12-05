import { rateLimit } from "express-rate-limit";
import type { Request } from "express";

// The real address of the visitor.
// Netlify puts it in the x-nf-client-connection-ip header when it forwards a request to Render.
// If that header is missing (for example on your own computer) we use the address Express sees.
export function getClientIp(req: Request): string {
  const header = req.headers["x-nf-client-connection-ip"];

  if (typeof header === "string" && header !== "") {
    return header;
  }

  return req.ip || "unknown";
}

const tooManyMessage = {
  success: false,
  message: "Too many attempts. Please wait a few minutes and try again.",
};

// Makes a limiter: each address can make "limit" requests in "minutes" minutes
function makeLimiter(minutes: number, limit: number) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit: limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: tooManyMessage,
    keyGenerator: (req) => getClientIp(req),
  });
}

export const loginLimiter = makeLimiter(15, 20);
export const signupLimiter = makeLimiter(60, 5);
export const refreshLimiter = makeLimiter(15, 60);

// Password changes are limited for each logged in user, not for each address
export const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyMessage,
  keyGenerator: (_req, res) => String(res.locals.userId),
});

// ---------- Slow down wrong passwords for each account ----------
// After 5 wrong passwords for the same email, that email is locked for 15 minutes.
// We count every email, also the ones that do not exist, so nobody can learn which emails exist.
// The counts are kept in memory, so they reset when the server restarts.

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

type FailInfo = {
  count: number;
  firstFailAt: number;
  lockedUntil: number;
};

const failedLogins = new Map<string, FailInfo>();

// Gives back the minutes left if the account is locked, or 0 if it is not
export function minutesLocked(email: string): number {
  const info = failedLogins.get(email);

  if (!info || info.lockedUntil <= Date.now()) {
    return 0;
  }

  return Math.ceil((info.lockedUntil - Date.now()) / 60000);
}

export function recordFailedLogin(email: string) {
  const now = Date.now();
  const windowMs = LOCK_MINUTES * 60 * 1000;

  let info = failedLogins.get(email);

  // Start counting again if the old failures are older than 15 minutes
  if (!info || now - info.firstFailAt > windowMs) {
    info = { count: 0, firstFailAt: now, lockedUntil: 0 };
  }

  info.count += 1;

  if (info.count >= MAX_FAILED_LOGINS) {
    info.lockedUntil = now + windowMs;
  }

  failedLogins.set(email, info);

  // Clean up old entries, so the list cannot grow forever
  if (failedLogins.size > 5000) {
    for (const [key, value] of failedLogins) {
      if (now - value.firstFailAt > windowMs && value.lockedUntil <= now) {
        failedLogins.delete(key);
      }
    }
  }
}

export function clearFailedLogins(email: string) {
  failedLogins.delete(email);
}