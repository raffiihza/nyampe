import { MAX_COST_PERCENT } from "../shared/report";

/** Reads "790.000", "790,000", "15800" and "0.42" the way the person most likely meant them. */
export function readNumber(text: string): number {
  const clean = text.replace(/[^\d.,]/g, "");
  if (!clean) return Number.NaN;
  const marks = clean.match(/[.,]/g) ?? [];
  const last = Math.max(clean.lastIndexOf("."), clean.lastIndexOf(","));
  const sameMarks = new Set(marks).size === 1;
  // "790.000" and "1.250.000" are thousands. "0.420" and "15.5" are not.
  const thousands = sameMarks && (marks.length > 1 || (clean.length - last - 1 === 3 && !/^0/.test(clean)));
  if (last < 0 || thousands) return Number(clean.replace(/[.,]/g, ""));
  return Number(`${clean.slice(0, last).replace(/[.,]/g, "")}.${clean.slice(last + 1)}`);
}

/**
 * What part of the money was lost on the way, rounded to half a percent.
 * This runs in the browser. The three amounts are never sent anywhere, only the rounded result is.
 */
export function costPercent(sent: number, worthEach: number, received: number): number | null {
  const worth = sent * worthEach;
  if (!(worth > 0) || !(received >= 0)) return null;
  const lost = (1 - received / worth) * 100;
  return Math.min(MAX_COST_PERCENT, Math.max(0, Math.round(lost * 2) / 2));
}
