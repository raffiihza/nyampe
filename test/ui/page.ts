import { JSDOM } from "jsdom";

/** Gives the test a browser-like page at this address. Call it before loading React. */
export function openPage(url: string) {
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url, pretendToBeVisual: true });
  window.scrollTo = () => undefined;
  const names = ["window", "document", "navigator", "HTMLElement", "HTMLFormElement", "HTMLIFrameElement", "HTMLInputElement", "HTMLDialogElement", "Element", "Node", "Event", "MouseEvent", "KeyboardEvent", "MessageEvent", "FormData", "MutationObserver", "getComputedStyle", "DocumentFragment", "Text"] as const;
  for (const name of names) Object.defineProperty(globalThis, name, { value: name === "window" ? window : (window as unknown as Record<string, unknown>)[name], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  return window;
}

type Screen = typeof import("@testing-library/react").screen;
type User = { click: (element: Element) => Promise<void> };

/** Picks from one of the app's own lists: open it, then press the answer. */
export async function pick(screen: Screen, user: User, title: string, answer: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(`^${title}`) }));
  await user.click(screen.getByRole("option", { name: answer }));
}
