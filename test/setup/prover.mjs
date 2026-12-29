/**
 * Plays the part of a visitor's browser after enrollment: it holds a pass and turns a site's challenge into a proof.
 * In real life VeilPass's login window does this. The steps follow packages/proof/src/noir.ts in the VeilPass
 * repository (MIT, Copyright (c) 2026 Irham Tri Ahmadi), and the circuit file is VeilPass's own.
 */
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Barretenberg, BackendType, UltraHonkBackend } from "@aztec/bb.js";
import { Noir } from "@noir-lang/noir_js";
import { base64urlToBytes, fieldHexFromBytes, fieldHexToNoir, hashBytesToFieldHex, hashTextToFieldHex, randomFieldHex, u64ToFieldHex } from "@veilpass/shared";

const file = (name) => readFile(new URL(name, import.meta.url));
const bytes = (hex) => Uint8Array.from(Buffer.from(hex, "hex"));
const label = (text) => Buffer.from(text).toString("hex").padStart(64, "0");
const seconds = (isoTime) => Math.floor(Date.parse(isoTime) / 1_000);
const EMPTY = "00".repeat(32);
const LEVELS = 16;

/** Sends commands to a WebAssembly copy with its own memory. Only the tests use this path. */
async function testLibrary() {
  const { startForTests } = await import("./start-library.mjs");
  const library = await startForTests(await file("generated/test-only-barretenberg.wasm"));
  const api = new Barretenberg({ call: async (request) => library(request), destroy: async () => undefined }, {});
  const pointsBuf = new Uint8Array(await file("generated/g1.bin"));
  await api.srsInitSrs({ pointsBuf, numPoints: pointsBuf.length / 64, g2Point: new Uint8Array(await file("generated/g2.bin")) });
  return api;
}

/** The real setup, downloaded from Aztec by the library itself. */
const genuineLibrary = () => Barretenberg.new({ backend: BackendType.Wasm, srsSize: 2 ** 17 });

export async function makeProver(kind) {
  const api = kind === "test" ? await testLibrary() : await genuineLibrary();
  const circuit = JSON.parse(await file("veilpass_membership.json"));
  const noir = new Noir(circuit);
  await noir.init();
  const backend = new UltraHonkBackend(circuit.bytecode, api);
  const poseidon = async (...values) => fieldHexFromBytes((await api.poseidon2Hash({ inputs: values.map(bytes) })).hash);
  const pedersen = async (...values) => fieldHexFromBytes((await api.pedersenHash({ inputs: values.map(bytes), hashIndex: 0 })).hash);
  const random = () => randomFieldHex(new Uint8Array(randomBytes(32)));

  return {
    /** One pass in an otherwise empty list. `root` is the fingerprint that the gate contract would publish. */
    async newPass({ gateId = "premium-holder", epoch = 1, secret = random() } = {}) {
      const pass = { gateId, epoch, secret, salt: random(), nonce: random(), revocation: random(), expires: Math.floor(Date.now() / 1_000) + 30 * 86_400 };
      const gateHash = await hashTextToFieldHex(`veilpass:gate:${gateId}`);
      const commitment = await poseidon(label("veilpass-commitment"), pass.secret, pass.salt);
      let root = await pedersen(commitment, gateHash, u64ToFieldHex(epoch), u64ToFieldHex(pass.expires), pass.nonce, pass.revocation);
      for (let level = 0; level < LEVELS; level += 1) root = await pedersen(root, EMPTY);
      return { ...pass, root };
    },

    async prove(pass, challenge) {
      const gateHash = await hashTextToFieldHex(`veilpass:gate:${pass.gateId}`);
      const originHash = await hashTextToFieldHex(`veilpass:origin:${challenge.origin}`);
      const challengeHash = await hashBytesToFieldHex(base64urlToBytes(challenge.challenge));
      const privateAppId = await poseidon(label("veilpass-app-id"), pass.secret, gateHash, originHash);
      const loginNullifier = await poseidon(label("veilpass-nullifier"), pass.secret, challengeHash, originHash);
      const proofCreatedAt = new Date(Math.floor(Date.now() / 1_000) * 1_000).toISOString();
      const { witness } = await noir.execute({
        subject_secret: fieldHexToNoir(pass.secret),
        credential_salt: fieldHexToNoir(pass.salt),
        credential_expiry: pass.expires,
        leaf_nonce: fieldHexToNoir(pass.nonce),
        merkle_path: Array(LEVELS).fill("0x0"),
        path_is_right: Array(LEVELS).fill(false),
        revocation_hash: fieldHexToNoir(pass.revocation),
        credential_root: fieldHexToNoir(pass.root),
        gate_id_hash: fieldHexToNoir(gateHash),
        epoch: pass.epoch,
        normalized_origin_hash: fieldHexToNoir(originHash),
        challenge_hash: fieldHexToNoir(challengeHash),
        proof_expiry: seconds(challenge.expiresAt),
        current_time: seconds(proofCreatedAt),
        private_app_id: fieldHexToNoir(privateAppId),
        login_nullifier: fieldHexToNoir(loginNullifier),
      });
      const { proof } = await backend.generateProof(witness);
      return {
        challengeId: challenge.challengeId,
        proof: Buffer.from(proof).toString("base64"),
        publicInputs: { gateId: pass.gateId, epoch: pass.epoch, origin: challenge.origin, challengeHash, credentialRoot: pass.root, privateAppId, loginNullifier, proofCreatedAt, proofExpiresAt: challenge.expiresAt },
      };
    },

    verificationKey: () => backend.getVerificationKey(),
    close: () => api.destroy(),
  };
}
