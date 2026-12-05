import type { LinkResult } from "./safeBrowsing";

// The saved fields we need to build a scan for the front end
export type SavedRow = {
  id: number;
  source: string;
  messageText: string;
  language: string;
  riskLevel: string;
  explanation: string;
  tactics: string[];
  advice: string[];
  linkUrls: string[];
  flaggedLinkUrls: string[];
  unknownLinkUrls: string[];
  createdAt: Date;
};

// Builds the links list from a saved row (the threat types are not saved)
export function linksFromRow(row: SavedRow): LinkResult[] {
  return row.linkUrls.map((url) => {
    if (row.flaggedLinkUrls.includes(url)) {
      return { url: url, status: "unsafe" as const, threats: [] };
    }
    if (row.unknownLinkUrls.includes(url)) {
      return { url: url, status: "unknown" as const, threats: [] };
    }
    return { url: url, status: "safe" as const, threats: [] };
  });
}

export function toAnalysis(row: SavedRow, links: LinkResult[]) {
  return {
    id: row.id,
    source: row.source,
    messageText: row.messageText,
    language: row.language,
    riskLevel: row.riskLevel,
    explanation: row.explanation,
    tactics: row.tactics,
    advice: row.advice,
    links: links,
    createdAt: row.createdAt,
  };
}