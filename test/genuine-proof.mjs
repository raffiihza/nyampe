/**
 * Makes a proof with the real public setup and checks it with the exact files that get deployed.
 * It downloads about 4 MB from Aztec, the makers of the proof library, so it needs the network.
 *
 *   npm run test:genuine                 the real thing
 *   npm run test:genuine -- --offline    the same steps with the tests' own setup, to try the script itself
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

import { makeProver } from "./setup/prover.mjs";

const offline = process.argv.includes("--offline");
const read = (path) => readFile(new URL(path, import.meta.url));

const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL("../worker/proof/verify-proof.ts", import.meta.url))], bundle: true, format: "esm", platform: "node", write: false, logLevel: "error" });
const { SETUP_POINT, verifyProof } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
const files = offline
  ? { wasm: await read("setup/generated/test-only-barretenberg.wasm"), verificationKey: await read("setup/generated/test-only-key.bin"), setupPoint: new Uint8Array(await read("setup/generated/g2.bin")) }
  : { wasm: await read("../worker/proof/generated/barretenberg.wasm"), verificationKey: await read("../worker/proof/generated/membership-key.bin"), setupPoint: SETUP_POINT };
files.wasm = await WebAssembly.compile(files.wasm);

const prover = await makeProver(offline ? "test" : "genuine");
const challenge = { challengeId: "genuine", challenge: Buffer.alloc(32, 7).toString("base64url"), origin: "https://nyampe.example", gateId: "premium-holder", expiresAt: new Date(Date.now() + 300_000).toISOString() };
const proof = await prover.prove(await prover.newPass(), challenge);
await prover.close();

const started = performance.now();
const accepted = await verifyProof(proof, files);
const took = performance.now() - started;
const forged = await verifyProof({ ...proof, publicInputs: { ...proof.publicInputs, origin: "https://other.example" } }, files);
console.log(`Setup: ${offline ? "the tests' own" : "real"}. Good proof accepted: ${accepted} (${took.toFixed(0)} ms). Changed proof refused: ${!forged}.`);
process.exit(accepted && !forged ? 0 : 1);
