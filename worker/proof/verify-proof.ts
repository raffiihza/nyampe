import { canonicalFieldHex, hashTextToFieldHex, u64ToFieldHex, type ProofResult } from "@veilpass/shared";
import { Decoder, Encoder } from "msgpackr";

/** The three fixed files a proof is checked against. Tests pass their own set. */
export type VerifierFiles = {
  /** Barretenberg, the proof system's own library, compiled to WebAssembly. */
  wasm: WebAssembly.Module;
  /** Belongs to VeilPass's circuit. A proof made for any other circuit fails against it. */
  verificationKey: ArrayBuffer;
  /** One point of the public setup that everyone who uses this proof system shares. */
  setupPoint: Uint8Array;
};

export const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

/** The same constant as in VeilPass's host starter. The library refuses any other point. */
export const SETUP_POINT = hexToBytes(
  "0118c4d5b837bcc2bc89b5b398b5974e9f5944073b32078b7e231fec938883b0260e01b251f6f1c7e7ff4e580791dee8ea51d87a358e038b4efe30fac09383c1"
  + "22febda3c0c0632a56475b4214e5615e11e6dd3f96e6cea2854a87d4dacc5e5504fc6369f7110fe3d25156c1bb9a72859cf2a04641f99ba4ee413c80da6a5fe4",
);

/** The starting point (1, 2) of the curve, as two 32-byte numbers. */
const GENERATOR = new Uint8Array(64);
GENERATOR[31] = 1;
GENERATOR[63] = 2;

const PAGE = 65_536;
const START_PAGES = 35;
/** 64 MB. A check needs about 3 MB, and a Worker may use 128 MB in total. */
const MAX_PAGES = 1_024;
const REPLY_BYTES = 1_024;

type Exports = {
  _initialize(): void;
  bbmalloc(size: number): number;
  bbfree(pointer: number): void;
  bbapi(input: number, inputLength: number, output: number, outputLength: number): void;
};

/**
 * A small stand-in for the loader in @aztec/bb.js, which can't run in a Worker (see scripts/prepare-verifier.mjs).
 * It starts the WebAssembly, sends it one command at a time and reads the answer. The maths is all inside the module.
 */
export class Barretenberg {
  private constructor(private readonly memory: WebAssembly.Memory, private readonly exports: Exports) {}

  static async start(wasm: WebAssembly.Module, maximum = MAX_PAGES): Promise<Barretenberg> {
    const memory = new WebAssembly.Memory({ initial: START_PAGES, maximum });
    const bytes = () => new Uint8Array(memory.buffer);
    const text = (pointer: number) => {
      const start = pointer >>> 0;
      const all = bytes();
      return new TextDecoder().decode(all.slice(start, all.indexOf(0, start)));
    };
    const instance = await WebAssembly.instantiate(wasm, {
      wasi_snapshot_preview1: {
        random_get: (pointer: number, length: number) => {
          // getRandomValues fills at most one page at a time.
          for (let done = 0; done < length; done += PAGE) crypto.getRandomValues(bytes().subarray((pointer >>> 0) + done, (pointer >>> 0) + Math.min(length, done + PAGE)));
        },
        clock_time_get: (_clock: number, _precision: bigint, pointer: number) => {
          new DataView(memory.buffer).setBigUint64(pointer >>> 0, BigInt(Date.now()) * 1_000_000n, true);
        },
        proc_exit: () => { throw new Error("The proof library stopped"); },
      },
      env: {
        memory,
        logstr: () => undefined,
        throw_or_abort_impl: (pointer: number) => { throw new Error(text(pointer)); },
      },
    });
    const exports = instance.exports as unknown as Exports;
    exports._initialize();
    return new Barretenberg(memory, exports);
  }

  /** Copies a request into the module's memory, runs it and copies the answer out. */
  callRaw(request: Uint8Array): Uint8Array {
    const { bbmalloc, bbfree, bbapi } = this.exports;
    const input = bbmalloc(request.length) >>> 0;
    // First 8 bytes: where the answer is and how long. The rest is room for a short answer.
    const output = bbmalloc(8 + REPLY_BYTES) >>> 0;
    new Uint8Array(this.memory.buffer).set(request, input);
    const before = new DataView(this.memory.buffer);
    before.setUint32(output, output + 8, true);
    before.setUint32(output + 4, REPLY_BYTES, true);
    bbapi(input, request.length, output, output + 4);
    const after = new DataView(this.memory.buffer);
    const pointer = after.getUint32(output, true);
    const answer = new Uint8Array(this.memory.buffer).slice(pointer, pointer + after.getUint32(output + 4, true));
    if (pointer !== output + 8) bbfree(pointer);
    bbfree(input);
    bbfree(output);
    return answer;
  }

  private command(name: string, fields: Record<string, unknown>): Record<string, unknown> {
    const [kind, answer] = decoder.decode(this.callRaw(encoder.encode([[name, fields]]))) as [string, Record<string, unknown>];
    if (kind !== `${name}Response`) throw new Error(typeof answer?.message === "string" ? answer.message : "Unexpected answer from the proof library");
    return answer;
  }

  loadSetup(setupPoint: Uint8Array): void {
    this.command("SrsInitSrs", { points_buf: GENERATOR, num_points: 1, g2_point: setupPoint });
  }

  verify(proof: Uint8Array, publicInputs: Uint8Array[], verificationKey: Uint8Array): boolean {
    const pieces: Uint8Array[] = [];
    for (let start = 0; start < proof.length; start += 32) pieces.push(proof.slice(start, start + 32));
    const answer = this.command("CircuitVerify", {
      verification_key: verificationKey,
      public_inputs: publicInputs,
      proof: pieces,
      settings: { ipa_accumulation: false, oracle_hash_type: "poseidon2", disable_zk: false, optimized_solidity_verifier: false },
    });
    return answer.verified === true;
  }
}

const encoder = new Encoder({ useRecords: false });
const decoder = new Decoder({ useRecords: false });
const seconds = (isoTime: string) => Math.floor(Date.parse(isoTime) / 1_000);

/**
 * The nine public values of a VeilPass proof, in the order that the circuit fixes. The proof is only valid together
 * with exactly these values, so changing the site, the challenge or the private ID afterwards breaks it.
 */
export async function publicInputsOf({ publicInputs: input }: ProofResult): Promise<Uint8Array[]> {
  return [
    input.credentialRoot,
    await hashTextToFieldHex(`veilpass:gate:${input.gateId}`),
    u64ToFieldHex(input.epoch),
    await hashTextToFieldHex(`veilpass:origin:${input.origin}`),
    input.challengeHash,
    u64ToFieldHex(seconds(input.proofExpiresAt)),
    u64ToFieldHex(seconds(input.proofCreatedAt)),
    input.privateAppId,
    input.loginNullifier,
  ].map((value) => hexToBytes(canonicalFieldHex(value)));
}

/** True only for a valid proof. A proof that can't be read counts as invalid. */
export async function verifyProof(result: ProofResult, files: VerifierFiles): Promise<boolean> {
  try {
    const proof = Uint8Array.from(atob(result.proof), (character) => character.charCodeAt(0));
    const publicInputs = await publicInputsOf(result);
    // A fresh copy each time, so one odd proof can't leave anything behind for the next login.
    const library = await Barretenberg.start(files.wasm);
    library.loadSetup(files.setupPoint);
    return library.verify(proof, publicInputs, new Uint8Array(files.verificationKey));
  } catch (error) {
    // Only the kind of error. Its message could repeat parts of the proof.
    console.error(JSON.stringify({ event: "proof_unreadable", kind: error instanceof Error ? error.name : "unknown" }));
    return false;
  }
}
