// The shape of one threat sent back by the backend
export type Threat = {
  threatType: string;
  platformType?: string;
  threatEntryType?: string;
  threatUrl?: string;
};

// The shape of the "data" part of the check response
export type CheckResult = {
  url: string;
  isSafe: boolean;
  status: string;
  threats: Threat[];
};

// The shape of one entry in the link history
export type HistoryEntry = {
  id: number;
  url: string;
  isSafe: boolean;
  status: string;
  threats: Threat[];
  checkedAt: string;
};

// One link found inside a scanned message
export type LinkResult = {
  url: string;
  status: "safe" | "unsafe" | "unknown";
  threats: string[];
};

// The result of scanning one message
export type Analysis = {
  id: number;
  source: string;
  messageText: string;
  language: string;
  riskLevel: string;
  explanation: string;
  tactics: string[];
  advice: string[];
  links: LinkResult[];
  createdAt: string;
};

// One entry of the history: a link check or a message scan
export type HistoryItem =
  | { kind: "link"; key: string; date: string; entry: HistoryEntry }
  | { kind: "message"; key: string; date: string; analysis: Analysis };