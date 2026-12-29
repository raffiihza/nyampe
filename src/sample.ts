import type { Report } from "../shared/report";
import { recentWeeks } from "../shared/report";
import { summarize, type RouteSummary } from "../shared/summary";

/**
 * Made-up reports, so that an empty board can still show how it works. They live in the page only and never reach
 * the database. They use the unnamed places on purpose: an invented number next to a real company's name would be a
 * false claim about that company.
 */
export function sampleRoutes(now: number): RouteSummary[] {
  const week = recentWeeks(now);
  const base = { asset: "USDC", payout: "bank", amount: "from20", notes: [] } satisfies Partial<Report>;
  const reports: Report[] = [
    { ...base, place: "otherExchange", country: "ID", week: week[0]!, outcome: "arrived", costPercent: 1.5, time: "sameDay", notes: ["idCheck"] },
    { ...base, place: "otherExchange", country: "ID", week: week[1]!, outcome: "arrived", costPercent: 1, time: "sameDay", amount: "from100" },
    { ...base, place: "otherExchange", country: "ID", week: week[1]!, outcome: "arrived", costPercent: 2, time: "days", asset: "XLM", payout: "ewallet" },
    { ...base, place: "otherExchange", country: "ID", week: week[3]!, outcome: "failed", amount: "under20", notes: ["minimum"] },
    { ...base, place: "otherAnchor", country: "PH", week: week[0]!, outcome: "arrived", costPercent: 3, time: "minutes", payout: "cash", notes: ["idCheck"] },
    { ...base, place: "otherAnchor", country: "PH", week: week[2]!, outcome: "arrived", costPercent: 4.5, time: "minutes", payout: "cash", amount: "under20" },
    { ...base, place: "otherAnchor", country: "PH", week: week[2]!, outcome: "arrived", costPercent: 3.5, time: "sameDay", payout: "ewallet", notes: ["rateMoved"] },
    { ...base, place: "person", country: "ID", week: week[1]!, outcome: "arrived", costPercent: 0.5, time: "minutes", payout: "ewallet" },
    { ...base, place: "person", country: "ID", week: week[2]!, outcome: "waiting", payout: "ewallet", amount: "under20" },
  ];
  return summarize(reports.map((report, index) => ({ owner: `sample-${index}`, report })));
}
