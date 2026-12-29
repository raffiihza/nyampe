import { z } from "zod";

import { COUNTRIES } from "./countries";
import { PLACE_IDS } from "./places";

/**
 * What a cash-out report may contain.
 *
 * Every value is a choice from a list or a rounded number. That is on purpose. Stellar's ledger is public, so
 * "I cashed out 412.50 USDC on Tuesday at 14:03" points at one payment, and that payment points at one wallet,
 * even when no address is given. A band and a week match many payments. There is also no free text, because people
 * write names and dates into free text.
 */
export const ASSETS = { USDC: "USDC", XLM: "XLM" } as const;

export const PAYOUTS = {
  bank: "Bank transfer",
  ewallet: "E-wallet",
  cash: "Cash pickup",
  card: "Card",
} as const;

export const AMOUNTS = {
  under20: "Under $20",
  from20: "$20 to $100",
  from100: "$100 to $500",
  over500: "Over $500",
} as const;

/** In order, fastest first. The summary picks the middle one, so the order matters. */
export const TIMES = {
  minutes: "Within 30 minutes",
  sameDay: "The same day",
  days: "1 to 3 days",
  longer: "More than 3 days",
} as const;

export const NOTES = {
  idCheck: "Asked for ID papers",
  rateMoved: "The rate changed on the way",
  minimum: "Had a minimum amount",
  goodSupport: "Support helped",
} as const;

export const OUTCOMES = { arrived: "It arrived", waiting: "Still waiting", failed: "It failed" } as const;

export const MAX_COST_PERCENT = 50;
/** A report can be about this week or one of the seven weeks before it. */
export const WEEKS_BACK = 8;
export const DAILY_LIMIT = 3;

const keysOf = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

const base = {
  place: z.enum(PLACE_IDS),
  country: z.enum(COUNTRIES),
  asset: z.enum(keysOf(ASSETS)),
  payout: z.enum(keysOf(PAYOUTS)),
  amount: z.enum(keysOf(AMOUNTS)),
  /** The Monday that starts the week, like 2026-12-28. */
  week: z.iso.date(),
  notes: z.array(z.enum(keysOf(NOTES))).max(Object.keys(NOTES).length).refine((notes) => new Set(notes).size === notes.length, "Pick each note once"),
};

/** Cost and time only make sense once the money arrived, so the other two outcomes refuse them. */
export const reportSchema = z.discriminatedUnion("outcome", [
  z.strictObject({ ...base, outcome: z.literal("arrived"), costPercent: z.number().min(0).max(MAX_COST_PERCENT).multipleOf(0.5), time: z.enum(keysOf(TIMES)) }),
  z.strictObject({ ...base, outcome: z.literal("waiting") }),
  z.strictObject({ ...base, outcome: z.literal("failed") }),
]);

export type Report = z.infer<typeof reportSchema>;

const DAY_MS = 86_400_000;

/** The Monday (UTC) of the week that holds this moment, as YYYY-MM-DD. */
export function weekOf(moment: number): string {
  const day = new Date(moment);
  const sinceMonday = (day.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - sinceMonday)).toISOString().slice(0, 10);
}

/** The weeks a new report may name, newest first. */
export function recentWeeks(now: number): string[] {
  return Array.from({ length: WEEKS_BACK }, (_, index) => weekOf(now - index * 7 * DAY_MS));
}
