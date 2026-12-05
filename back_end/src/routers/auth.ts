import { Router } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../db";
import { JWT_REFRESH_SECRET } from "../config";
import {
  createAccessToken,
  createRefreshToken,
  deleteRefreshToken,
} from "../tokens";
import { setRefreshCookie, clearRefreshCookie } from "../cookies";
import { checkPassword } from "../passwordRules";
import {
  loginLimiter,
  signupLimiter,
  refreshLimiter,
  minutesLocked,
  recordFailedLogin,
  clearFailedLogins,
} from "../rateLimits";

const router = Router();

// The hash of a password nobody knows. We use it when the email does not exist,
// so the answer takes the same time as for a real account.
const dummyHash = await Bun.password.hash("never-used-" + crypto.randomUUID());

// ---------- SIGN UP ----------
router.post("/signup", signupLimiter, async (req, res) => {
  try {
    const { firstName, secondName, email, password } = req.body ?? {};

    // All four values must exist and be text
    if (
      typeof firstName !== "string" ||
      typeof secondName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      firstName.trim() === "" ||
      secondName.trim() === "" ||
      email.trim() === "" ||
      password === ""
    ) {
      res.status(400).json({ success: false, message: "Please fill in all the fields." });
      return;
    }

    // Make the email small letters so "A@x.com" and "a@x.com" are the same
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail.includes("@")) {
      res.status(400).json({ success: false, message: "Please enter a valid email address." });
      return;
    }

    const passwordProblem = await checkPassword(password, cleanEmail);

    if (passwordProblem) {
      res.status(400).json({ success: false, message: passwordProblem });
      return;
    }

    // Check if this email is already used
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      res.status(409).json({ success: false, message: "Email already in use." });
      return;
    }

    // Never save the real password, save the hashed one
    const hashedPassword = await Bun.password.hash(password);

    await prisma.user.create({
      data: {
        firstName: firstName.trim(),
        secondName: secondName.trim(),
        email: cleanEmail,
        password: hashedPassword,
      },
    });

    res.status(201).json({ success: true, message: "Account created successfully." });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

// ---------- LOG IN ----------
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      email.trim() === "" ||
      password === ""
    ) {
      res.status(400).json({ success: false, message: "Please enter your email and password." });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    // Stop early if this email had too many wrong passwords
    const lockedMinutes = minutesLocked(cleanEmail);

    if (lockedMinutes > 0) {
      res.status(429).json({
        success: false,
        message:
          "Too many wrong attempts for this account. Please try again in " +
          lockedMinutes +
          " minute(s).",
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    // Always check a password, even when the user does not exist, so both cases take the same time
    const passwordIsCorrect = await Bun.password.verify(
      password,
      user ? user.password : dummyHash,
    );

    // Same message for a wrong email and a wrong password, so nobody can guess which emails exist
    if (!user || !passwordIsCorrect) {
      recordFailedLogin(cleanEmail);
      res.status(401).json({ success: false, message: "Wrong email or password." });
      return;
    }

    clearFailedLogins(cleanEmail);

    // The access token goes in the answer. The refresh token goes in a protected cookie.
    const accessToken = createAccessToken(user.id);
    const refreshToken = await createRefreshToken(user.id);

    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      message: "Logged in successfully.",
      accessToken: accessToken,
      user: {
        id: user.id,
        firstName: user.firstName,
        secondName: user.secondName,
        email: user.email,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

// ---------- REFRESH ----------
// The browser sends the refresh token cookie by itself. JavaScript never touches it.
router.post("/refresh", refreshLimiter, async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (typeof refreshToken !== "string" || refreshToken === "") {
      res.status(401).json({ success: false, message: "You are not logged in." });
      return;
    }

    // Step 1: check the signature and the expiry date of the token
    let userId = 0;

    try {
      const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { userId: number };
      userId = decoded.userId;
    } catch {
      clearRefreshCookie(res);
      res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
      return;
    }

    // Step 2: the token must be in the database. We delete it, because it can only be used once.
    const tokenWasFound = await deleteRefreshToken(refreshToken);

    if (!tokenWasFound) {
      clearRefreshCookie(res);
      res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
      return;
    }

    // Step 3: give the user a new access token and put a new refresh token in the cookie
    const newAccessToken = createAccessToken(userId);
    const newRefreshToken = await createRefreshToken(userId);

    setRefreshCookie(res, newRefreshToken);

    res.json({
      success: true,
      message: "Token refreshed.",
      accessToken: newAccessToken,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

// ---------- LOG OUT ----------
router.post("/logout", async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    // Delete the refresh token so it can never be used again
    if (typeof refreshToken === "string" && refreshToken !== "") {
      await deleteRefreshToken(refreshToken);
    }

    clearRefreshCookie(res);
    res.json({ success: true, message: "Logged out." });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

export default router;