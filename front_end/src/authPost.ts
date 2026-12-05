import { REFRESH_URL } from "./config";
import { getAccessToken, setAccessToken, markSession, removeTokens } from "./auth";

// Sends the request with the access token in the header.
// The body can be a normal object (sent as JSON) or FormData (used to upload a screenshot).
async function sendRequest(url: string, method: string, body?: object): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: "Bearer " + getAccessToken(),
  };

  let requestBody: BodyInit | undefined = undefined;

  if (body instanceof FormData) {
    // The browser sets the Content-Type for FormData by itself
    requestBody = body;
  } else if (body) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  return await fetch(url, {
    method: method,
    headers: headers,
    body: requestBody,
  });
}

// "ok": we got a new access token
// "expired": the session is over, the user must log in again
// "error": the server could not be reached or had a problem, so we do not know
export type RefreshOutcome = "ok" | "expired" | "error";

async function doRefresh(): Promise<RefreshOutcome> {
  try {
    // credentials: "include" makes the browser send the refresh token cookie
    const response = await fetch(REFRESH_URL, {
      method: "POST",
      credentials: "include",
    });

    if (response.status === 401) {
      removeTokens();
      return "expired";
    }

    if (!response.ok) {
      return "error";
    }

    const data = await response.json();
    setAccessToken(data.accessToken);
    markSession();
    return "ok";
  } catch {
    return "error";
  }
}

// If a refresh is already running, everyone waits for that same one.
// This matters because a refresh token can only be used once.
let refreshInProgress: Promise<RefreshOutcome> | null = null;

export function refreshTokens(): Promise<RefreshOutcome> {
  if (!refreshInProgress) {
    refreshInProgress = doRefresh().finally(() => {
      refreshInProgress = null;
    });
  }

  return refreshInProgress;
}

// Works like fetch (GET, POST, PATCH, DELETE...), but:
// if the access token has expired (401), it gets a new one and tries one more time.
export async function authFetch(url: string, method: string, body?: object): Promise<Response> {
  const response = await sendRequest(url, method, body);

  if (response.status !== 401) {
    return response;
  }

  const outcome = await refreshTokens();

  if (outcome !== "ok") {
    return response;
  }

  return await sendRequest(url, method, body);
}

// A shortcut for POST requests
export async function authPost(url: string, body: object): Promise<Response> {
  return await authFetch(url, "POST", body);
}