import type { Report } from "./report";
import type { RouteSummary } from "./summary";

/** The shapes that the Worker sends and the page reads. */
export type AppConfig = { network: "Testnet" | "Mainnet"; loginOrigin: string; gateId: string };
export type Session = { authenticated: false } | { authenticated: true; privateId: string; expiresAt: string };
export type Board = { routes: RouteSummary[] };
export type MyReport = { id: string; report: Report };
export type Added = { id: string; receipt: string };
export type Problem = { ok: false; error: string; requestId: string };
