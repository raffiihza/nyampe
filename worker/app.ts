import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";

import type { Added, AppConfig, Board, MyReport, Problem, Session } from "../shared/api";
import { reportSchema } from "../shared/report";
import { readSettings, type Env } from "./settings";

type App = { Bindings: Env };

/** A proof is about 20 KB as text. Everything else is far smaller. */
const MAX_BODY = 64 * 1_024;

const desk = (env: Env) => env.LOGIN_DESK.getByName("main");
const book = (env: Env) => env.REPORT_BOOK.getByName("main");

/**
 * The address of this site, which every proof is tied to. It comes from the request's own URL: Cloudflare only sends
 * a Worker requests for the addresses that belong to it, so nobody can put another site's name here.
 */
const siteOrigin = (c: Context<App>) => new URL(c.req.url).origin;

function problem(c: Context<App>, status: 400 | 401 | 403 | 404 | 413 | 429 | 500 | 503, error: string) {
  return c.json<Problem>({ ok: false, error, requestId: crypto.randomUUID() }, status);
}

/** Browsers accept a __Host- cookie only over HTTPS and only for this exact site. Plain http is for localhost. */
const cookieFor = (c: Context<App>) => (siteOrigin(c).startsWith("https:") ? { name: "__Host-nyampe", secure: true } : { name: "nyampe", secure: false });

async function whoIsThis(c: Context<App>) {
  const token = getCookie(c, cookieFor(c).name);
  return token ? desk(c.env).readSession(token) : null;
}

export const app = new Hono<App>().basePath("/api");

app.use(async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});

/** Only this site's own pages may change anything. Another site's form or script sends its own Origin. */
app.use(async (c, next) => {
  if (c.req.method !== "GET" && c.req.header("Origin") !== siteOrigin(c)) return problem(c, 403, "ORIGIN_MISMATCH");
  return next();
});
app.use(bodyLimit({ maxSize: MAX_BODY, onError: (c) => problem(c as Context<App>, 413, "TOO_LARGE") }));

app.get("/config", (c) => {
  const { network, loginOrigin, gateId } = readSettings(c.env);
  return c.json<AppConfig>({ network: network.label, loginOrigin, gateId });
});

// The next two paths and their answers are fixed by @veilpass/sdk, which calls them from the page.
app.post("/challenges", async (c) => {
  const body = z.object({ gateId: z.string() }).safeParse(await c.req.json().catch(() => null));
  if (body.data?.gateId !== readSettings(c.env).gateId) return problem(c, 400, "GATE_MISMATCH");
  const challenge = await desk(c.env).issueChallenge(siteOrigin(c), c.req.header("CF-Connecting-IP") ?? "local");
  return challenge ? c.json(challenge, 201) : problem(c, 429, "RATE_LIMITED");
});

app.post("/verify", async (c) => {
  const { result, session } = await desk(c.env).verify(await c.req.json().catch(() => null), siteOrigin(c));
  if (!result.ok) return c.json(result, result.error === "SERVICE_UNAVAILABLE" ? 503 : result.error === "ORIGIN_MISMATCH" ? 403 : 400);
  if (session) {
    const { name, secure } = cookieFor(c);
    setCookie(c, name, session.token, { httpOnly: true, sameSite: "Lax", secure, path: "/", maxAge: Math.floor((session.expiresAt - Date.now()) / 1_000) });
  }
  return c.json(result);
});

app.get("/session", async (c) => {
  const visitor = await whoIsThis(c);
  return c.json<Session>(visitor ? { authenticated: true, privateId: visitor.privateId, expiresAt: new Date(visitor.expiresAt).toISOString() } : { authenticated: false });
});

app.delete("/session", async (c) => {
  const { name, secure } = cookieFor(c);
  const token = getCookie(c, name);
  if (token) await desk(c.env).endSession(token);
  deleteCookie(c, name, { path: "/", secure });
  return c.body(null, 204);
});

app.get("/board", async (c) => c.json<Board>({ routes: await book(c.env).board() }));

app.get("/reports/mine", async (c) => {
  const visitor = await whoIsThis(c);
  return visitor ? c.json<MyReport[]>(await book(c.env).mine(visitor.privateId)) : problem(c, 401, "LOG_IN_FIRST");
});

app.post("/reports", async (c) => {
  const visitor = await whoIsThis(c);
  if (!visitor) return problem(c, 401, "LOG_IN_FIRST");
  const report = reportSchema.safeParse(await c.req.json().catch(() => null));
  if (!report.success) return problem(c, 400, "REPORT_INVALID");
  const added = await book(c.env).add(visitor.privateId, report.data);
  if (!added.ok) return problem(c, added.error === "TOO_MANY_TODAY" ? 429 : 400, added.error);
  return c.json<Added>({ id: added.id, receipt: added.receipt }, 201);
});

app.delete("/reports/mine", async (c) => {
  const visitor = await whoIsThis(c);
  if (!visitor) return problem(c, 401, "LOG_IN_FIRST");
  return c.json({ removed: await book(c.env).removeAll(visitor.privateId) });
});

app.delete("/reports/mine/:id", async (c) => {
  const visitor = await whoIsThis(c);
  if (!visitor) return problem(c, 401, "LOG_IN_FIRST");
  return (await book(c.env).remove(visitor.privateId, c.req.param("id"))) ? c.body(null, 204) : problem(c, 404, "REPORT_NOT_FOUND");
});

app.post("/reports/remove-with-receipt", async (c) => {
  const body = z.object({ receipt: z.string().max(64) }).safeParse(await c.req.json().catch(() => null));
  return body.success && (await book(c.env).removeWithReceipt(body.data.receipt)) ? c.body(null, 204) : problem(c, 404, "REPORT_NOT_FOUND");
});

app.notFound((c) => problem(c, 404, "NOT_FOUND"));

app.onError((error, c) => {
  console.error(JSON.stringify({ event: "request_failed", path: new URL(c.req.url).pathname, reason: error.message }));
  return problem(c, 500, "SERVICE_UNAVAILABLE");
});
