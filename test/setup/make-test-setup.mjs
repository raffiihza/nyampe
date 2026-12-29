/** Makes a proof setup for the tests only. See README.md in this folder. It runs once and keeps its result. */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { bn254 } from "@noble/curves/bn254.js";
import { normalizeZ } from "@noble/curves/abstract/curve.js";

/** How many points the prover needs for VeilPass's circuit. */
export const POINTS = 2 ** 15 + 64;
const ORDER = bn254.fields.Fr.ORDER;
/** Not secret at all. That is the difference from the real setup. */
const TEST_SECRET = BigInt(`0x${createHash("sha256").update("nyampe test setup, not for real use").digest("hex")}`) % ORDER;
const OUT = new URL("./generated/", import.meta.url);

const G1 = bn254.G1.Point;
const number32 = (value) => Buffer.from(value.toString(16).padStart(64, "0"), "hex");

/** Points number start to end: the curve's generator times secret^0, secret^1, secret^2 and so on. */
function points(start, end) {
  G1.BASE.precompute(12);
  const list = [];
  let power = bn254.fields.Fr.pow(TEST_SECRET, BigInt(start));
  for (let index = start; index < end; index += 1) {
    list.push(G1.BASE.multiply(power));
    power = (power * TEST_SECRET) % ORDER;
  }
  return Buffer.concat(normalizeZ(G1, list).map((point) => { const { x, y } = point.toAffine(); return Buffer.concat([number32(x), number32(y)]); }));
}

if (!isMainThread) {
  parentPort.postMessage(points(workerData.start, workerData.end));
} else if (existsSync(new URL("done", OUT))) {
  console.log("Test setup already there.");
} else {
  const threads = Math.max(1, Math.min(availableParallelism(), 8));
  const step = Math.ceil(POINTS / threads);
  const parts = await Promise.all(Array.from({ length: threads }, (_, index) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { start: index * step, end: Math.min(POINTS, (index + 1) * step) } });
    worker.once("message", (bytes) => resolve(Buffer.from(bytes)));
    worker.once("error", reject);
  })));
  const g1 = Buffer.concat(parts);
  const { x, y } = bn254.G2.Point.BASE.multiply(TEST_SECRET).toAffine();
  const g2 = Buffer.concat([x.c0, x.c1, y.c0, y.c1].map(number32));

  // The checker compares the setup with three fixed values that sit side by side: a hash of the second-group point,
  // then the x and y of point number 1. Swap those 96 bytes in a copy.
  const wasm = await readFile(new URL("../../worker/proof/generated/barretenberg.wasm", import.meta.url));
  const REAL_G2 = Buffer.from("0118c4d5b837bcc2bc89b5b398b5974e9f5944073b32078b7e231fec938883b0260e01b251f6f1c7e7ff4e580791dee8ea51d87a358e038b4efe30fac09383c122febda3c0c0632a56475b4214e5615e11e6dd3f96e6cea2854a87d4dacc5e5504fc6369f7110fe3d25156c1bb9a72859cf2a04641f99ba4ee413c80da6a5fe4", "hex");
  const sha256 = (bytes) => createHash("sha256").update(bytes).digest();
  const at = wasm.indexOf(sha256(REAL_G2));
  if (at < 0) throw new Error("The proof checker changed, so the test setup no longer fits it");
  sha256(g2).copy(wasm, at);
  g1.copy(wasm, at + 32, 64, 128);

  await mkdir(OUT, { recursive: true });
  await writeFile(new URL("g1.bin", OUT), g1);
  await writeFile(new URL("g2.bin", OUT), g2);
  await writeFile(new URL("test-only-barretenberg.wasm", OUT), wasm);

  // The verification key depends on the setup too, so make the one that belongs to this setup.
  const { makeProver } = await import("./prover.mjs");
  const prover = await makeProver("test");
  await writeFile(new URL("test-only-key.bin", OUT), await prover.verificationKey());
  await writeFile(new URL("done", OUT), "");
  console.log("Test setup made.");
}
