import type { ReactNode } from "react";

/** Small line icons, drawn for this app. They only decorate: the words next to them say the same. */
const PATHS = {
  wallet: <><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H17a2 2 0 0 1 2 2v1" /><path d="M4 8.5V17a2.5 2.5 0 0 0 2.5 2.5H18a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2H6" /><path d="M15.5 14.2h.01" strokeWidth="2.6" /></>,
  board: <><path d="M4 7h9M4 12h16M4 17h6" /><path d="M17 7h3M14 17h6" /></>,
  add: <><circle cx="12" cy="12" r="8.5" /><path d="M12 8.3v7.4M8.3 12h7.4" /></>,
  mine: <><path d="M6 4.5h12v15l-3-2-3 2-3-2-3 2z" /><path d="M9.5 9h5M9.5 12.5h3" /></>,
  how: <><circle cx="12" cy="12" r="8.5" /><path d="M9.8 9.7a2.3 2.3 0 1 1 3.3 2.1c-.8.4-1.1.9-1.1 1.7M12 16.2h.01" /></>,
  bank: <><path d="M4 10 12 5l8 5zM5 19h14M7 10.5V16M12 10.5V16M17 10.5V16" /></>,
  ewallet: <><rect x="7" y="3.5" width="10" height="17" rx="2.5" /><path d="M11 17.5h2" /></>,
  cash: <><rect x="3.5" y="7" width="17" height="10" rx="2" /><circle cx="12" cy="12" r="2.3" /><path d="M6.5 10v4M17.5 10v4" /></>,
  card: <><rect x="3.5" y="6" width="17" height="12" rx="2.5" /><path d="M3.5 10.3h17M7 14.5h3" /></>,
  arrived: <path d="m5.5 12.5 4.2 4.2L18.5 8" />,
  waiting: <><path d="M7.5 4.5h9M7.5 19.5h9M8.5 4.5c0 4.5 7 5 7 7.5s-7 3-7 7.5M15.5 4.5c0 4.5-7 5-7 7.5s7 3 7 7.5" /></>,
  failed: <path d="m7 7 10 10M17 7 7 17" />,
  down: <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />,
  search: <><circle cx="11" cy="11" r="6" /><path d="m15.5 15.5 4 4" /></>,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 5.5H7A2.5 2.5 0 0 0 4.5 8v8" /></>,
  pause: <path d="M9 7v10M15 7v10" />,
  play: <path d="M9 6.5v11l8.5-5.5z" />,
  shield: <><path d="M12 3.8 5.5 6.2v5c0 4 2.7 7.3 6.5 9 3.8-1.7 6.5-5 6.5-9v-5z" /><path d="m9.3 12 2 2 3.6-3.8" /></>,
  eye: <><path d="M3.5 12S6.5 6.5 12 6.5 20.5 12 20.5 12 17.5 17.5 12 17.5 3.5 12 3.5 12z" /><circle cx="12" cy="12" r="2.3" /></>,
  minus: <path d="M7 12h10" />,
  plus: <path d="M7 12h10M12 7v10" />,
  arrow: <path d="M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;
}

/** The logo: a small boat that has reached the line of the shore. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#2b6b6e" />
      <path d="M21 7.5c6.5 4 9 9.5 8.6 16H21z" fill="#f6b995" />
      <path d="M18.5 11 11 23.5h7.5z" fill="#fdeadd" />
      <path d="M8.5 26h23c-1.7 4-5.5 6-11.5 6s-9.8-2-11.5-6z" fill="#fff" />
    </svg>
  );
}
