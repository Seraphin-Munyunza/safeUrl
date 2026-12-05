// The access token is kept ONLY in memory (this variable).
// It is gone when the page is reloaded, and the app asks the back end for a new one.
// The refresh token is in a cookie that JavaScript cannot read.

let accessToken = "";

export function setAccessToken(token: string) {
  accessToken = token;
}

export function getAccessToken(): string {
  return accessToken;
}

const SESSION_KEY = "hasSession";
const NAME_KEY = "userName";

// Browser storage can fail (for example in private mode), so we always use try and catch
function saveItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // If saving fails, nothing bad happens
  }
}

function readItem(key: string): string {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function deleteItem(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // If removing fails, nothing bad happens
  }
}

// A harmless note that says "this browser had a session".
// It is not a secret. It only tells the app that it is worth asking for a new access token.
export function markSession() {
  saveItem(SESSION_KEY, "yes");
}

export function hasSessionHint(): boolean {
  return readItem(SESSION_KEY) === "yes";
}

// The first name is used for the welcome message
export function saveUserName(name: string) {
  saveItem(NAME_KEY, name);
}

export function getUserName(): string {
  return readItem(NAME_KEY);
}

// Forget everything about the logged in user
export function removeTokens() {
  accessToken = "";
  deleteItem(SESSION_KEY);
  deleteItem(NAME_KEY);
}