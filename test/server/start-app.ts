import { fileURLToPath } from "node:url";
import type { ChallengeResponse, ProofResult } from "@veilpass/shared";
import { unstable_dev } from "wrangler";

import { makeProver } from "../setup/prover.mjs";
import { startFakeStellar } from "./fake-stellar";

const here = (name: string) => fileURLToPath(new URL(name, import.meta.url));
type Pass = { root: string; epoch: number };

/**
 * Runs the Worker in workerd, the program that Cloudflare itself uses, with a fake Stellar and a real prover.
 * `asDeployed` takes the exact entry, settings and proof files that get deployed, and changes only Stellar's address.
 */
export async function startApp({ asDeployed = false } = {}) {
  const [stellar, prover] = await Promise.all([startFakeStellar(), makeProver("test")]);
  const worker = await unstable_dev(here(asDeployed ? "../../worker/index.ts" : "worker-under-test.ts"), {
    config: here(asDeployed ? "../../wrangler.jsonc" : "wrangler.test.jsonc"),
    ip: "127.0.0.1",
    port: 0,
    persist: false,
    logLevel: "error",
    vars: {
      STELLAR_NETWORK: "TESTNET", STELLAR_RPC_URL: stellar.url, VEILPASS_LOGIN_ORIGIN: "https://login-testnet.veilpass.dev", VEILPASS_GATE_ID: "premium-holder",
      VEILPASS_CONTRACT_ID: "CBGNDYPG25DSITJO7Z3TS3NJKN3RNXVRIO765FKZJXPXLEFKH2N2TK5W", VEILPASS_SOURCE_ACCOUNT: "GDVP7QVOCQ4L4CDNXVWD53ATXGYDXTDOYVFPJ3UA5OTWJW7XGXSNFXRJ", SESSION_HOURS: "12",
    },
    experimental: { disableExperimentalWarning: true, disableDevRegistry: true, watch: false },
  });
  const origin = `http://127.0.0.1:${worker.port}`;

  /** A request like the site's own page would send it. */
  async function call(method: string, path: string, { body, cookie, from = origin, visitor }: { body?: unknown; cookie?: string; from?: string; visitor?: string } = {}) {
    const response = await fetch(`${origin}${path}`, {
      method,
      headers: { Origin: from, ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(cookie ? { Cookie: cookie } : {}), ...(visitor ? { "CF-Connecting-IP": visitor } : {}) },
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, text, json: text ? JSON.parse(text) : null };
  }

  let visitors = 0;
  /** A new visitor each time, so the tests don't run into the per-visitor limit by accident. */
  const challenge = async (): Promise<ChallengeResponse> => (await call("POST", "/api/challenges", { body: { gateId: "premium-holder" }, visitor: `10.0.0.${(visitors += 1)}` })).json;
  const newPass = (options?: { epoch?: number; secret?: string }) => prover.newPass(options) as Promise<Pass>;
  const prove = (pass: Pass, question: ChallengeResponse) => prover.prove(pass, question) as Promise<ProofResult>;
  /** The gate's owner publishes a list that holds this pass. */
  const publish = (pass: Pass) => { stellar.gate.root = pass.root; stellar.gate.epoch = pass.epoch; };

  async function logIn(pass: Pass) {
    publish(pass);
    const answer = await call("POST", "/api/verify", { body: await prove(pass, await challenge()) });
    if (answer.status !== 200) throw new Error(`Login failed: ${answer.text}`);
    return { cookie: answer.headers.get("set-cookie")!.split(";")[0]!, privateId: answer.json.privateAppId as string };
  }

  async function quickLogin() {
    const { token, privateId } = await (await fetch(`${origin}/test/quick-login`)).json() as { token: string; privateId: string };
    return { cookie: `nyampe=${token}`, privateId };
  }

  return {
    origin, call, challenge, newPass, prove, publish, logIn, quickLogin, gate: stellar.gate,
    letTimePass: (ms: number) => fetch(`${origin}/test/let-time-pass?ms=${ms}`),
    stored: async () => (await fetch(`${origin}/test/stored`)).text(),
    stop: async () => { await worker.stop(); await stellar.close(); await prover.close(); },
  };
}
