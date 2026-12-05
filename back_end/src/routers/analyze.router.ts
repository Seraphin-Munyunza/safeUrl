import { Router } from "express";
import multer from "multer";
import { prisma } from "../db";
import { analyzeMessage, AiError } from "../ai";
import { checkLink } from "../safeBrowsing";
import { toAnalysis } from "../analysisFormat";

const router = Router();

// The languages the user can pick. Keep this list the same as in the front end (languages.ts).
const LANGUAGES = ["English", "Swahili", "French", "Luganda"];

const MAX_TEXT_LENGTH = 5000;
const MAX_LINKS = 10;
const MAX_SCANS_PER_HOUR = 10;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// Uploaded images stay in memory. They are never saved on the disk or in the database.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
});

// A simple limit: each user can scan 10 times per hour. The counts are kept in memory.
const scanTimes = new Map<number, number[]>();

function userIsOverLimit(userId: number): boolean {
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (scanTimes.get(userId) || []).filter((time) => time > oneHourAgo);

  if (recent.length >= MAX_SCANS_PER_HOUR) {
    scanTimes.set(userId, recent);
    return true;
  }

  recent.push(Date.now());
  scanTimes.set(userId, recent);
  return false;
}

// Finds the links in a message (links that start with http://, https:// or www.)
function findLinks(text: string): string[] {
  const matches = text.match(/(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi) || [];

  const cleaned = matches.map((link) => {
    const withoutEnd = link.replace(/[.,;:!?]+$/, "");
    return withoutEnd.toLowerCase().startsWith("www.") ? "http://" + withoutEnd : withoutEnd;
  });

  return [...new Set(cleaned)].slice(0, MAX_LINKS);
}

// ---------- ANALYZE A MESSAGE ----------
router.post("/", (req, res) => {
  // First read the uploaded image (if any), then do the analysis
  upload.single("image")(req, res, async (uploadError) => {
    if (uploadError) {
      const tooBig = uploadError instanceof multer.MulterError && uploadError.code === "LIMIT_FILE_SIZE";
      res.status(400).json({
        success: false,
        message: tooBig ? "The image is too large. The limit is 4 MB." : "Could not read the upload.",
      });
      return;
    }

    try {
      const userId = res.locals.userId as number;
      const language = typeof req.body?.language === "string" ? req.body.language : "English";
      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const file = req.file;

      if (!LANGUAGES.includes(language)) {
        res.status(400).json({ success: false, message: "This language is not supported." });
        return;
      }

      if (text !== "" && file) {
        res.status(400).json({
          success: false,
          message: "Send either a message or a screenshot, not both.",
        });
        return;
      }

      if (text === "" && !file) {
        res.status(400).json({
          success: false,
          message: "Paste a message or upload a screenshot.",
        });
        return;
      }

      if (text.length > MAX_TEXT_LENGTH) {
        res.status(400).json({
          success: false,
          message: "The message is too long. The limit is " + MAX_TEXT_LENGTH + " characters.",
        });
        return;
      }

      if (file && !IMAGE_TYPES.includes(file.mimetype)) {
        res.status(400).json({
          success: false,
          message: "The screenshot must be a PNG, JPEG or WebP image.",
        });
        return;
      }

      if (userIsOverLimit(userId)) {
        res.status(429).json({
          success: false,
          message: "You can scan " + MAX_SCANS_PER_HOUR + " messages per hour. Please try again later.",
        });
        return;
      }

      // Step 1: ask the AI
      const ai = await analyzeMessage({
        text: text !== "" ? text : undefined,
        image: file ? { mimeType: file.mimetype, base64: file.buffer.toString("base64") } : undefined,
        language: language,
      });

      // Step 2: find the links ourselves and check each one with Google
      const messageText = text !== "" ? text : ai.extractedText;
      const links = await Promise.all(findLinks(messageText).map((link) => checkLink(link)));

      // Step 3: the final risk can never be lower than what Google found
      let riskLevel: string = ai.riskLevel;

      if (links.some((link) => link.status === "unsafe")) {
        riskLevel = "high";
      } else if (riskLevel === "low" && links.some((link) => link.status === "unknown")) {
        riskLevel = "uncertain";
      }

      // Step 4: save the analysis (the image itself is not saved)
      const saved = await prisma.messageAnalysis.create({
        data: {
          userId: userId,
          source: file ? "screenshot" : "text",
          messageText: messageText,
          language: language,
          riskLevel: riskLevel,
          explanation: ai.explanation,
          tactics: ai.tactics,
          advice: ai.advice,
          linkUrls: links.map((link) => link.url),
          flaggedLinkUrls: links.filter((link) => link.status === "unsafe").map((link) => link.url),
          unknownLinkUrls: links.filter((link) => link.status === "unknown").map((link) => link.url),
        },
      });

      res.status(201).json({
        success: true,
        message: "Message analyzed.",
        analysis: toAnalysis(saved, links),
      });
    } catch (error) {
      if (error instanceof AiError) {
        res.status(error.status).json({ success: false, message: error.message });
        return;
      }

      console.log(error);
      res.status(500).json({ success: false, message: "Something went wrong on the server." });
    }
  });
});

// ---------- DELETE ONE SCAN ----------
router.delete("/history/:id", async (req, res) => {
  try {
    const userId = res.locals.userId as number;
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: "The scan id is not valid." });
      return;
    }

    // The scan is only deleted if it has this id AND belongs to this user
    const result = await prisma.messageAnalysis.deleteMany({
      where: { id: id, userId: userId },
    });

    if (result.count === 0) {
      res.status(404).json({ success: false, message: "Scan not found." });
      return;
    }

    res.json({ success: true, message: "Scan deleted." });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

export default router;