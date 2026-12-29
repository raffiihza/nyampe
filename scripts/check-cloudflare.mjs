/**
 * Runs in GitHub Actions right before a deploy. It turns the usual first-time problems into plain sentences.
 * It prints neither the token nor the account ID.
 */
import { appendFileSync, readFileSync } from "node:fs";

const { CLOUDFLARE_API_TOKEN: token = "", CLOUDFLARE_ACCOUNT_ID: account = "", GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
const api = process.env.CLOUDFLARE_API_BASE_URL ?? "https://api.cloudflare.com/client/v4";

const output = (name, value) => { if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `${name}=${value}\n`); };
/** Shows a message in the log, on the run's page and in its summary. */
function say(kind, title, text) {
  console.log(`::${kind} title=${title}::${text}`);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `**${title}.** ${text}\n`);
}
function stop(title, text) {
  say("error", title, text);
  process.exit(1);
}

const missing = Object.entries({ CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account }).filter(([, value]) => !value).map(([name]) => name);
if (missing.length > 0) {
  // Not an error. The code is fine and tested, it just isn't connected to a Cloudflare account yet.
  output("ready", "no");
  say("notice", "Not online yet", `The tests passed, and nothing was deployed. To put the app online, add ${missing.join(" and ")} under Settings, Secrets and variables, Actions. The steps are in docs/DEPLOY.md.`);
  process.exit(0);
}
if (/\s/.test(token)) stop("Check CLOUDFLARE_API_TOKEN", "There is a space or a line break in it. Save it again with only the token.");
if (!/^[0-9a-f]{32}$/.test(account)) stop("Check CLOUDFLARE_ACCOUNT_ID", "An account ID has 32 characters, only 0 to 9 and a to f. Copy it from Account Details on Cloudflare's Workers & Pages page.");

const response = await fetch(`${api}/accounts/${account}/workers/subdomain`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
const answer = await response?.json().catch(() => null);
const code = answer?.errors?.[0]?.code;

if (code === 10007) stop("Choose your workers.dev name first", "This Cloudflare account has no workers.dev address yet. Open Workers & Pages in Cloudflare, set the name next to Your subdomain, then run this again.");
if ([400, 401, 403, 404].includes(response?.status)) stop("Cloudflare refused the token", `It may be mistyped or expired, belong to another account than the account ID, or lack the permission Workers Scripts: Edit. (Cloudflare's code: ${Number(code) || response.status})`);
if (!answer?.result?.subdomain) stop("Cloudflare didn't answer as expected", `Try again in a few minutes. (HTTP ${response?.status ?? "no answer"})`);

const [, name] = /"name":\s*"([^"]+)"/.exec(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
output("ready", "yes");
output("address", `https://${name}.${answer.result.subdomain}.workers.dev`);
console.log("The token and the account work.");
