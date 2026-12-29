import { Account, Contract, TransactionBuilder, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";
import type { GatePolicy } from "@veilpass/server";

import type { Settings } from "./settings";

/**
 * Asks the VeilPass contract on Stellar for the gate's current list of valid passes.
 *
 * The contract doesn't hold the list itself, only its fingerprint (the "root"). A pass that was taken back is no
 * longer under the newest root. This is a dry run of a transaction: nothing is signed, sent or paid.
 * It throws when Stellar can't be read, and the login then stops. It never lets someone in without the check.
 */
export async function readGate(settings: Settings): Promise<GatePolicy> {
  const { network, contractId, sourceAccount, gateId } = settings;
  const server = new rpc.Server(network.rpcUrl, { timeout: 8_000, allowHttp: network.rpcUrl.startsWith("http://127.0.0.1:") });
  // A server for the wrong network would also answer, and Testnet passes would then open a Mainnet app.
  const { passphrase } = await server.getNetwork();
  if (passphrase !== network.passphrase) throw new Error(`STELLAR_RPC_URL does not serve Stellar ${network.label}`);

  const question = new TransactionBuilder(new Account(sourceAccount, "0"), { fee: "100", networkPassphrase: network.passphrase })
    .addOperation(new Contract(contractId).call("get_gate", nativeToScVal(gateId)))
    .setTimeout(30)
    .build();
  const answer = await server.simulateTransaction(question);
  if (rpc.Api.isSimulationError(answer) || !answer.result) throw new Error("The gate could not be read");
  const gate = scValToNative(answer.result.retval) as { epoch: number; owner: string; credential_root: Uint8Array };
  return { active: true, epoch: gate.epoch, owner: gate.owner, credentialRoot: Array.from(gate.credential_root, (byte) => byte.toString(16).padStart(2, "0")).join("") };
}
