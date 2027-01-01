import { VEILPASS_ERROR_CODES } from "@veilpass/shared";
import { describe, expect, it } from "vitest";

import { recentWeeks, reportSchema, weekOf, type Report } from "../../shared/report";
import { summarize } from "../../shared/summary";
import { ApiError } from "../../src/api";
import { costPercent, readNumber } from "../../src/cost";
import { sampleRoutes } from "../../src/sample";
import { explain, shortId } from "../../src/words";

const NOW = Date.parse("2026-12-29T04:00:00Z");
const arrived: Report = { place: "reku", country: "ID", asset: "XLM", payout: "bank", amount: "from20", week: "2026-12-28", notes: [], outcome: "arrived", costPercent: 2, time: "sameDay" };

describe("weeks", () => {
  it("start on Monday, also around New Year", () => {
    expect(weekOf(NOW)).toBe("2026-12-28");
    expect(weekOf(Date.parse("2026-12-27T23:59:59Z"))).toBe("2026-12-21");
    expect(weekOf(Date.parse("2027-01-03T12:00:00Z"))).toBe("2026-12-28");
  });
  it("go back eight weeks without a gap", () => {
    expect(recentWeeks(NOW)).toEqual(["2026-12-28", "2026-12-21", "2026-12-14", "2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16", "2026-11-09"]);
  });
});

describe("the summary", () => {
  const by = (owner: string, change: Partial<Report> = {}) => ({ owner, report: { ...arrived, ...change } as Report });

  it("holds back typical numbers until three passes report an arrival", () => {
    const failed = { owner: "c", report: { ...arrived, outcome: "failed", costPercent: undefined, time: undefined } as unknown as Report };
    expect(summarize([by("a"), by("b"), failed])).toMatchObject([{ passes: 3, arrived: 2, typicalCost: null, typicalTime: null }]);
    expect(summarize([by("a"), by("b"), by("c")])).toMatchObject([{ passes: 3, arrived: 3, typicalCost: 2, typicalTime: "sameDay" }]);
  });
  it("counts a pass once, with its newest report", () => {
    const [row] = summarize([by("a", { costPercent: 1 }), by("a", { costPercent: 40 }), by("a", { costPercent: 40 }), by("b", { costPercent: 2 }), by("c", { costPercent: 3 })]);
    expect(row).toMatchObject({ passes: 3, typicalCost: 2 });
    expect(row!.reports).toHaveLength(5);
  });
  it("takes the middle time by speed, not by name", () => {
    expect(summarize([by("a", { time: "minutes" }), by("b", { time: "longer" }), by("c", { time: "days" })])[0]!.typicalTime).toBe("days");
  });
  it("keeps places and countries apart and never shows who wrote what", () => {
    const rows = summarize([by("secret-a"), by("secret-b", { country: "PH" }), by("secret-c", { place: "pintu" })]);
    expect(rows).toHaveLength(3);
    expect(JSON.stringify(rows)).not.toContain("secret");
  });
});

describe("the cost helper", () => {
  it.each([
    ["50", 50], ["15.5", 15.5], ["15,5", 15.5], ["790.000", 790_000], ["790,000", 790_000], ["1.250.000", 1_250_000], ["1,250,000.50", 1_250_000.5], ["1.250.000,50", 1_250_000.5], ["0.420", 0.42], ["Rp 15.800", 15_800],
  ])("reads %s as %d", (text, value) => expect(readNumber(text)).toBe(value));
  it("rounds to half a percent and stays inside the allowed range", () => {
    expect(costPercent(50, 15_800, 770_000)).toBe(2.5);
    expect(costPercent(50, 15_800, 800_000)).toBe(0);
    expect(costPercent(50, 15_800, 0)).toBe(50);
    expect(costPercent(Number.NaN, 1, 1)).toBeNull();
    expect(costPercent(0, 1, 1)).toBeNull();
  });
});

describe("the page's words", () => {
  it("explain every error that VeilPass's server package can give for a login", () => {
    // These three belong to wallets and enrollment, which happen on VeilPass's own pages.
    const elsewhere = ["WALLET_NOT_FOUND", "WRONG_NETWORK", "USER_REJECTED", "NOT_ELIGIBLE", "ASSET_TRUSTLINE_REQUIRED", "ASSET_CLAIMED", "SERVICE_UNAVAILABLE"];
    const fallback = explain(new Error("anything"));
    for (const code of VEILPASS_ERROR_CODES) if (!elsewhere.includes(code)) expect(explain(new ApiError(code)), code).not.toBe(fallback);
  });
});

describe("the VeilPass ID", () => {
  it("shortens a site-scoped ID to its first and last four characters", () => {
    expect(shortId("7c1e" + "0".repeat(56) + "09ab")).toBe("7c1e…09ab");
    expect(shortId("abcd")).toBe("abcd");
  });
});

describe("the sample data", () => {
  it("names no real company and is made of reports that the server would accept", () => {
    const rows = sampleRoutes(NOW);
    for (const row of rows) {
      expect(["otherExchange", "otherAnchor", "person"]).toContain(row.place);
      for (const report of row.reports) expect(reportSchema.safeParse(report).success).toBe(true);
    }
  });
});
