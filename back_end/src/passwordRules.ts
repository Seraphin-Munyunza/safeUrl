import { createHash } from "node:crypto";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

// Asks the "Have I Been Pwned" service if this password was ever found in a data breach.
// Only the first 5 characters of a scrambled copy (SHA-1) are sent, never the password itself.
// If the service cannot be reached, we let the password pass.
async function passwordIsBreached(password: string): Promise<boolean> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  try {
    const response = await fetch("https://api.pwnedpasswords.com/range/" + prefix, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) {
      return false;
    }

    const text = await response.text();

    // Each line looks like "SUFFIX:COUNT". Padding lines have a count of 0.
    return text.split("\n").some((line) => {
      const [lineSuffix, count] = line.trim().split(":");
      return lineSuffix === suffix && Number(count) > 0;
    });
  } catch {
    return false;
  }
}

// Gives back an error message if the password is not good enough, or null if it is fine
export async function checkPassword(password: string, email?: string): Promise<string | null> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return "The password must have at least " + MIN_PASSWORD_LENGTH + " characters.";
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return "The password can have at most " + MAX_PASSWORD_LENGTH + " characters.";
  }

  if (email && password.toLowerCase() === email.toLowerCase()) {
    return "The password cannot be the same as your email.";
  }

  if (await passwordIsBreached(password)) {
    return "This password has appeared in a data breach. Please choose a different one.";
  }

  return null;
}