import { DurableObject } from "cloudflare:workers";
import { verifyVeilPassProof, type ChallengeConsumeInput, type ChallengeConsumeResult, type ChallengeStore, type GatePolicy } from "@veilpass/server";
import { fieldHexFromDigest, type ChallengeResponse, type VerifyResult } from "@veilpass/shared";

import wasm from "./proof/generated/barretenberg.wasm";
import verificationKey from "./proof/generated/membership-key.bin";
import { SETUP_POINT, verifyProof, type VerifierFiles } from "./proof/verify-proof";
import { readSettings, type Env } from "./settings";
import { readGate } from "./stellar-gate";

const MINUTE_MS = 60_000;
const CHALLENGE_MS = 5 * MINUTE_MS;
/** Per network address and minute, and for everyone together. Counted in memory only. */
const LOGINS_PER_VISITOR = 10;
const LOGINS_IN_TOTAL = 200;

export type DeskAnswer = { result: VerifyResult; session?: { token: string; expiresAt: number } };
type ChallengeRow = { digest: string; gate_id: string; origin: string; expires_at: number; spent: number };

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const toBase64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const sha256 = async (value: Uint8Array | string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", typeof value === "string" ? new TextEncoder().encode(value) : value));

/**
 * The login desk: hands out challenges, checks VeilPass proofs and remembers who is logged in.
 *
 * It is a Durable Object, a small server with its own SQLite database. There is one for the whole app. Three reasons:
 * 1. Checking a proof takes 20 to 30 ms of computing. A free Worker may use 10 ms per request, a Durable Object more.
 * 2. "Use this challenge once" needs one place that decides. A Durable Object handles one database step at a time.
 * 3. VeilPass's own starter uses Postgres for this. Here nothing has to be set up.
 */
export class LoginDesk extends DurableObject<Env> {
  protected files: VerifierFiles = { wasm, verificationKey, setupPoint: SETUP_POINT };
  private visits = { minute: 0, total: 0, byVisitor: new Map<string, number>() };

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      create table if not exists challenges (id text primary key, digest text not null, gate_id text not null, origin text not null, expires_at integer not null, spent integer not null default 0);
      create table if not exists nullifiers (digest text primary key, used_at integer not null);
      create table if not exists sessions (token_digest text primary key, private_id text not null, expires_at integer not null);
    `);
  }

  /** Step 1: a random one-time question, tied to this site and gate. Null means too many requests. */
  async issueChallenge(origin: string, visitor: string): Promise<ChallengeResponse | null> {
    if (!this.allow(visitor)) return null;
    this.sweep();
    const { gateId } = readSettings(this.env);
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const id = crypto.randomUUID();
    const expiresAt = Date.now() + CHALLENGE_MS;
    this.ctx.storage.sql.exec("insert into challenges (id, digest, gate_id, origin, expires_at) values (?, ?, ?, ?, ?)", id, fieldHexFromDigest(await sha256(challenge)), gateId, origin, expiresAt);
    return { challengeId: id, challenge: toBase64url(challenge), gateId, origin, expiresAt: new Date(expiresAt).toISOString() };
  }

  /** Step 2: check the proof that came back. A good one becomes a session. */
  async verify(proofResult: unknown, origin: string): Promise<DeskAnswer> {
    const settings = readSettings(this.env);
    const requestId = crypto.randomUUID();
    let policy: GatePolicy;
    try {
      policy = await readGate(settings);
    } catch (error) {
      console.error(JSON.stringify({ event: "gate_read_failed", requestId, reason: error instanceof Error ? error.message : "unknown" }));
      return { result: { ok: false, error: "SERVICE_UNAVAILABLE", requestId } };
    }
    const result = await verifyVeilPassProof({
      proofResult,
      expectedOrigin: origin,
      expectedGateId: settings.gateId,
      store: this.challengeStore,
      policy,
      verifyProof: (proof) => verifyProof(proof, this.files),
      requestId,
    });
    if (!result.ok) return { result };

    const token = toBase64url(crypto.getRandomValues(new Uint8Array(32)));
    const expiresAt = Date.now() + settings.sessionHours * 60 * MINUTE_MS;
    // Only the token's hash is stored, so a copy of this table can't be used to log in.
    this.ctx.storage.sql.exec("insert into sessions (token_digest, private_id, expires_at) values (?, ?, ?)", toHex(await sha256(token)), result.privateAppId, expiresAt);
    return { result, session: { token, expiresAt } };
  }

  async readSession(token: string): Promise<{ privateId: string; expiresAt: number } | null> {
    const [row] = this.ctx.storage.sql.exec<{ private_id: string; expires_at: number }>("select private_id, expires_at from sessions where token_digest = ?", toHex(await sha256(token))).toArray();
    return row && row.expires_at > Date.now() ? { privateId: row.private_id, expiresAt: row.expires_at } : null;
  }

  async endSession(token: string): Promise<void> {
    this.ctx.storage.sql.exec("delete from sessions where token_digest = ?", toHex(await sha256(token)));
  }

  /** VeilPass's verifier calls precheck before the slow proof check, and consume after it. */
  private challengeStore: ChallengeStore = {
    precheck: async (input) => {
      const digest = toHex(await sha256(input.loginNullifier));
      return this.rejection(input) ?? (this.nullifierUsed(digest) ? { ok: false, error: "CHALLENGE_SPENT" } : { ok: true });
    },
    consume: async (input) => {
      const digest = toHex(await sha256(input.loginNullifier));
      // All or nothing. Of two requests with the same proof, only one can get through here.
      return this.ctx.storage.transactionSync((): ChallengeConsumeResult => {
        const rejected = this.rejection(input);
        if (rejected) return rejected;
        if (this.nullifierUsed(digest)) return { ok: false, error: "CHALLENGE_SPENT" };
        this.ctx.storage.sql.exec("insert into nullifiers (digest, used_at) values (?, ?)", digest, Date.now());
        this.ctx.storage.sql.exec("update challenges set spent = 1 where id = ?", input.challengeId);
        return { ok: true };
      });
    },
  };

  /** Why this challenge can't be used, or null when it can. The same checks as in VeilPass's host starter. */
  private rejection(input: ChallengeConsumeInput): ChallengeConsumeResult | null {
    const [row] = this.ctx.storage.sql.exec<ChallengeRow>("select digest, gate_id, origin, expires_at, spent from challenges where id = ?", input.challengeId).toArray();
    if (!row) return { ok: false, error: "PROOF_INVALID" };
    if (row.spent) return { ok: false, error: "CHALLENGE_SPENT" };
    if (row.expires_at <= Date.now()) return { ok: false, error: "CHALLENGE_EXPIRED" };
    const proofExpiresAt = Date.parse(input.proofExpiresAt);
    if (!Number.isFinite(proofExpiresAt) || proofExpiresAt > row.expires_at + 1_000) return { ok: false, error: "PROOF_INVALID" };
    if (row.origin !== input.origin) return { ok: false, error: "ORIGIN_MISMATCH" };
    if (row.gate_id !== input.gateId) return { ok: false, error: "GATE_MISMATCH" };
    if (row.digest !== input.challengeHash) return { ok: false, error: "PROOF_INVALID" };
    return null;
  }

  private nullifierUsed(digest: string): boolean {
    return this.ctx.storage.sql.exec("select 1 from nullifiers where digest = ?", digest).toArray().length > 0;
  }

  /** The visitor's network address is only a key in this short-lived list. It is never written to the database. */
  private allow(visitor: string): boolean {
    const minute = Math.floor(Date.now() / MINUTE_MS);
    if (this.visits.minute !== minute) this.visits = { minute, total: 0, byVisitor: new Map() };
    const count = (this.visits.byVisitor.get(visitor) ?? 0) + 1;
    this.visits.byVisitor.set(visitor, count);
    this.visits.total += 1;
    return count <= LOGINS_PER_VISITOR && this.visits.total <= LOGINS_IN_TOTAL;
  }

  private sweep(): void {
    const now = Date.now();
    this.ctx.storage.sql.exec("delete from challenges where expires_at < ?", now - 60 * MINUTE_MS);
    this.ctx.storage.sql.exec("delete from nullifiers where used_at < ?", now - 24 * 60 * MINUTE_MS);
    this.ctx.storage.sql.exec("delete from sessions where expires_at < ?", now);
  }
}
