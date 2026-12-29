import { afterAll, beforeAll, expect, it } from "vitest";

import { startApp } from "./start-app";

let site: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { site = await startApp({ asDeployed: true }); }, 60_000);
afterAll(() => site?.stop());

it("reads and refuses a proof that was made with the tests' own setup", async () => {
  const pass = await site.newPass();
  site.publish(pass);
  const answer = await site.call("POST", "/api/verify", { body: await site.prove(pass, await site.challenge()) });
  expect(answer).toMatchObject({ status: 400, json: { error: "PROOF_INVALID" } });
});

it("gives the page its settings and serves the page with a strict security policy", async () => {
  expect((await site.call("GET", "/api/config")).json).toEqual({ network: "Testnet", loginOrigin: "https://login-testnet.veilpass.dev", gateId: "premium-holder" });
  const page = await fetch(site.origin);
  expect(page.status).toBe(200);
  expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
  expect(await page.text()).toContain("<title>Nyampe");
});
