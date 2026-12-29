import { normalizeOrigin, resolveStellarNetwork, type StellarNetwork } from "@veilpass/shared";

import type { LoginDesk } from "./login-desk";
import type { ReportBook } from "./report-book";

/** What wrangler.jsonc gives the Worker. None of it is secret. */
export type Env = {
  LOGIN_DESK: DurableObjectNamespace<LoginDesk>;
  REPORT_BOOK: DurableObjectNamespace<ReportBook>;
  STELLAR_NETWORK: string;
  STELLAR_RPC_URL?: string;
  VEILPASS_LOGIN_ORIGIN: string;
  VEILPASS_GATE_ID: string;
  VEILPASS_CONTRACT_ID: string;
  VEILPASS_SOURCE_ACCOUNT: string;
  SESSION_HOURS: string;
};

export type Settings = {
  network: StellarNetwork;
  loginOrigin: string;
  gateId: string;
  contractId: string;
  sourceAccount: string;
  sessionHours: number;
};

/** Reads and checks the settings. A wrong value stops every login with a clear message in the logs. */
export function readSettings(env: Env): Settings {
  const sessionHours = Number(env.SESSION_HOURS);
  if (!Number.isInteger(sessionHours) || sessionHours < 1 || sessionHours > 168) throw new Error("SESSION_HOURS must be a whole number from 1 to 168");
  if (!env.VEILPASS_GATE_ID) throw new Error("VEILPASS_GATE_ID is not set");
  return {
    network: resolveStellarNetwork(env.STELLAR_NETWORK, env.STELLAR_RPC_URL),
    loginOrigin: normalizeOrigin(env.VEILPASS_LOGIN_ORIGIN),
    gateId: env.VEILPASS_GATE_ID,
    contractId: env.VEILPASS_CONTRACT_ID,
    sourceAccount: env.VEILPASS_SOURCE_ACCOUNT,
    sessionHours,
  };
}
