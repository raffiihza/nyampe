import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

import type { MyReport, Session } from "../shared/api";
import { PLACES } from "../shared/places";
import type { Api } from "./api";
import { ReportText } from "./board";
import { countryName, explain } from "./words";

export function MyReports({ api, session, login, onChanged, onLoggedOut }: { api: Api; session: Session; login: ReactNode; onChanged: () => unknown; onLoggedOut: () => unknown }) {
  return (
    <>
      <h1>My reports</h1>
      {session.authenticated ? <Mine api={api} session={session} onChanged={onChanged} onLoggedOut={onLoggedOut} /> : login}
      <WithReceipt api={api} onChanged={onChanged} />
    </>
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
    <>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      {reports?.length === 0 && <p>You have no reports with this pass. <a href="#report">Add one</a>.</p>}
      {!!reports?.length && (
        <ul className="reports own">
          {reports.map(({ id, report }) => (
            <li key={id}>
              <b>{PLACES[report.place]} to {countryName(report.country)}</b>
              <ReportText report={report} />
              <button type="button" className="plain" onClick={() => removeOne(id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}

      <h2>Everything Nyampe knows about you</h2>
      <dl>
        <div><dt>Your private ID</dt><dd><code>{session.privateId}</code> VeilPass made it for this site. Other sites get a different one.</dd></div>
        <div><dt>Your reports</dt><dd>{reports ? `${reports.length}, each with the day you posted it.` : "Loading"}</dd></div>
        <div><dt>Your login</dt><dd>Ends by itself on {new Date(session.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.</dd></div>
        <div><dt>Your wallet address and balance</dt><dd>Not known here. VeilPass saw them when you got your pass, and didn’t pass them on.</dd></div>
      </dl>
      <div className="actions">
        <button type="button" className="button" onClick={logOut}>Log out</button>
        {sure
          ? <><button type="button" className="plain danger" onClick={removeAll}>Yes, remove all my reports and log out</button><button type="button" className="plain" onClick={() => setSure(false)}>Keep them</button></>
          : <button type="button" className="plain" onClick={() => setSure(true)}>Remove everything</button>}
      </div>
    </>
  );
}

function WithReceipt({ api, onChanged }: { api: Api; onChanged: () => unknown }) {
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api.removeWithReceipt(String(new FormData(form).get("receipt") ?? ""));
      form.reset();
      setMessage({ text: "That report is gone from the board.", ok: true });
      void onChanged();
    } catch (error) {
      setMessage({ text: explain(error), ok: false });
    }
  }
  return (
    <form className="with-receipt" onSubmit={remove}>
      <h2>Lost your pass?</h2>
      <p>A new browser gets a new private ID, and Nyampe can’t tell that it’s you. The code you got after posting still works.</p>
      <div className="pick"><label htmlFor="receipt">Code of the report</label><input id="receipt" name="receipt" autoComplete="off" spellCheck={false} placeholder="ABCD-EFGH-JKLM-NPQR" /></div>
      <button className="plain">Remove that report</button>
      {message && <p className={message.ok ? "done" : "trouble"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    </form>
  );
}
