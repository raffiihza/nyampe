import type { Added, AppConfig, Board, MyReport, Session } from "../shared/api";
import type { Report } from "../shared/report";

/** An answer from the Worker that says no. `code` is one of its short error names. */
export class ApiError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "ApiError";
    this.code = code;
  }
}

async function ask<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = body === undefined ? { method } : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(`/api${path}`, init).catch(() => { throw new ApiError("OFFLINE"); });
  if (response.status === 204) return undefined as T;
  const answer = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(answer?.error ?? "SERVICE_UNAVAILABLE");
  return answer as T;
}

export const api = {
  config: () => ask<AppConfig>("GET", "/config"),
  session: () => ask<Session>("GET", "/session"),
  board: () => ask<Board>("GET", "/board"),
  mine: () => ask<MyReport[]>("GET", "/reports/mine"),
  add: (report: Report) => ask<Added>("POST", "/reports", report),
  remove: (id: string) => ask<void>("DELETE", `/reports/mine/${id}`),
  removeAll: () => ask<{ removed: number }>("DELETE", "/reports/mine"),
  removeWithReceipt: (receipt: string) => ask<void>("POST", "/reports/remove-with-receipt", { receipt }),
  logOut: () => ask<void>("DELETE", "/session"),
};
export type Api = typeof api;
