import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startApp } from "./start-app";

let site: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { site = await startApp(); }, 60_000);
afterAll(() => site?.stop());

const verify = (body: unknown, options = {}) => site.call("POST", "/api/verify", { body, ...options });

describe("logging in with a real proof", () => {
  it("lets a valid pass in and gives a cookie that scripts can't read", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const answer = await verify(await site.prove(pass, await site.challenge()));
    expect(answer.status).toBe(200);
    expect(answer.json).toMatchObject({ ok: true, eligible: true, gateId: "premium-holder", origin: site.origin });
    const cookie = answer.headers.get("set-cookie")!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const session = await site.call("GET", "/api/session", { cookie: cookie.split(";")[0] });
    expect(session.json).toMatchObject({ authenticated: true, privateId: answer.json.privateAppId });
    expect(site.gate.askedFor.at(-1)).toBe("get_gate(premium-holder)");
  });

  it("gives the same pass the same private ID, and another pass another one", async () => {
    const pass = await site.newPass();
    const first = await site.logIn(pass);
    const second = await site.logIn(pass);
    const other = await site.logIn(await site.newPass());
    expect(second.privateId).toBe(first.privateId);
    expect(second.cookie).not.toBe(first.cookie);
    expect(other.privateId).not.toBe(first.privateId);
  });

  it("accepts one proof once, also when it is sent twice at the same moment", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const proof = await site.prove(pass, await site.challenge());
    const answers = await Promise.all([verify(proof), verify(proof), verify(proof)]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 400, 400]);
    expect((await verify(proof)).json).toMatchObject({ ok: false, error: "CHALLENGE_SPENT" });
  });

  it("refuses a proof whose private ID was changed", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const proof = await site.prove(pass, await site.challenge());
    const forged = { ...proof, publicInputs: { ...proof.publicInputs, privateAppId: "ab".padStart(64, "0") } };
    expect((await verify(forged)).json).toMatchObject({ error: "PROOF_INVALID" });
    // The failed try did not use up the challenge.
    expect((await verify(proof)).status).toBe(200);
  });

  it("refuses a proof with one changed byte", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const proof = await site.prove(pass, await site.challenge());
    const bytes = Buffer.from(proof.proof, "base64");
    bytes[5_000]! ^= 1;
    expect((await verify({ ...proof, proof: bytes.toString("base64") })).json).toMatchObject({ error: "PROOF_INVALID" });
  });

  it("refuses a proof that was made for another site", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const question = await site.challenge();
    const proof = await site.prove(pass, { ...question, origin: "https://other.example" });
    expect(await verify(proof)).toMatchObject({ status: 403, json: { error: "ORIGIN_MISMATCH" } });
    // Pretending that it was made for this site breaks the proof itself.
    expect((await verify({ ...proof, publicInputs: { ...proof.publicInputs, origin: site.origin } })).json).toMatchObject({ error: "PROOF_INVALID" });
  });

  it("refuses a pass that the gate no longer lists", async () => {
    const pass = await site.newPass();
    const proof = await site.prove(pass, await site.challenge());
    site.publish(await site.newPass());
    expect((await verify(proof)).json).toMatchObject({ error: "PROOF_INVALID" });
    site.publish({ ...pass, epoch: 2 });
    expect((await verify(proof)).json).toMatchObject({ error: "STALE_EPOCH" });
  });

  it("refuses an old challenge", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const proof = await site.prove(pass, await site.challenge());
    await site.letTimePass(5 * 60_000 + 2_000);
    expect((await verify(proof)).status).toBe(400);
  });
});

describe("when something is wrong", () => {
  it("lets nobody in while Stellar can't be read, or when the server is for another network", async () => {
    const pass = await site.newPass();
    site.publish(pass);
    const proof = await site.prove(pass, await site.challenge());
    site.gate.broken = true;
    expect(await verify(proof)).toMatchObject({ status: 503, json: { error: "SERVICE_UNAVAILABLE" } });
    site.gate.broken = false;
    const right = site.gate.passphrase;
    site.gate.passphrase = "Public Global Stellar Network ; September 2015";
    expect((await verify(proof)).status).toBe(503);
    site.gate.passphrase = right;
    expect((await verify(proof)).status).toBe(200);
  });

  it("refuses requests from other sites, unknown gates and nonsense", async () => {
    expect((await site.call("POST", "/api/challenges", { body: { gateId: "premium-holder" }, from: "https://evil.example" })).status).toBe(403);
    expect((await site.call("POST", "/api/challenges", { body: { gateId: "other" } })).json).toMatchObject({ error: "GATE_MISMATCH" });
    expect((await verify("not json")).status).toBe(400);
    expect((await verify({ hello: 1 })).json).toMatchObject({ error: "PROOF_INVALID" });
    expect((await verify("x".repeat(70_000))).status).toBe(413);
    expect((await site.call("GET", "/api/nothing")).status).toBe(404);
  });

  it("slows down one visitor without stopping the others", async () => {
    const ask = (visitor: string) => site.call("POST", "/api/challenges", { body: { gateId: "premium-holder" }, visitor });
    const statuses = (await Promise.all(Array.from({ length: 24 }, () => ask("10.9.9.9")))).map((answer) => answer.status);
    expect(statuses).toContain(429);
    expect((await ask("10.9.9.10")).status).toBe(201);
  });
});

describe("sessions", () => {
  it("end at log out, for copied cookies too", async () => {
    const { cookie } = await site.logIn(await site.newPass());
    expect((await site.call("DELETE", "/api/session", { cookie })).status).toBe(204);
    expect((await site.call("GET", "/api/session", { cookie })).json).toEqual({ authenticated: false });
  });

  it("end by themselves after 12 hours", async () => {
    const { cookie } = await site.logIn(await site.newPass());
    await site.letTimePass(12 * 3_600_000 + 1_000);
    expect((await site.call("GET", "/api/session", { cookie })).json).toEqual({ authenticated: false });
  });

  it("are stored without the cookie's value and without a wallet address or network address", async () => {
    const { cookie } = await site.logIn(await site.newPass());
    const stored = await site.stored();
    expect(stored).not.toContain(cookie.split("=")[1]);
    expect(stored).not.toMatch(/\bG[A-Z2-7]{55}\b/);
    expect(stored).not.toContain("10.0.0.");
  });
});
