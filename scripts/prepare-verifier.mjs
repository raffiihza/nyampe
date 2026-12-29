/**
 * Puts the proof checker where the Worker can import it: worker/proof/generated/barretenberg.wasm.
 *
 * Why this step exists: @aztec/bb.js ships its WebAssembly as text inside a JavaScript file and compiles it while the
 * program runs. Cloudflare Workers refuse to compile WebAssembly at run time; it has to be a file in the upload.
 * So this script takes the same bytes out of the npm package once, before the build, and checks them against a
 * pinned hash. Nothing in the file is changed.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const PACKAGE = new URL("../node_modules/@aztec/bb.js/", import.meta.url);
const OUT = new URL("../worker/proof/generated/", import.meta.url);
/** The one-thread build of @aztec/bb.js 5.0.0-nightly.20260522, the version that VeilPass pins. */
const WASM_SHA256 = "f69103631eb9f24320c17b3287e3c438dd165cae836e1e85f27a638cc21afb9b";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
function requireHash(name, bytes, expected) {
  if (sha256(bytes) !== expected) throw new Error(`${name} does not match its pinned SHA-256. Do not deploy this build.`);
}

const manifest = JSON.parse(await readFile(new URL("../worker/proof/manifest.json", import.meta.url), "utf8"));
const { version } = JSON.parse(await readFile(new URL("package.json", PACKAGE), "utf8"));
if (version !== manifest.barretenberg) throw new Error(`@aztec/bb.js is ${version}, but the pinned key needs ${manifest.barretenberg}`);

const source = await readFile(new URL("dest/browser/barretenberg_wasm/fetch_code/browser/barretenberg.js", PACKAGE), "latin1");
const packed = /base64,([A-Za-z0-9+/=]+)/.exec(source)?.[1];
if (!packed) throw new Error("Could not find the WebAssembly inside @aztec/bb.js");
const wasm = gunzipSync(Buffer.from(packed, "base64"));
requireHash("The WebAssembly", wasm, WASM_SHA256);

const key = await readFile(new URL("../worker/proof/veilpass_membership.vk", import.meta.url));
requireHash("The verification key", key, manifest.verificationKeySha256);

await mkdir(OUT, { recursive: true });
await writeFile(new URL("barretenberg.wasm", OUT), wasm);
// Same bytes, with an ending that both Vite and Wrangler import as plain data.
await writeFile(new URL("membership-key.bin", OUT), key);
console.log(`Proof checker ready (${(wasm.length / 1e6).toFixed(1)} MB, hashes match).`);
