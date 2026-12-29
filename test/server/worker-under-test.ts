import { app } from "../../worker/app";
import { LoginDesk as RealLoginDesk } from "../../worker/login-desk";
import type { VerifierFiles } from "../../worker/proof/verify-proof";
import type { Env } from "../../worker/settings";
import setupPoint from "../setup/generated/g2.bin";
import wasm from "../setup/generated/test-only-barretenberg.wasm";
import verificationKey from "../setup/generated/test-only-key.bin";

export { ReportBook } from "../../worker/report-book";

/** The real login desk with the test setup's three files, plus a way to make time pass. */
export class LoginDesk extends RealLoginDesk {
  protected override files: VerifierFiles = { wasm, verificationKey, setupPoint: new Uint8Array(setupPoint) };

  letTimePass(milliseconds: number) {
    this.ctx.storage.sql.exec("update challenges set expires_at = expires_at - ?", milliseconds);
    this.ctx.storage.sql.exec("update sessions set expires_at = expires_at - ?", milliseconds);
  }

  /** Skips the proof. Tests about reports need many visitors, and login.test.ts already covers the real way in. */
  async quickLogin(): Promise<{ token: string; privateId: string }> {
    const token = crypto.randomUUID();
    const privateId = crypto.randomUUID();
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), (byte) => byte.toString(16).padStart(2, "0")).join("");
    this.ctx.storage.sql.exec("insert into sessions (token_digest, private_id, expires_at) values (?, ?, ?)", digest, privateId, Date.now() + 3_600_000);
    return { token, privateId };
  }

  storedText(): string {
    return JSON.stringify(["challenges", "nullifiers", "sessions"].map((table) => this.ctx.storage.sql.exec(`select * from ${table}`).toArray()));
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const desk = env.LOGIN_DESK.getByName("main") as unknown as LoginDesk;
    if (url.pathname === "/test/let-time-pass") {
      await desk.letTimePass(Number(url.searchParams.get("ms")));
      return new Response("ok");
    }
    if (url.pathname === "/test/quick-login") return Response.json(await desk.quickLogin());
    if (url.pathname === "/test/stored") return new Response(await desk.storedText());
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
