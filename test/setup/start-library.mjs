/** Starts the Worker's own WebAssembly loader inside Node, so the tests use the same loader as the app. */
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

export async function startForTests(wasmBytes) {
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL("../../worker/proof/verify-proof.ts", import.meta.url))], bundle: true, format: "esm", platform: "node", write: false, logLevel: "error" });
  const { Barretenberg } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
  // Making a proof takes far more memory than checking one.
  const library = await Barretenberg.start(await WebAssembly.compile(wasmBytes), 65_536);
  return (request) => library.callRaw(request);
}
