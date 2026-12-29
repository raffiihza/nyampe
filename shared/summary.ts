import { TIMES, type Report } from "./report";

/** A stored report with the private ID that wrote it. The ID never leaves the server. */
export type OwnedReport = { owner: string; report: Report };

export type RouteSummary = {
  place: Report["place"];
  country: string;
  /** How many different VeilPass passes reported. Not the same as people: one person can get a second pass. */
  passes: number;
  arrived: number;
  /** Null until MIN_PASSES passes say that their money arrived. */
  typicalCost: number | null;
  typicalTime: keyof typeof TIMES | null;
  latestWeek: string;
  reports: Report[];
};

/** One or two reports are stories, not a pattern. */
export const MIN_PASSES = 3;
const SHOWN_PER_ROUTE = 12;

function middle<T>(sorted: T[]): T {
  return sorted[Math.floor((sorted.length - 1) / 2)]!;
}

/**
 * Turns reports (newest first) into one line per place and country.
 *
 * Each pass counts once per line, with its latest report, so posting ten times does not move the numbers.
 * The numbers are medians, so one extreme report does not move them much either.
 */
export function summarize(newestFirst: OwnedReport[]): RouteSummary[] {
  const routes = new Map<string, OwnedReport[]>();
  for (const item of newestFirst) {
    const key = `${item.report.place}:${item.report.country}`;
    routes.set(key, [...(routes.get(key) ?? []), item]);
  }
  return [...routes.values()].map((items) => {
    const latest = new Map<string, Report>();
    for (const { owner, report } of items) if (!latest.has(owner)) latest.set(owner, report);
    const arrived = [...latest.values()].filter((report) => report.outcome === "arrived");
    const enough = arrived.length >= MIN_PASSES;
    const order = Object.keys(TIMES) as (keyof typeof TIMES)[];
    const first = items[0]!.report;
    return {
      place: first.place,
      country: first.country,
      passes: latest.size,
      arrived: arrived.length,
      typicalCost: enough ? middle(arrived.map((report) => report.costPercent).sort((a, b) => a - b)) : null,
      typicalTime: enough ? middle(arrived.map((report) => report.time).sort((a, b) => order.indexOf(a) - order.indexOf(b))) : null,
      latestWeek: items.map((item) => item.report.week).sort().at(-1)!,
      reports: items.slice(0, SHOWN_PER_ROUTE).map((item) => item.report),
    };
  }).sort((a, b) => b.passes - a.passes || b.latestWeek.localeCompare(a.latestWeek) || a.place.localeCompare(b.place) || a.country.localeCompare(b.country));
}
