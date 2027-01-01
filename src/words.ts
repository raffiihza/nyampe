import { VeilPassError } from "@veilpass/sdk";

import type { TIMES } from "../shared/report";
import { ApiError } from "./api";

/** What each error name means for the person who sees it, and what they can do. */
const WORDS: Record<string, string> = {
  // From the VeilPass login
  POPUP_BLOCKED: "Your browser blocked the login window. Allow pop-ups for this site and try again.",
  POPUP_CLOSED: "The login window was closed before it finished. Try again when you're ready.",
  TIMEOUT: "The login took too long. Try again.",
  LOGIN_IN_PROGRESS: "A login window is already open. Finish that one or close it.",
  CHALLENGE_EXPIRED: "That login took more than five minutes. Try again.",
  CHALLENGE_SPENT: "That login was already used. Try again.",
  STALE_EPOCH: "VeilPass renewed its passes. Get a new pass, then log in.",
  CREDENTIAL_EXPIRED: "Your VeilPass pass has expired. Renew it, then log in.",
  CREDENTIAL_REVOKED: "This pass no longer works. Get a new one, then log in.",
  // Also happens when VeilPass's list changes in the seconds between making and checking the proof.
  PROOF_INVALID: "The proof didn't check out. Try once more. If it fails again, this browser's pass has stopped working, for example because you got a newer one in another browser. Get a new pass, then log in.",
  GATE_MISMATCH: "This pass is for a different VeilPass gate.",
  ORIGIN_MISMATCH: "This login was made for a different web address. Reload the page and try again.",
  RATE_LIMITED: "Too many tries. Wait a minute, then try again.",
  // From Nyampe
  LOG_IN_FIRST: "Your login has ended. Log in again. What you filled in is still here.",
  TOO_MANY_TODAY: "You can post three reports a day. Come back tomorrow.",
  WEEK_NOT_ALLOWED: "Pick one of the last eight weeks.",
  REPORT_INVALID: "Something in the report is missing or not allowed. Check each answer.",
  REPORT_NOT_FOUND: "No report belongs to that code. Check it for typing mistakes.",
  OFFLINE: "Nyampe can't be reached. Check your connection and try again.",
};
const FALLBACK = "Something went wrong on our side. Try again in a minute.";

export function explain(error: unknown): string {
  const code = error instanceof VeilPassError || error instanceof ApiError ? error.code : "";
  return WORDS[code] ?? FALLBACK;
}

/** For the middle of a sentence. It keeps the capitals in "ID papers". */
export const inside = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** How long it took, as the end of "It arrived ...". */
export const TOOK = {
  minutes: "within 30 minutes",
  sameDay: "the same day",
  days: "in 1 to 3 days",
  longer: "after more than 3 days",
} satisfies Record<keyof typeof TIMES, string>;

const names = new Intl.DisplayNames("en", { type: "region" });
export const countryName = (code: string) => names.of(code) ?? code;

/** "to Indonesia", but "to the Philippines". */
export function toCountry(code: string) {
  const name = countryName(code);
  const needsThe = /^(Bahamas|Central African|Comoros|Dominican Republic|Gambia|Isle of|Maldives|Netherlands|Philippines|Seychelles|United)|Islands$/.test(name);
  return needsThe ? `to the ${name}` : `to ${name}`;
}

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const weekName = (week: string) => `Week of ${shortDate.format(new Date(`${week}T00:00:00Z`))}`;

/** The site-scoped VeilPass ID, shortened the way the rest of the page shortens long values. */
export const shortId = (id: string) => (id.length > 8 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id);

const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
const [dayPart, monthPart] = [part({ day: "numeric" }), part({ month: "short" })];
/** The two lines on a small calendar leaf. */
export const weekLeaf = (week: string, index: number) => {
  const date = new Date(`${week}T00:00:00Z`);
  return index < 2 ? { top: index ? "Last" : "This", main: "week" } : { top: monthPart.format(date), main: dayPart.format(date) };
};
