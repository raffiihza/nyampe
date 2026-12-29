import { useCallback, useEffect, useMemo, useState } from "react";

import type { AppConfig, Session } from "../shared/api";
import type { RouteSummary } from "../shared/summary";
import type { Api } from "./api";
import { BoardView } from "./board";
import { HowItWorks } from "./how-it-works";
import { LoginBox } from "./login";
import { MyReports } from "./my-reports";
import { ReportForm } from "./report-form";
import { sampleRoutes } from "./sample";
import { explain } from "./words";

const VIEWS = { board: "Board", report: "Report", mine: "My reports", how: "How it works" } as const;
type View = keyof typeof VIEWS;

const viewInAddress = (): View => {
  const name = window.location.hash.slice(1);
  return name in VIEWS ? (name as View) : "board";
};

export function App({ api }: { api: Api }) {
  const [view, setView] = useState<View>(viewInAddress);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [session, setSession] = useState<Session>({ authenticated: false });
  const [routes, setRoutes] = useState<RouteSummary[] | null>(null);
  const [trouble, setTrouble] = useState("");

  useEffect(() => {
    const follow = () => { setView(viewInAddress()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const loadBoard = useCallback(() => api.board().then((board) => { setRoutes(board.routes); setTrouble(""); }, (error) => setTrouble(explain(error))), [api]);
  const loadSession = useCallback(() => api.session().then(setSession, () => setSession({ authenticated: false })), [api]);
  useEffect(() => {
    api.config().then(setConfig, (error) => setTrouble(explain(error)));
    void loadSession();
    void loadBoard();
  }, [api, loadBoard, loadSession]);

  // An empty board can't show what it is for, so it shows marked sample reports until the first real one.
  const sample = useMemo(() => sampleRoutes(Date.now()), []);
  const isSample = routes?.length === 0;

  /** Forget the old board at once, or it would still say "nobody has reported yet" for a moment. */
  const reloadBoard = () => { setRoutes(null); void loadBoard(); };

  const login = <LoginBox config={config} onDone={loadSession} />;

  return (
    <>
      <header>
        <div className="bar">
          <a className="brand" href="#board"><Arrow />nyampe</a>
          <nav aria-label="Pages">
            {Object.entries(VIEWS).map(([name, title]) => <a key={name} href={`#${name}`} aria-current={view === name ? "page" : undefined}>{title}</a>)}
          </nav>
        </div>
        {view === "board" && (
          <div className="intro">
            <h1>Did the money arrive?</h1>
            <p>What it really cost to turn USDC or XLM on Stellar into local money, and how long it took. Reported by people who did it. Nyampe never learns their wallet address.</p>
            <a className="button" href="#report">Add a report</a>
          </div>
        )}
      </header>

      {config?.network === "Testnet" && <p className="notice">This copy runs on Stellar Testnet, where coins are free play money. Anyone can get a pass, so read the reports as a demo.</p>}

      <main>
        {trouble && <p className="trouble" role="alert">{trouble}</p>}
        {view === "board" && routes && <BoardView routes={isSample ? sample : routes} sample={isSample} />}
        {view === "board" && !routes && !trouble && <p role="status">Loading the board</p>}
        {view === "report" && <ReportForm api={api} session={session} login={login} onAdded={reloadBoard} onSessionEnded={loadSession} />}
        {view === "mine" && <MyReports api={api} session={session} login={login} onChanged={reloadBoard} onLoggedOut={loadSession} />}
        {view === "how" && <HowItWorks />}
      </main>

      <footer>
        <p><b>Nyampe</b> is Indonesian for “arrived”. Reports are personal stories, not checked by anyone, and not financial advice.</p>
        <p>Login by <a href="https://veilpass.dev">VeilPass</a>. Nyampe is not run by Stellar, VeilPass or any place on the board.</p>
      </footer>
    </>
  );
}

/** The sign for arrivals: a coin and an arrow that points down to the ground. */
function Arrow() {
  return <svg viewBox="0 0 64 64" width="34" height="34" aria-hidden="true"><circle cx="19" cy="19" r="14" /><path d="M27 27 46 46M47 25v22H25M4 60h56" fill="none" stroke="currentColor" strokeWidth="7" /></svg>;
}
