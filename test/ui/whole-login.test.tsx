import { afterAll, beforeAll, expect, it } from "vitest";

import { startApp } from "../server/start-app";
import { openPage, pick } from "./page";

const LOGIN_ORIGIN = "https://login-testnet.veilpass.dev";
let site: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { site = await startApp(); }, 60_000);
afterAll(() => site?.stop());

/**
 * The whole path in one go: the real page, VeilPass's real SDK, the real Worker and a real proof. Only VeilPass's
 * login window is played by the test. It follows the messages in components/login/login-surface.tsx (VeilPass).
 */
it("logs in, posts a report and finds it on the board", async () => {
  const page = openPage(`${site.origin}/#report`);
  const { configure, fireEvent, render, screen, waitFor } = await import("@testing-library/react");
  // The first answers of a Worker that just started can take a while on a busy computer.
  configure({ asyncUtilTimeout: 20_000 });
  const { default: userEvent } = await import("@testing-library/user-event");
  const { api } = await import("../../src/api");
  const { App } = await import("../../src/app");

  // A browser adds the site's address and its cookies to each request. Node doesn't, so do it here.
  const nodeFetch = globalThis.fetch;
  let cookie = "";
  globalThis.fetch = async (path, init) => {
    const response = await nodeFetch(new URL(String(path), site.origin), { ...init, headers: { ...(init?.headers as Record<string, string>), Origin: site.origin, Cookie: cookie } });
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return response;
  };

  const pass = await site.newPass();
  site.publish(pass);
  const opened: URL[] = [];
  page.open = ((address: URL) => {
    opened.push(address);
    const state = address.searchParams.get("state");
    const say = (message: object) => {
      const event = new page.MessageEvent("message", { data: { ...message, state }, origin: LOGIN_ORIGIN });
      Object.defineProperty(event, "source", { value: loginWindow });
      page.dispatchEvent(event);
    };
    const loginWindow = {
      closed: false,
      close() { this.closed = true; },
      async postMessage(message: { type: string; state: string; challenge: never }, target: string) {
        expect(target).toBe(LOGIN_ORIGIN);
        expect(message).toMatchObject({ type: "veilpass:challenge", state, challenge: { origin: site.origin, gateId: "premium-holder" } });
        say({ type: "veilpass:proof", payload: await site.prove(pass, message.challenge) });
      },
    };
    setTimeout(() => say({ type: "veilpass:ready" }), 20);
    return loginWindow;
  }) as never;

  const user = userEvent.setup();
  render(<App api={api} />);
  await user.click(await screen.findByLabelText("Still waiting"));
  await pick(screen, user, "Cashed out through", "A person (P2P)");
  await pick(screen, user, "Money arrives in", "Indonesia");
  for (const answer of ["E-wallet", "Last week"]) await user.click(screen.getByLabelText(answer));
  fireEvent.change(screen.getByRole("slider", { name: "How much, about" }), { target: { value: "1" } });

  await user.click(screen.getByRole("button", { name: "Log in to post this" }));
  await waitFor(() => expect((screen.getByRole("button", { name: "Log in with VeilPass" }) as HTMLButtonElement).disabled).toBe(false));
  await user.click(screen.getByRole("button", { name: "Log in with VeilPass" }));
  await screen.findByText(/You’re logged in/);
  const session = await (await fetch("/api/session")).json() as { authenticated: true; privateId: string };
  const shown = `${session.privateId.slice(0, 4)}…${session.privateId.slice(-4)}`;
  expect(screen.getByRole("link", { name: `Your VeilPass ID ${shown}` })).toBeTruthy();
  await user.click(await screen.findByRole("button", { name: "Post this report" }));
  await screen.findByText("Your report is on the board");
  expect(opened[0]!.origin).toBe(LOGIN_ORIGIN);
  expect(opened[0]!.searchParams.get("hostOrigin")).toBe(site.origin);

  await user.click(screen.getByRole("link", { name: "Board" }));
  // "0 of 1" is only on the real board. The sample rows also have a "A person (P2P)".
  await screen.findByText("0 of 1");
  expect(screen.getByText("A person (P2P)")).toBeTruthy();
  expect(screen.queryByText("Sample data.")).toBeNull();
});
