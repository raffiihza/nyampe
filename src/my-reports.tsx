import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

import type { MyReport, Session } from "../shared/api";
import { PLACES } from "../shared/places";
import type { Api } from "./api";
import { ReportText } from "./board";
import { CODE_LENGTH, CodeField } from "./controls/field";
import { Icon } from "./icons";
import { countryName, explain } from "./words";

export function MyReports({ api, session, login, onChanged, onLoggedOut }: { api: Api; session: Session; login: ReactNode; onChanged: () => unknown; onLoggedOut: () => unknown }) {
  return (
    <div className="mine">
      <h1>My reports</h1>
      <div className="columns">
        {session.authenticated
          ? <Mine api={api} session={session} onChanged={onChanged} onLoggedOut={onLoggedOut} />
          : <section className="card" aria-labelledby="mine-login"><h2 id="mine-login">Log in to see and remove your reports</h2>{login}</section>}
        <WithReceipt api={api} onChanged={onChanged} />
      </div>
    </div>
  );
}

function Mine({ api, session, onChanged, onLoggedOut }: { api: Api; session: Extract<Session, { authenticated: true }>; onChanged: () => unknown; onLoggedOut: () => unknown }) {
  const [reports, setReports] = useState<MyReport[] | null>(null);
  const [trouble, setTrouble] = useState("");
  const [sure, setSure] = useState(false);

  const load = useCallback(() => api.mine().then(setReports, (error) => setTrouble(explain(error))), [api]);
  useEffect(() => { void load(); }, [load]);

  async function run(action: () => Promise<unknown>) {
    setTrouble("");
    try { await action(); } catch (error) { setTrouble(explain(error)); }
  }
  const removeOne = (id: string) => run(async () => { await api.remove(id); await load(); void onChanged(); });
  const removeAll = () => run(async () => { await api.removeAll(); await api.logOut(); void onChanged(); void onLoggedOut(); });
  const logOut = () => run(async () => { await api.logOut(); void onLoggedOut(); });

  return (
    <div className="stack">
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      {reports?.length === 0 && <p className="card empty"><Icon name="mine" size={30} /><span>You have no reports with this pass. <a href="#report">Add one</a>.</span></p>}
      {!!reports?.length && (
        <ul className="own">
          {reports.map(({ id, report }) => (
            <li key={id} className="card">
              <b className="route">{PLACES[report.place]} to {countryName(report.country)}</b>
              <div className="reports"><ReportText report={report} /></div>
              <button type="button" className="plain danger" onClick={() => removeOne(id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}

      <section className="card known" aria-labelledby="known-title">
        <h2 id="known-title">Everything Nyampe knows about you</h2>
        <dl>
          <div><dt>Your private ID</dt><dd><code>{session.privateId}</code> VeilPass made it for this site. Other sites get a different one.</dd></div>
          <div><dt>Your reports</dt><dd>{reports ? `${reports.length}, each with the day you posted it.` : "Loading"}</dd></div>
          <div><dt>Your login</dt><dd>Ends by itself on {new Date(session.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.</dd></div>
          <div><dt>Your wallet address and balance</dt><dd>Not known here. VeilPass saw them when you got your pass, and didn’t pass them on.</dd></div>
        </dl>
        <div className="actions">
          <button type="button" className="button quiet" onClick={logOut}>Log out</button>
          {sure
            ? <span className="sure"><button type="button" className="button warn" onClick={removeAll}>Yes, remove all my reports and log out</button><button type="button" className="plain" onClick={() => setSure(false)}>Keep them</button></span>
            : <button type="button" className="plain danger" onClick={() => setSure(true)}>Remove everything</button>}
        </div>
      </section>
    </div>
  );
}

function WithReceipt({ api, onChanged }: { api: Api; onChanged: () => unknown }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  async function remove(event: FormEvent) {
    event.preventDefault();
    try {
      await api.removeWithReceipt(code);
      setCode("");
      setMessage({ text: "That report is gone from the board.", ok: true });
      void onChanged();
    } catch (error) {
      setMessage({ text: explain(error), ok: false });
    }
  }
  return (
    <form className="card with-receipt" onSubmit={remove}>
      <h2>Lost your pass?</h2>
      <p>A new browser gets a new private ID, and Nyampe can’t tell that it’s you. The code you got after posting still works, without a login.</p>
      <CodeField title="Code of the report" value={code} onChange={setCode} />
      <button className="button quiet" disabled={code.replaceAll("-", "").length < CODE_LENGTH}>Remove that report</button>
      {message && <p className={message.ok ? "done" : "trouble"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    </form>
  );
}
