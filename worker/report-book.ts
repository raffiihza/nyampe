import { DurableObject } from "cloudflare:workers";

import { DAILY_LIMIT, recentWeeks, weekOf, type Report } from "../shared/report";
import { summarize, type RouteSummary } from "../shared/summary";
import type { Env } from "./settings";

/** Fees and services change, so the board only looks at the last half year. */
const BOARD_WEEKS = 26;
const BOARD_LIMIT = 2_000;
/** No 0, O, 1 or I, because people copy these by hand. */
const RECEIPT_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

type Row = { id: string; owner: string; report: string };
export type AddResult = { ok: true; id: string; receipt: string } | { ok: false; error: "TOO_MANY_TODAY" | "WEEK_NOT_ALLOWED" };

const today = () => new Date().toISOString().slice(0, 10);

/** Sixteen random characters, 80 bits, so guessing one is hopeless. 32 letters fit 256 byte values evenly. */
function newReceipt(): string {
  const letters = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => RECEIPT_LETTERS[byte % 32]);
  return letters.join("").replace(/(.{4})(?=.)/g, "$1-");
}

async function receiptDigest(receipt: string): Promise<string> {
  const plain = receipt.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(plain)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The report book: every report, in its own SQLite database.
 *
 * It knows a report's owner only as the private ID that VeilPass made for this site. It never sees a wallet address,
 * because the login desk never got one either. The day is kept to enforce the daily limit; the hour is not kept.
 */
export class ReportBook extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      create table if not exists reports (id text primary key, owner text not null, week text not null, posted_on text not null, receipt_digest text not null unique, report text not null);
      create index if not exists reports_by_owner on reports (owner);
      create index if not exists reports_by_week on reports (week);
    `);
  }

  async add(owner: string, report: Report): Promise<AddResult> {
    if (!recentWeeks(Date.now()).includes(report.week)) return { ok: false, error: "WEEK_NOT_ALLOWED" };
    const receipt = newReceipt();
    const digest = await receiptDigest(receipt);
    const id = crypto.randomUUID();
    // Counting and adding happen together with no waiting in between, so two quick clicks can't slip past the limit.
    const { count } = this.ctx.storage.sql.exec<{ count: number }>("select count(*) as count from reports where owner = ? and posted_on = ?", owner, today()).one();
    if (count >= DAILY_LIMIT) return { ok: false, error: "TOO_MANY_TODAY" };
    this.ctx.storage.sql.exec("insert into reports (id, owner, week, posted_on, receipt_digest, report) values (?, ?, ?, ?, ?, ?)", id, owner, report.week, today(), digest, JSON.stringify(report));
    return { ok: true, id, receipt };
  }

  board(): RouteSummary[] {
    const oldest = weekOf(Date.now() - BOARD_WEEKS * 7 * 86_400_000);
    const rows = this.ctx.storage.sql.exec<Row>("select id, owner, report from reports where week >= ? order by week desc, posted_on desc, rowid desc limit ?", oldest, BOARD_LIMIT).toArray();
    return summarize(rows.map(({ owner, report }) => ({ owner, report: JSON.parse(report) as Report })));
  }

  mine(owner: string): { id: string; report: Report }[] {
    return this.ctx.storage.sql.exec<Row>("select id, owner, report from reports where owner = ? order by week desc, rowid desc", owner).toArray()
      .map(({ id, report }) => ({ id, report: JSON.parse(report) as Report }));
  }

  /** Someone else's report ID changes nothing, because the owner has to match too. */
  remove(owner: string, id: string): boolean {
    return this.ctx.storage.sql.exec("delete from reports where id = ? and owner = ?", id, owner).rowsWritten > 0;
  }

  removeAll(owner: string): number {
    const { count } = this.ctx.storage.sql.exec<{ count: number }>("select count(*) as count from reports where owner = ?", owner).one();
    this.ctx.storage.sql.exec("delete from reports where owner = ?", owner);
    return count;
  }

  /** For someone whose browser lost its pass: whoever has the receipt may remove that one report. */
  async removeWithReceipt(receipt: string): Promise<boolean> {
    return this.ctx.storage.sql.exec("delete from reports where receipt_digest = ?", await receiptDigest(receipt)).rowsWritten > 0;
  }
}
