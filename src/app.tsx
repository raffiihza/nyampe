import { useCallback, useEffect, useMemo, useState } from "react";

import type { AppConfig, Session } from "../shared/api";
import type { RouteSummary } from "../shared/summary";
import { ApiError, type Api } from "./api";
import { BoardView } from "./board";
import { Home } from "./home";
import { Hint } from "./hint";
import { HowItWorks } from "./how-it-works";
import { Icon, Mark } from "./icons";
import { LoginDialog, LoginPanel } from "./login";
import { MyReports } from "./my-reports";
import { ReportForm } from "./report-form";
import { sampleRoutes } from "./sample";
import { explain, shortId } from "./words";

const PAGES = [["board", "Board"], ["report", "Add a report"], ["mine", "My reports"], ["how", "How it works"]] as const;
const ICONS = { board: "board", report: "add", mine: "mine", how: "how" } as const;
type View = "home" | keyof typeof ICONS;

const viewInAddress = (): View => {
  const name = window.location.hash.slice(1);
  return name in ICONS ? (name as View) : "home";
};

export function App({ api }: { api: Api }) {
  const [view, setView] = useState<View>(viewInAddress);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [session, setSession] = useState<Session>({ authenticated: false });
  const [routes, setRoutes] = useState<RouteSummary[] | null>(null);
  const [trouble, setTrouble] = useState("");
  const [asking, setAsking] = useState(false);
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    const follow = () => { setView(viewInAddress()); setAsking(false); window.scrollTo(0, 0); };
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

  useEffect(() => {
    if (!welcome) return;
    const timer = setTimeout(() => setWelcome(false), 5_000);
    return () => clearTimeout(timer);
  }, [welcome]);

  // An empty board can't show what it is for, so it shows marked sample reports until the first real one.
  const sample = useMemo(() => sampleRoutes(Date.now()), []);
  const isSample = routes?.length === 0;

  /** Forget the old board at once, or it would still say "nobody has reported yet" for a moment. */
  const reloadBoard = () => { setRoutes(null); void loadBoard(); };
  async function loggedIn() {
    const now = await api.session();
    if (!now.authenticated) throw new ApiError("LOG_IN_FIRST");
    setSession(now);
    setAsking(false);
    setWelcome(true);
  }
  const logIn = () => setAsking(true);

  return (
    <>
      <header>
        <a className="brand" href="#home" aria-label="Nyampe, front page"><Mark />nyampe</a>
        <nav aria-label="Pages">
          {PAGES.map(([name, title]) => <a key={name} href={`#${name}`} aria-current={view === name ? "page" : undefined}><Icon name={ICONS[name]} /><span>{title}</span></a>)}
        </nav>
        <div className="who">
          <Hint />
          {session.authenticated
            ? <a className="account in" href="#mine" title={session.privateId} aria-label={`Your VeilPass ID ${shortId(session.privateId)}`}><i aria-hidden="true" /><code>{shortId(session.privateId)}</code></a>
            : <button type="button" className="account" onClick={logIn}><Icon name="wallet" /><span>Log in<span className="wider"> with wallet</span></span></button>}
        </div>
      </header>

      <main key={view}>
        {(!config || config.network === "Testnet") && <p className="notice" data-ready={config ? true : undefined}>{config ? "Testnet demo. Coins here are free play money." : "\u00a0"}</p>}
        {trouble && <p className="trouble" role="alert">{trouble}</p>}
        {view === "home" && <Home routes={routes} sample={sample} loggedIn={session.authenticated} onLogIn={logIn} />}
        {view === "board" && routes && <BoardView routes={isSample ? sample : routes} sample={isSample} />}
        {view === "board" && !routes && !trouble && <p className="loading" role="status"><span className="spin" aria-hidden="true" />Loading the board</p>}
        {view === "report" && <ReportForm api={api} session={session} onLogIn={logIn} onAdded={reloadBoard} onSessionEnded={loadSession} />}
        {view === "mine" && <MyReports api={api} session={session} login={<LoginPanel config={config} onDone={loggedIn} />} onChanged={reloadBoard} onLoggedOut={loadSession} />}
        {view === "how" && <HowItWorks />}
      </main>

      <footer>
        <p><b>Nyampe</b> is Indonesian for “arrived”. Reports are personal stories, not checked by anyone, and not financial advice.</p>
        <p>Login by <a href="https://veilpass.dev">VeilPass</a>. Nyampe is not run by Stellar, VeilPass or any place on the board.</p>
        {config?.network === "Testnet" && <p>This copy runs on Stellar Testnet. Anyone can get a pass there, so read the reports as a demo.</p>}
      </footer>

      <LoginDialog open={asking} config={config} onClose={() => setAsking(false)} onDone={loggedIn} />
      <div className="toasts" role="status">{welcome && <p className="toast"><Icon name="arrived" />You’re logged in. Nyampe didn’t learn your wallet address.</p>}</div>
    </>
  );
}
