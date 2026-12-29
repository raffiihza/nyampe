import { afterAll, beforeAll, expect, it } from "vitest";

import { recentWeeks, type Report } from "../../shared/report";
import { startApp } from "./start-app";

let site: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { site = await startApp(); }, 60_000);
afterAll(() => site?.stop());

const report: Report = { place: "reku", country: "ID", asset: "XLM", payout: "bank", amount: "from20", week: recentWeeks(Date.now())[0]!, notes: ["idCheck"], outcome: "arrived", costPercent: 2.5, time: "sameDay" };
const post = (cookie: string | undefined, body: unknown) => site.call("POST", "/api/reports", { body, cookie });
const newVisitor = () => site.quickLogin();

it("keeps the board open to everyone and posting for passes only", async () => {
  expect((await site.call("GET", "/api/board")).json).toEqual({ routes: [] });
  expect((await post(undefined, report)).status).toBe(401);
  expect((await post("nyampe=made-up", report)).status).toBe(401);
});

it("shows a report on the board without its owner, and gives a receipt", async () => {
  const visitor = await site.logIn(await site.newPass());
  const added = await post(visitor.cookie, report);
  expect(added.status).toBe(201);
  expect(added.json.receipt).toMatch(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  const board = await site.call("GET", "/api/board");
  expect(board.json.routes).toMatchObject([{ place: "reku", country: "ID", passes: 1, arrived: 1, typicalCost: null, reports: [report] }]);
  expect(board.text).not.toContain(visitor.privateId);
  expect(board.text).not.toContain(added.json.id);
});

it("refuses exact amounts, free text, old weeks and half-filled reports", async () => {
  const { cookie } = await newVisitor();
  for (const wrong of [
    { ...report, exactAmount: 412.5 },
    { ...report, comment: "hi" },
    { ...report, costPercent: 2.37 },
    { ...report, costPercent: -1 },
    { ...report, amount: "412.50" },
    { ...report, week: "2020-01-06" },
    { ...report, week: "tomorrow" },
    { ...report, notes: ["idCheck", "idCheck"] },
    { ...report, outcome: "failed" },
    { ...report, place: "constructor" },
  ]) expect((await post(cookie, wrong)).status, JSON.stringify(wrong)).toBe(400);
});

it("allows three reports a day for one pass, also when they come at once", async () => {
  const { cookie } = await newVisitor();
  const statuses = (await Promise.all(Array.from({ length: 5 }, () => post(cookie, { ...report, country: "PH" })))).map((answer) => answer.status);
  expect(statuses.sort()).toEqual([201, 201, 201, 429, 429]);
});

it("lets only the owner see and remove a report", async () => {
  const [owner, stranger] = [await newVisitor(), await newVisitor()];
  const { id } = (await post(owner.cookie, { ...report, country: "SG" })).json;
  expect((await site.call("GET", "/api/reports/mine", { cookie: owner.cookie })).json).toMatchObject([{ id, report: { country: "SG" } }]);
  expect((await site.call("GET", "/api/reports/mine", { cookie: stranger.cookie })).json).toEqual([]);
  expect((await site.call("DELETE", `/api/reports/mine/${id}`, { cookie: stranger.cookie })).status).toBe(404);
  expect((await site.call("DELETE", `/api/reports/mine/${id}`, { cookie: owner.cookie })).status).toBe(204);
  expect((await site.call("GET", "/api/reports/mine", { cookie: owner.cookie })).json).toEqual([]);
});

it("removes one report with its receipt, for someone who lost their pass", async () => {
  const { cookie } = await newVisitor();
  const { receipt } = (await post(cookie, { ...report, country: "MY" })).json;
  await post(cookie, { ...report, country: "TH" });
  const remove = (value: unknown) => site.call("POST", "/api/reports/remove-with-receipt", { body: { receipt: value } });
  expect((await remove("AAAA-BBBB-CCCC-DDDD")).status).toBe(404);
  expect((await remove(` ${receipt.toLowerCase()} `)).status).toBe(204);
  expect((await remove(receipt)).status).toBe(404);
  expect((await site.call("GET", "/api/reports/mine", { cookie })).json).toMatchObject([{ report: { country: "TH" } }]);
});

it("removes everything that one pass wrote, and nothing else", async () => {
  const [one, two] = [await newVisitor(), await newVisitor()];
  await post(one.cookie, { ...report, country: "VN" });
  await post(one.cookie, { ...report, country: "VN" });
  await post(two.cookie, { ...report, country: "VN" });
  expect((await site.call("DELETE", "/api/reports/mine", { cookie: one.cookie })).json).toEqual({ removed: 2 });
  expect((await site.call("GET", "/api/board")).json.routes).toContainEqual(expect.objectContaining({ country: "VN", passes: 1 }));
});

it("shows typical numbers once three passes agree that the money arrived", async () => {
  for (const costPercent of [1, 9, 3]) await post((await newVisitor()).cookie, { ...report, country: "JP", costPercent });
  expect((await site.call("GET", "/api/board")).json.routes).toContainEqual(expect.objectContaining({ country: "JP", passes: 3, typicalCost: 3, typicalTime: "sameDay" }));
});
