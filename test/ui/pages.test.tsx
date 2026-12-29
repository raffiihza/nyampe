import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { recentWeeks, type Report } from "../../shared/report";
import type { RouteSummary } from "../../shared/summary";
import { ApiError, type Api } from "../../src/api";
import { openPage } from "./page";

openPage("http://localhost:3000/");
const { cleanup, configure, render, screen, waitFor, within } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const { App } = await import("../../src/app");

const report: Report = { place: "reku", country: "ID", asset: "XLM", payout: "bank", amount: "from20", week: recentWeeks(Date.now())[0]!, notes: ["idCheck"], outcome: "arrived", costPercent: 2.5, time: "sameDay" };
const row: RouteSummary = { place: "reku", country: "ID", passes: 4, arrived: 3, typicalCost: 2.5, typicalTime: "sameDay", latestWeek: report.week, reports: [report] };
const loggedIn = { authenticated: true, privateId: "ab".repeat(32), expiresAt: new Date(Date.now() + 3_600_000).toISOString() } as const;

function fakeApi(change: Partial<Api> = {}): Api {
  return {
    config: async () => ({ network: "Testnet", loginOrigin: "https://login-testnet.veilpass.dev", gateId: "premium-holder" }),
    session: async () => ({ authenticated: false }),
    board: async () => ({ routes: [row, { ...row, country: "PH", passes: 1, arrived: 1, typicalCost: null, typicalTime: null }] }),
    mine: async () => [{ id: "1", report }],
    add: async () => ({ id: "1", receipt: "ABCD-EFGH-JKLM-NPQR" }),
    remove: async () => undefined, removeAll: async () => ({ removed: 1 }), removeWithReceipt: async () => undefined, logOut: async () => undefined,
    ...change,
  };
}
configure({ asyncUtilTimeout: 5_000 });
const user = userEvent.setup();
const open = (view: string, api: Api) => { window.location.hash = view; render(<App api={api} />); };

beforeAll(() => { vi.spyOn(console, "error").mockImplementation(() => undefined); });
beforeEach(() => { document.body.innerHTML = ""; });
afterEach(cleanup);

async function fillIn({ outcome = "It arrived" } = {}) {
  await user.click(screen.getByLabelText(outcome));
  await user.selectOptions(screen.getByLabelText("Cashed out through"), "reku");
  await user.selectOptions(screen.getByLabelText("Money arrives in"), "ID");
  for (const answer of ["XLM", "Bank transfer", "$20 to $100"]) await user.click(screen.getByLabelText(answer));
  await user.selectOptions(screen.getByLabelText("When"), report.week);
}

it("shows real reports without a sample label", async () => {
  open("board", fakeApi());
  await screen.findAllByText("Reku");
  expect(screen.getByText("2.5%")).toBeTruthy();
  expect(screen.getByText("3 of 4")).toBeTruthy();
  expect(screen.getAllByText("Shows from 3 arrivals")).toHaveLength(2);
  expect(screen.queryByText(/sample/i)).toBeNull();
  await user.selectOptions(screen.getByLabelText("Money arrives in"), "PH");
  expect(screen.getAllByText("Reku")).toHaveLength(1);
});

it("labels every sample row while there are no reports", async () => {
  open("board", fakeApi({ board: async () => ({ routes: [] }) }));
  await screen.findByText("Sample data.");
  const rows = document.querySelectorAll(".board summary");
  expect(rows.length).toBeGreaterThan(1);
  for (const item of rows) expect(within(item as HTMLElement).getByText("Sample")).toBeTruthy();
});

it("says so when the server can't be reached, and shows no sample data then", async () => {
  open("board", fakeApi({ board: async () => { throw new ApiError("OFFLINE"); } }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/can't be reached/);
  expect(screen.queryByText("Sample data.")).toBeNull();
});

it("asks for a login before posting, and explains a blocked window", async () => {
  window.open = () => null;
  open("report", fakeApi());
  await waitFor(() => expect((screen.getByRole("button", { name: "Log in with VeilPass" }) as HTMLButtonElement).disabled).toBe(false));
  expect(screen.queryByRole("button", { name: "Post this report" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Log in with VeilPass" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/blocked the login window/);
});

it("posts the rounded cost and never the amounts it came from", async () => {
  const add = vi.fn<Api["add"]>(async () => ({ id: "1", receipt: "ABCD-EFGH-JKLM-NPQR" }));
  open("report", fakeApi({ session: async () => loggedIn, add }));
  await screen.findByRole("button", { name: "Post this report" });
  await fillIn();
  await user.click(screen.getByLabelText("The same day"));
  await user.type(screen.getByLabelText("XLM you sent"), "153.21");
  await user.type(screen.getByLabelText("Market rate for 1 XLM that day"), "2070");
  await user.type(screen.getByLabelText("Local money you got"), "309.217");
  await user.click(screen.getByRole("button", { name: "Use 2.5%" }));
  await user.click(screen.getByLabelText("Asked for ID papers"));
  await user.click(screen.getByRole("button", { name: "Post this report" }));
  await screen.findByText("ABCD-EFGH-JKLM-NPQR");
  expect(add.mock.calls).toEqual([[report]]);
});

it("leaves out cost and time when the money didn't arrive", async () => {
  const add = vi.fn<Api["add"]>(async () => ({ id: "1", receipt: "ABCD-EFGH-JKLM-NPQR" }));
  open("report", fakeApi({ session: async () => loggedIn, add }));
  await screen.findByRole("button", { name: "Post this report" });
  await user.click(screen.getByRole("button", { name: "Post this report" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/Some answers are missing/);
  await fillIn({ outcome: "It failed" });
  await user.click(screen.getByRole("button", { name: "Post this report" }));
  await screen.findByText("ABCD-EFGH-JKLM-NPQR");
  const { costPercent: _cost, time: _time, ...rest } = report as Extract<Report, { outcome: "arrived" }>;
  expect(add.mock.calls).toEqual([[{ ...rest, outcome: "failed", notes: [] }]]);
});

it("keeps the answers when the login has ended meanwhile", async () => {
  let session: Awaited<ReturnType<Api["session"]>> = loggedIn;
  open("report", fakeApi({ session: async () => session, add: async () => { session = { authenticated: false }; throw new ApiError("LOG_IN_FIRST"); } }));
  await screen.findByRole("button", { name: "Post this report" });
  await fillIn({ outcome: "Still waiting" });
  await user.click(screen.getByRole("button", { name: "Post this report" }));
  await screen.findByRole("button", { name: "Log in with VeilPass" });
  expect((screen.getByLabelText("Cashed out through") as HTMLSelectElement).value).toBe("reku");
  expect((screen.getByLabelText("Still waiting") as HTMLInputElement).checked).toBe(true);
});

it("shows what is stored and asks twice before removing everything", async () => {
  const api = fakeApi({ session: async () => loggedIn });
  const removeAll = vi.spyOn(api, "removeAll");
  open("mine", api);
  await screen.findByText(loggedIn.privateId);
  await user.click(screen.getByRole("button", { name: "Remove everything" }));
  expect(removeAll).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: /Yes, remove all/ }));
  await waitFor(() => expect(removeAll).toHaveBeenCalledOnce());
});
