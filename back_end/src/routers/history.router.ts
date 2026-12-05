import { Router } from "express";
import { prisma } from "../db";
import { linksFromRow, toAnalysis } from "../analysisFormat";

const router = Router();

// How many entries we send each time
const PAGE_SIZE = 10;

// All the routes in this file are protected by verifyToken (see app.ts),
// and every query uses the user id from the token, so users only see their own history.

// ---------- GET MY HISTORY (link checks and message scans together) ----------
// Example: GET /api/history?type=all
// Example: GET /api/history?type=links&before=2026-12-01T10:00:00.000Z
// type is "all", "links" or "messages". "before" gives the entries older than that date,
// which is how the Load more button gets the next page.
router.get("/", async (req, res) => {
  try {
    const userId = res.locals.userId as number;

    const typeParam = req.query.type;
    const type = typeParam === "links" || typeParam === "messages" ? typeParam : "all";

    let before: Date | null = null;
    if (typeof req.query.before === "string") {
      const parsed = new Date(req.query.before);
      if (!Number.isNaN(parsed.getTime())) {
        before = parsed;
      }
    }

    // From each table we take the newest entries (one extra, to know if there are more)
    const linkRows =
      type === "messages"
        ? []
        : await prisma.urlCheck.findMany({
            where: before ? { userId: userId, checkedAt: { lt: before } } : { userId: userId },
            orderBy: [{ checkedAt: "desc" }, { id: "desc" }],
            take: PAGE_SIZE + 1,
          });

    const messageRows =
      type === "links"
        ? []
        : await prisma.messageAnalysis.findMany({
            where: before ? { userId: userId, createdAt: { lt: before } } : { userId: userId },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: PAGE_SIZE + 1,
          });

    const linkItems = linkRows.map((row) => ({
      kind: "link" as const,
      key: "link-" + row.id,
      date: row.checkedAt,
      entry: {
        id: row.id,
        url: row.url,
        isSafe: row.isSafe,
        status: row.status,
        threats: row.threatTypes.map((threatType) => ({ threatType: threatType })),
        checkedAt: row.checkedAt,
      },
    }));

    const messageItems = messageRows.map((row) => ({
      kind: "message" as const,
      key: "message-" + row.id,
      date: row.createdAt,
      analysis: toAnalysis(row, linksFromRow(row)),
    }));

    // Put both kinds together, newest first
    const merged = [...linkItems, ...messageItems].sort(
      (a, b) => b.date.getTime() - a.date.getTime(),
    );

    const hasMore = merged.length > PAGE_SIZE;
    const items = merged.slice(0, PAGE_SIZE);
    const nextBefore = items.length > 0 ? items[items.length - 1].date.toISOString() : "";

    res.json({
      success: true,
      message: "History loaded.",
      items: items,
      hasMore: hasMore,
      nextBefore: nextBefore,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

// ---------- DELETE ONE LINK CHECK ----------
// (A message scan is deleted with DELETE /api/analyze/history/:id)
router.delete("/:id", async (req, res) => {
  try {
    const userId = res.locals.userId as number;
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: "The entry id is not valid." });
      return;
    }

    // The entry is only deleted if it has this id AND belongs to this user
    const result = await prisma.urlCheck.deleteMany({
      where: { id: id, userId: userId },
    });

    if (result.count === 0) {
      res.status(404).json({ success: false, message: "Entry not found." });
      return;
    }

    res.json({ success: true, message: "Entry deleted." });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong on the server." });
  }
});

export default router;