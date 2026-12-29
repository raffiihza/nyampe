import { useState, type FormEvent, type ReactNode } from "react";

import type { Session } from "../shared/api";
import { COUNTRIES } from "../shared/countries";
import { PLACES } from "../shared/places";
import { AMOUNTS, ASSETS, MAX_COST_PERCENT, NOTES, OUTCOMES, PAYOUTS, TIMES, recentWeeks, reportSchema } from "../shared/report";
import { ApiError, type Api } from "./api";
import { costPercent, readNumber } from "./cost";
import { countryName, explain, weekName } from "./words";

const countries = [...COUNTRIES].sort((a, b) => countryName(a).localeCompare(countryName(b)));

/** Turns the filled-in form into a report. The shared schema then decides whether it is complete. */
function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const outcome = data.get("outcome");
  return {
    ...Object.fromEntries(["place", "country", "asset", "payout", "amount", "week"].map((name) => [name, data.get(name)])),
    outcome,
    notes: data.getAll("notes"),
    ...(outcome === "arrived" ? { time: data.get("time"), costPercent: data.get("cost") === "" ? undefined : Number(data.get("cost")) } : {}),
  };
}

export function ReportForm({ api, session, login, onAdded, onSessionEnded }: { api: Api; session: Session; login: ReactNode; onAdded: () => unknown; onSessionEnded: () => unknown }) {
  const [outcome, setOutcome] = useState("arrived");
  const [asset, setAsset] = useState("USDC");
  const [cost, setCost] = useState("");
  const [trouble, setTrouble] = useState("");
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const report = reportSchema.safeParse(readForm(event.currentTarget));
    if (!report.success) return setTrouble("Some answers are missing. Every question needs one, except the last.");
    setTrouble("");
    setSending(true);
    try {
      setReceipt((await api.add(report.data)).receipt);
      window.scrollTo(0, 0);
      void onAdded();
    } catch (error) {
      setTrouble(explain(error));
      if (error instanceof ApiError && error.code === "LOG_IN_FIRST") void onSessionEnded();
    } finally {
      setSending(false);
    }
  }

  if (receipt) return <Receipt code={receipt} onAnother={() => { setReceipt(""); setCost(""); setOutcome("arrived"); }} />;

  return (
    <form className="report" onSubmit={send} noValidate>
      <h1>Add a report</h1>
      <p>Every answer is a rough one. Stellar’s ledger is public, so an exact amount and time could be matched to one payment, and so to your wallet.</p>

      <Choice title="Did the money arrive?" name="outcome" options={OUTCOMES} value={outcome} onChange={setOutcome} />

      <div className="pair">
        <Pick title="Cashed out through" name="place" options={Object.entries(PLACES)} />
        <Pick title="Money arrives in" name="country" options={countries.map((code) => [code, countryName(code)])} />
      </div>
      <Choice title="You sent" name="asset" options={ASSETS} value={asset} onChange={setAsset} />
      <Choice title="Paid out by" name="payout" options={PAYOUTS} />
      <Choice title="How much, about" name="amount" options={AMOUNTS} />
      <Pick title="When" name="week" options={recentWeeks(Date.now()).map((week, index) => [week, index === 0 ? "This week" : index === 1 ? "Last week" : weekName(week)])} />

      {outcome === "arrived" && (
        <>
          <Choice title="How long it took" name="time" options={TIMES} />
          <fieldset>
            <legend>What it cost</legend>
            <div className="cost">
              <input id="cost" name="cost" type="number" inputMode="decimal" min="0" max={MAX_COST_PERCENT} step="0.5" value={cost} onChange={(event) => setCost(event.target.value)} aria-label="Cost in percent, in steps of 0.5" />
              <span>% of the money, in steps of 0.5</span>
            </div>
            <CostHelper asset={asset} onResult={(percent) => setCost(String(percent))} />
          </fieldset>
        </>
      )}

      <fieldset>
        <legend>Anything others should know?</legend>
        <div className="chips">{Object.entries(NOTES).map(([value, text]) => <label key={value}><input type="checkbox" name="notes" value={value} /><span>{text}</span></label>)}</div>
      </fieldset>

      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      {session.authenticated
        ? <button className="button" disabled={sending}>{sending ? "Posting" : "Post this report"}</button>
        : login}
    </form>
  );
}

function Choice({ title, name, options, value, onChange }: { title: string; name: string; options: Record<string, string>; value?: string; onChange?: (value: string) => void }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="chips">
        {Object.entries(options).map(([key, text]) => (
          <label key={key}><input type="radio" name={name} value={key} {...(onChange ? { checked: value === key, onChange: () => onChange(key) } : {})} /><span>{text}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

function Pick({ title, name, options }: { title: string; name: string; options: (readonly [string, string])[] }) {
  return (
    <div className="pick">
      <label htmlFor={name}>{title}</label>
      <select id={name} name={name} defaultValue="">
        <option value="" disabled>Choose</option>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </div>
  );
}

/** Works out the cost from the real amounts. These inputs have no name, so they are not part of the form's data. */
function CostHelper({ asset, onResult }: { asset: string; onResult: (percent: number) => void }) {
  const [amounts, setAmounts] = useState({ sent: "", worth: "", received: "" });
  const [sent, worth, received] = [amounts.sent, amounts.worth, amounts.received].map(readNumber) as [number, number, number];
  const result = costPercent(sent, worth, received);
  const plain = (value: number) => value.toLocaleString("en", { maximumFractionDigits: 6 });
  const box = (key: keyof typeof amounts, title: string, example: string) => (
    <div className="pick">
      <label htmlFor={`helper-${key}`}>{title}</label>
      <input id={`helper-${key}`} inputMode="decimal" autoComplete="off" placeholder={example} value={amounts[key]} onChange={(event) => setAmounts({ ...amounts, [key]: event.target.value })} />
    </div>
  );
  return (
    <details className="helper">
      <summary>Work it out from the amounts</summary>
      <p className="small">These three numbers never leave this page. Only the rounded percentage goes into your report.</p>
      <div className="three">
        {box("sent", `${asset} you sent`, "50")}
        {box("worth", `Market rate for 1 ${asset} that day`, "15800")}
        {box("received", "Local money you got", "770000")}
      </div>
      {result !== null && (
        <p role="status">
          {plain(sent)} {asset} was worth {plain(sent * worth)} and you got {plain(received)}, so it cost about <b>{result}%</b>.{" "}
          <button type="button" className="plain" onClick={() => onResult(result)}>Use {result}%</button>
        </p>
      )}
    </details>
  );
}

function Receipt({ code, onAnother }: { code: string; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="receipt" aria-live="polite">
      <h1>Your report is on the board</h1>
      <p>Keep this code somewhere safe. Your pass lives in this browser. If you clear the browser or switch to another one, this code is the only way to take the report down.</p>
      <output>{code}</output>
      <div className="actions">
        <button type="button" className="button" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy the code"}</button>
        <a href="#board">See the board</a>
        <button type="button" className="plain" onClick={onAnother}>Add another report</button>
      </div>
      <p className="small">Nyampe shows the code once and keeps only a scrambled copy, so it can’t be looked up later.</p>
    </section>
  );
}
