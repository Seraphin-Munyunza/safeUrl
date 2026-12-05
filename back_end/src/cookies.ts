import type { CookieOptions, Response } from "express";
import { REFRESH_TOKEN_LIFETIME_SECONDS } from "./config";

// The settings of the cookie that holds the refresh token:
// httpOnly: JavaScript in the browser can never read this cookie.
// secure:   the cookie is only sent over https (we turn it on with COOKIE_SECURE=true on Render).
// sameSite: "strict" means the browser never sends it from another website.
// path:     the browser only sends it to the /api/auth routes, not to every request.
const baseOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === "true",
  sameSite: "strict",
  path: "/api/auth",
};

export function setRefreshCookie(res: Response, token: string) {
  res.cookie("refreshToken", token, {
    ...baseOptions,
    maxAge: REFRESH_TOKEN_LIFETIME_SECONDS * 1000, // in milliseconds
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie("refreshToken", baseOptions);
}