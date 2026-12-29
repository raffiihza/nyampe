import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Address, Networks, SorobanDataBuilder, TransactionBuilder, nativeToScVal, scValToNative, xdr, type Operation } from "@stellar/stellar-sdk";

const OWNER = "GDVP7QVOCQ4L4CDNXVWD53ATXGYDXTDOYVFPJ3UA5OTWJW7XGXSNFXRJ";

/**
 * Answers the two questions that the app asks Stellar, in the same format as a Stellar RPC server. The gate has the
 * same fields as the contract's GateState. It stands in for the real server because the tests run without a network.
 */
export async function startFakeStellar() {
  const gate = { root: "00".repeat(32), epoch: 1, passphrase: Networks.TESTNET as string, broken: false, askedFor: [] as string[] };
  const field = (name: string, value: xdr.ScVal) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(name), val: value });
  const state = () => xdr.ScVal.scvMap([
    field("credential_root", xdr.ScVal.scvBytes(Buffer.from(gate.root, "hex"))),
    field("epoch", xdr.ScVal.scvU32(gate.epoch)),
    field("owner", new Address(OWNER).toScVal()),
    field("policy_hash", xdr.ScVal.scvBytes(Buffer.alloc(32))),
    field("updated_at", nativeToScVal(1n, { type: "u64" })),
  ]);

  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { id, method, params } = JSON.parse(body);
    if (gate.broken) return void response.writeHead(500).end();
    let result: unknown;
    if (method === "getNetwork") result = { passphrase: gate.passphrase, protocolVersion: 25 };
    if (method === "simulateTransaction") {
      const transaction = TransactionBuilder.fromXDR(params.transaction, Networks.TESTNET);
      const { func } = transaction.operations[0] as Operation.InvokeHostFunction;
      if (func.type !== "hostFunctionTypeInvokeContract") return void response.writeHead(400).end();
      const { functionName, args } = func.invokeContract;
      gate.askedFor.push(`${functionName.toString()}(${args.map((value) => scValToNative(value)).join()})`);
      result = { latestLedger: 1, minResourceFee: "1", events: [], transactionData: new SorobanDataBuilder().build().toXDR("base64"), results: [{ auth: [], xdr: state().toXDR("base64") }] };
    }
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id, result }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { gate, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}
