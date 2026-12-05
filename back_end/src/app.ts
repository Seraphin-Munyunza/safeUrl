import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import authRouter from "./routers/auth";
import urlRouter from "./routers/url.router";
import userRouter from "./routers/user.router";
import historyRouter from "./routers/history.router";
import analyzeRouter from "./routers/analyze.router";
import { verifyToken } from "./middleware/auth";

const app = express();

// Render puts one proxy in front of our server. This lets Express see the real visitor address.
app.set("trust proxy", 1);

// Adds safe default headers to every answer
app.use(helmet());

// The address of the React front end.
// On your computer it is Vite's address. After deployment, set FRONTEND_URL on Render
// to your Netlify address (without a "/" at the end).
// credentials: true lets the browser send and receive the refresh token cookie.
const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

app.use(cors({ origin: frontendUrl, credentials: true }));

app.use(express.json({ limit: "10kb" }));

// Lets us read cookies with req.cookies
app.use(cookieParser());

// Health check
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Safe URL Checker API is running",
  });
});

// Sign up, log in, refresh and log out routes (anyone can use these)
app.use("/api/auth", authRouter);

// URL routes (only logged in users can use these, verifyToken checks the token first)
app.use("/api/urls", verifyToken, urlRouter);

// Profile routes (only logged in users can use these)
app.use("/api/users", verifyToken, userRouter);

// History routes (only logged in users can use these)
app.use("/api/history", verifyToken, historyRouter);

// Message analysis routes (only logged in users can use these)
app.use("/api/analyze", verifyToken, analyzeRouter);

// Not found
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use(
  (
    error: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(error.message);

    const isTimeout =
      error.name === "TimeoutError" ||
      error.name === "AbortError";

    res.status(isTimeout ? 504 : 502).json({
      success: false,
      message: isTimeout
        ? "Google Safe Browsing request timed out"
        : "Unable to check URL at the moment",
    });
  },
);

export default app;