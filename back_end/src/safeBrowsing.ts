// Checks ONE link with the Google Safe Browsing API.
// If you move to the commercial Web Risk API later, this is the only file you need to change.

export type LinkResult = {
  url: string;
  status: "safe" | "unsafe" | "unknown";
  threats: string[];
};

export async function checkLink(url: string): Promise<LinkResult> {
  const apiKey = process.env.SAFE_BROWSING_API_KEY;

  if (!apiKey) {
    console.log("SAFE_BROWSING_API_KEY is missing in the .env file");
    return { url: url, status: "unknown", threats: [] };
  }

  try {
    const response = await fetch(
      "https://safebrowsing.googleapis.com/v4/threatMatches:find?key=" + apiKey,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: { clientId: "safeurl", clientVersion: "1.0.0" },
          threatInfo: {
            threatTypes: [
              "MALWARE",
              "SOCIAL_ENGINEERING",
              "UNWANTED_SOFTWARE",
              "POTENTIALLY_HARMFUL_APPLICATION",
            ],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: [{ url: url }],
          },
        }),
        // Give up after 8 seconds
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!response.ok) {
      console.log("Safe Browsing answered with status", response.status);
      return { url: url, status: "unknown", threats: [] };
    }

    const data = await response.json();
    const matches = data.matches || [];

    // No matches means Google has no threat listed for this link
    if (matches.length === 0) {
      return { url: url, status: "safe", threats: [] };
    }

    const threats = matches.map((match: { threatType: string }) => match.threatType);
    return { url: url, status: "unsafe", threats: threats };
  } catch {
    console.log("The Safe Browsing request failed");
    return { url: url, status: "unknown", threats: [] };
  }
}