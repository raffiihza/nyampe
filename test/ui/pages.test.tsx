import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { recentWeeks, type Report } from "../../shared/report";
import { summarize, type RouteSummary } from "../../shared/summary";
import { ApiError, type Api } from "../../src/api";
import { openPage, pick } from "./page";

openPage("http://localhost:3000/");
const { cleanup, configure, fireEvent, render, screen, waitFor, within } = await import("@testing-library/react");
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

const slide = (title: string, place: number) => fireEvent.change(screen.getByRole("slider", { name: title }), { target: { value: String(place) } });

async function fillIn({ outcome = "It arrived" } = {}) {
  await user.click(screen.getByLabelText(outcome));
  await pick(screen, user, "Cashed out through", "Reku");
  await pick(screen, user, "Money arrives in", "Indonesia");
  for (const answer of ["This week", "XLM", "Bank transfer"]) await user.click(screen.getByLabelText(answer));
  slide("How much, about", 1);
}

it("shows real reports without a sample label", async () => {
  open("board", fakeApi());
  await screen.findAllByText("Reku");
  expect(screen.getByText("2.5%")).toBeTruthy();
  expect(screen.getByText("3 of 4")).toBeTruthy();
  expect(screen.getAllByText("Shows from 3 arrivals")).toHaveLength(2);
  expect(screen.queryByText(/sample/i)).toBeNull();
  await pick(screen, user, "Money arrives in", "Philippines");
  expect(screen.getAllByText("Reku")).toHaveLength(1);
});

it("labels every sample row while there are no reports", async () => {
  open("board", fakeApi({ board: async () => ({ routes: [] }) }));
  await screen.findByText("Sample data.");
  const rows = document.querySelectorAll(".board .row");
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
  expect(screen.queryByRole("button", { name: "Post this report" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Log in to post this" }));
  await waitFor(() => expect((screen.getByRole("button", { name: "Log in with VeilPass" }) as HTMLButtonElement).disabled).toBe(false));
  await user.click(screen.getByRole("button", { name: "Log in with VeilPass" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/blocked the login window/);
});

it("posts the rounded cost and never the amounts it came from", async () => {
  const add = vi.fn<Api["add"]>(async () => ({ id: "1", receipt: "ABCD-EFGH-JKLM-NPQR" }));
  open("report", fakeApi({ session: async () => loggedIn, add }));
  await screen.findByRole("button", { name: "Post this report" });
  await fillIn();
  slide("How long it took", 1);
  await user.click(screen.getByRole("button", { name: /Work it out from the amounts/ }));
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

it("says in a whole sentence how long the money took", async () => {
  const slow = { ...report, time: "longer" } as Report;
  open("board", fakeApi({ board: async () => ({ routes: summarize([{ owner: "a", report }, { owner: "b", report: slow }]) }) }));
  const told = (await screen.findAllByText("It arrived")).map((bold) => bold.parentElement!.textContent);
  expect(told.sort()).toEqual(["It arrived after more than 3 days and cost 2.5%", "It arrived the same day and cost 2.5%"]);
});

it("keeps the answers when the login has ended meanwhile", async () => {
  let session: Awaited<ReturnType<Api["session"]>> = loggedIn;
  open("report", fakeApi({ session: async () => session, add: async () => { session = { authenticated: false }; throw new ApiError("LOG_IN_FIRST"); } }));
  await screen.findByRole("button", { name: "Post this report" });
  await fillIn({ outcome: "Still waiting" });
  await user.click(screen.getByRole("button", { name: "Post this report" }));
  await screen.findByRole("button", { name: "Log in to post this" });
  expect(screen.getByRole("button", { name: "Cashed out through Reku" })).toBeTruthy();
  expect((screen.getByLabelText("Still waiting") as HTMLInputElement).checked).toBe(true);
});

it("offers the wallet login on every page, and says so once someone is in", async () => {
  for (const page of ["home", "board", "report", "mine", "how"]) {
    open(page, fakeApi());
    expect(within(screen.getByRole("banner")).getByRole("button", { name: /^Log in/ })).toBeTruthy();
    cleanup();
  }
  open("home", fakeApi({ session: async () => loggedIn }));
  expect(await screen.findByRole("link", { name: "Your VeilPass ID abab…abab" })).toBeTruthy();
  expect(screen.getByText("abab…abab")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Log in/ })).toBeNull();
});

it("explains the app on the front page and works out what would be left", async () => {
  open("home", fakeApi());
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("See what cashing out from Stellar really costs");
  await screen.findByText("about $97.50");
  expect(screen.queryByText("Sample data.")).toBeNull();
  slide("Amount you want to cash out", 11);
  expect(screen.getByText("about $975")).toBeTruthy();
  expect(screen.getByRole("slider", { name: "Amount you want to cash out" }).getAttribute("aria-valuetext")).toBe("$1,000");
  expect(screen.queryByRole("heading", { name: "Your wallet stays out of it" })).toBeNull();
  expect(screen.queryByText("What Nyampe knows")).toBeNull();
  await user.click(within(screen.getByRole("banner")).getByRole("button", { name: "About VeilPass" }));
  expect(within(screen.getByRole("banner")).getByRole("tooltip").textContent).toMatch(/never sees your wallet address or balance/);
});

it("marks the numbers on the front page as samples while there are no real ones", async () => {
  open("home", fakeApi({ board: async () => ({ routes: [] }) }));
  expect(await screen.findByText("Sample data.")).toBeTruthy();
});

it("works with the keyboard alone: sliders and lists", async () => {
  open("report", fakeApi());
  const slider = (name: string) => screen.getByRole("slider", { name });
  const says = (name: string) => slider(name).getAttribute("aria-valuetext");
  const press = (name: string, ...keys: string[]) => { for (const key of keys) fireEvent.keyDown(slider(name), { key }); };

  // Nothing counts as answered until someone moves it, or 0% and "Under $20" would be posted by accident.
  expect(says("What it cost, in percent")).toBe("Not set yet");
  expect(says("How much, about")).toBe("Not chosen yet");
  press("How much, about", "ArrowRight");
  expect(says("How much, about")).toBe("Under $20");
  press("What it cost, in percent", "Home");
  expect(says("What it cost, in percent")).toBe("0 percent");
  press("What it cost, in percent", "ArrowRight", "PageUp", "ArrowLeft");
  expect(says("What it cost, in percent")).toBe("5 percent");
  press("What it cost, in percent", "End", "ArrowRight");
  expect(says("What it cost, in percent")).toBe("50 percent");
  // A screen reader moves the slider by itself. Even a tiny move has to change the number.
  press("What it cost, in percent", "Home");
  slide("What it cost, in percent", 50);
  expect(says("What it cost, in percent")).toBe("0.5 percent");

  screen.getByRole("button", { name: /^Money arrives in/ }).focus();
  await user.keyboard("{Enter}cote d{Enter}");
  expect(screen.getByRole("button", { name: "Money arrives in Côte d’Ivoire" })).toBe(document.activeElement);
  screen.getByRole("button", { name: /^Cashed out through/ }).focus();
  await user.keyboard("{ArrowDown}k{Enter}");
  expect(screen.getByRole("button", { name: "Cashed out through Kraken" })).toBe(document.activeElement);
  await user.keyboard("{Enter}{ArrowUp}{Escape}");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(screen.getByRole("button", { name: "Cashed out through Kraken" })).toBe(document.activeElement);

  // On a phone the sheet has a Close button. Pressing it must not pick the highlighted answer.
  await user.keyboard("{Enter}{ArrowUp}");
  screen.getByRole("button", { name: "Close" }).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Cashed out through Kraken" })).toBe(document.activeElement);
  await user.keyboard("{Enter}p ");
  expect(screen.getByRole("button", { name: /^Cashed out through P/ })).toBe(document.activeElement);
});

it("points to each missing answer", async () => {
  open("report", fakeApi({ session: async () => loggedIn }));
  await user.click(await screen.findByRole("button", { name: "Post this report" }));
  expect(screen.getAllByText("This one still needs an answer.")).toHaveLength(7);
  await pick(screen, user, "Cashed out through", "Pintu");
  expect(screen.getAllByText("This one still needs an answer.")).toHaveLength(6);
});

it("tidies the code of a report and removes it", async () => {
  const api = fakeApi();
  const removeWithReceipt = vi.spyOn(api, "removeWithReceipt");
  open("mine", api);
  const button = screen.getByRole("button", { name: "Remove that report" }) as HTMLButtonElement;
  await user.type(screen.getByLabelText("Code of the report"), "abcd efgh jklm");
  expect(button.disabled).toBe(true);
  await user.type(screen.getByLabelText("Code of the report"), "npqrstuv");
  expect((screen.getByLabelText("Code of the report") as HTMLInputElement).value).toBe("ABCD-EFGH-JKLM-NPQR");
  await user.click(button);
  await screen.findByText("That report is gone from the board.");
  expect(removeWithReceipt).toHaveBeenCalledWith("ABCD-EFGH-JKLM-NPQR");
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
