/** Reads VeilPass's gate from the real Stellar network, with the app's own code and settings. Needs the network. */
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { unstable_readConfig } from "wrangler";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const { outputFiles } = await build({
  stdin: { contents: 'export { readGate } from "./stellar-gate"; export { readSettings } from "./settings";', resolveDir: here("../worker") },
  bundle: true, format: "esm", platform: "node", write: false, logLevel: "error",
});
const { readGate, readSettings } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);

const settings = readSettings(unstable_readConfig({ config: here("../wrangler.jsonc") }).vars);
const gate = await readGate(settings);
const sound = gate.active && Number.isInteger(gate.epoch) && /^[0-9a-f]{64}$/.test(gate.credentialRoot);
console.log(`Stellar ${settings.network.label}, gate ${settings.gateId}: version ${gate.epoch}, list fingerprint ${gate.credentialRoot.slice(0, 12)}...`);
process.exit(sound ? 0 : 1);
