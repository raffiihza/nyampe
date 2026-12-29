import { execFile } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, it } from "vitest";

const TOKEN = "cfat_a-made-up-token";
const ACCOUNT = "0123456789abcdef0123456789abcdef";
const SCRIPT = fileURLToPath(new URL("../../scripts/check-cloudflare.mjs", import.meta.url));

let reply: { status: number; body: unknown };
let asked: string[] = [];
const cloudflare = createServer((request, response) => {
  asked.push(`${request.method} ${request.url} ${request.headers.authorization}`);
  response.writeHead(reply.status, { "Content-Type": "application/json" }).end(JSON.stringify(reply.body));
});
beforeAll(() => new Promise<void>((resolve) => { cloudflare.listen(0, "127.0.0.1", resolve); }));
afterAll(() => new Promise((resolve) => { cloudflare.close(resolve); }));

async function check(secrets: { token?: string; account?: string }) {
  asked = [];
  const folder = await mkdtemp(join(tmpdir(), "nyampe-"));
  const [outputs, summary] = [join(folder, "outputs"), join(folder, "summary")];
  await Promise.all([writeFile(outputs, ""), writeFile(summary, "")]);
  const env = { PATH: process.env.PATH, CLOUDFLARE_API_TOKEN: secrets.token ?? "", CLOUDFLARE_ACCOUNT_ID: secrets.account ?? "", GITHUB_OUTPUT: outputs, GITHUB_STEP_SUMMARY: summary, CLOUDFLARE_API_BASE_URL: `http://127.0.0.1:${(cloudflare.address() as AddressInfo).port}/client/v4` };
  const { failed, log } = await new Promise<{ failed: boolean; log: string }>((resolve) => {
    execFile(process.execPath, [SCRIPT], { env }, (error, stdout, stderr) => resolve({ failed: error !== null, log: stdout + stderr }));
  });
  const everything = log + await readFile(outputs, "utf8") + await readFile(summary, "utf8");
  if (secrets.token) expect(everything).not.toContain(secrets.token);
  if (secrets.account) expect(everything).not.toContain(secrets.account);
  return { failed, log, outputs: await readFile(outputs, "utf8") };
}
const no = (status: number, code: number) => ({ status, body: { success: false, errors: [{ code, message: "no" }], result: null } });

it("ends quietly, without an error, while the secrets are missing", async () => {
  const none = await check({});
  expect(none).toMatchObject({ failed: false, outputs: "ready=no\n" });
  expect(none.log).toMatch(/^::notice title=Not online yet::.*CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID/);
  expect((await check({ token: TOKEN })).log).toMatch(/add CLOUDFLARE_ACCOUNT_ID under/);
  expect(asked).toEqual([]);
});

it("gives the address when the token and the account fit", async () => {
  reply = { status: 200, body: { success: true, errors: [], result: { subdomain: "someone" } } };
  expect(await check({ token: TOKEN, account: ACCOUNT })).toMatchObject({ failed: false, outputs: "ready=yes\naddress=https://nyampe.someone.workers.dev\n" });
  expect(asked).toEqual([`GET /client/v4/accounts/${ACCOUNT}/workers/subdomain Bearer ${TOKEN}`]);
});

it("explains each usual mistake", async () => {
  expect(await check({ token: `${TOKEN} \n`, account: ACCOUNT })).toMatchObject({ failed: true, log: expect.stringContaining("space or a line break") });
  expect(await check({ token: TOKEN, account: "me@example.com" })).toMatchObject({ failed: true, log: expect.stringContaining("32 characters") });
  expect(asked).toEqual([]);
  reply = no(403, 10000);
  expect(await check({ token: TOKEN, account: ACCOUNT })).toMatchObject({ failed: true, outputs: "", log: expect.stringContaining("Cloudflare refused the token") });
  reply = no(404, 10007);
  expect(await check({ token: TOKEN, account: ACCOUNT })).toMatchObject({ failed: true, log: expect.stringContaining("Choose your workers.dev name first") });
  reply = { status: 502, body: "bad gateway" };
  expect(await check({ token: TOKEN, account: ACCOUNT })).toMatchObject({ failed: true, log: expect.stringContaining("HTTP 502") });
});
