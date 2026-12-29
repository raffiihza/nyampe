import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import type { Session } from "../shared/api";
import { COUNTRIES } from "../shared/countries";
import { PLACES } from "../shared/places";
import { AMOUNTS, ASSETS, MAX_COST_PERCENT, NOTES, OUTCOMES, PAYOUTS, TIMES, recentWeeks, reportSchema } from "../shared/report";
import { ApiError, type Api } from "./api";
import { Segments, Switches, Tiles, Weeks } from "./controls/choices";
import { Field } from "./controls/field";
import { Picker } from "./controls/picker";
import { PercentSlider, StopSlider } from "./controls/slider";
import { vars } from "./controls/style";
import { costPercent, readNumber } from "./cost";
import { Icon } from "./icons";
import { countryName, explain, inside, toCountry, weekLeaf, weekName } from "./words";

const COUNTRY_OPTIONS = COUNTRIES.map((code) => [code, countryName(code)] as const).sort((a, b) => a[1].localeCompare(b[1]));
const PLACE_OPTIONS = Object.entries(PLACES);
const OUTCOME_ICONS = { arrived: "arrived", waiting: "waiting", failed: "failed" } as const;
const PAYOUT_ICONS = { bank: "bank", ewallet: "ewallet", cash: "cash", card: "card" } as const;

const EMPTY = {
  outcome: "arrived" as keyof typeof OUTCOMES,
  place: "",
  country: "",
  week: "",
  asset: "USDC" as keyof typeof ASSETS,
  amount: "" as keyof typeof AMOUNTS | "",
  payout: "" as keyof typeof PAYOUTS | "",
  time: "" as keyof typeof TIMES | "",
  cost: null as number | null,
  notes: [] as (keyof typeof NOTES)[],
};
type Answers = typeof EMPTY;

/** The questions that need an answer. Cost and time only make sense once the money arrived. */
const needed = (answers: Answers) => (["outcome", "place", "country", "week", "asset", "amount", "payout", ...(answers.outcome === "arrived" ? ["time", "cost"] as const : [])] as const);
const isOpen = (answers: Answers, name: keyof Answers) => answers[name] === "" || answers[name] === null;

/** Turns the answers into a report. The shared schema then decides whether it is complete. */
function toReport({ time, cost, ...rest }: Answers) {
  return rest.outcome === "arrived" ? { ...rest, time, costPercent: cost } : rest;
}

export function ReportForm({ api, session, onLogIn, onAdded, onSessionEnded }: { api: Api; session: Session; onLogIn: () => void; onAdded: () => unknown; onSessionEnded: () => unknown }) {
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [showOpen, setShowOpen] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState("");
  const form = useRef<HTMLFormElement>(null);

  const answer = <Name extends keyof Answers>(name: Name) => (value: Answers[Name]) => setAnswers((before) => ({ ...before, [name]: value }));
  const questions = needed(answers);
  const answered = questions.filter((name) => !isOpen(answers, name)).length;
  const missing = (name: keyof Answers) => showOpen && isOpen(answers, name);
  const arrived = answers.outcome === "arrived";

  async function send(event: FormEvent) {
    event.preventDefault();
    const report = reportSchema.safeParse(toReport(answers));
    if (!report.success) {
      setShowOpen(true);
      setTrouble("Some answers are missing. Every question needs one, except the last.");
      const first = questions.find((name) => isOpen(answers, name));
      const spot = form.current?.querySelector(`[data-question="${first}"]`);
      spot?.scrollIntoView?.({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      spot?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
      return;
    }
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

  if (receipt) return <Receipt code={receipt} onAnother={() => { setReceipt(""); setAnswers(EMPTY); setShowOpen(false); }} />;

  const weeks = recentWeeks(Date.now()).map((week, index) => ({ key: week, ...weekLeaf(week, index), full: index === 0 ? "This week" : index === 1 ? "Last week" : weekName(week) }));

  return (
    <form className="report" ref={form} onSubmit={send} noValidate>
      <div className="form-head">
        <h1>Add a report</h1>
        <p>Every answer is a rough one. Stellar’s ledger is public, so an exact amount and time could be matched to one payment, and so to your wallet.</p>
      </div>

      <div className="questions">
        <div className="card">
          <Question name="outcome" title="Did the money arrive?">
            <Tiles name="outcome" options={OUTCOMES} icons={OUTCOME_ICONS} value={answers.outcome} onChange={answer("outcome")} tone />
          </Question>
          <div className="pair">
            <Question name="place" missing={missing("place")} bare>{(problem) => <Picker title="Cashed out through" options={PLACE_OPTIONS} value={answers.place} onChange={answer("place")} invalid={missing("place")} describedBy={problem} />}</Question>
            <Question name="country" missing={missing("country")} bare>{(problem) => <Picker title="Money arrives in" options={COUNTRY_OPTIONS} value={answers.country} onChange={answer("country")} search invalid={missing("country")} describedBy={problem} />}</Question>
          </div>
          <Question name="week" title="When" missing={missing("week")}><Weeks name="week" weeks={weeks} value={answers.week} onChange={answer("week")} /></Question>
        </div>

        <div className="card">
          <Question name="asset" title="You sent"><Segments name="asset" options={ASSETS} value={answers.asset} onChange={answer("asset")} /></Question>
          <Question name="amount" title="How much, about" missing={missing("amount")}>{(problem) => <StopSlider title="How much, about" stops={AMOUNTS} value={answers.amount} onChange={answer("amount")} invalid={missing("amount")} describedBy={problem} />}</Question>
          <Question name="payout" title="Paid out by" missing={missing("payout")}><Tiles name="payout" options={PAYOUTS} icons={PAYOUT_ICONS} value={answers.payout} onChange={answer("payout")} /></Question>
        </div>

        {arrived && (
          <div className="card enter">
            <Question name="time" title="How long it took" missing={missing("time")}>{(problem) => <StopSlider title="How long it took" stops={TIMES} value={answers.time} onChange={answer("time")} invalid={missing("time")} describedBy={problem} />}</Question>
            <Question name="cost" title="What it cost" missing={missing("cost")}>
              {(problem) => (
                <>
                  <p className="small">The part of your money that got lost on the way, fees and a worse rate together.</p>
                  <PercentSlider title="What it cost, in percent" max={MAX_COST_PERCENT} value={answers.cost} onChange={answer("cost")} invalid={missing("cost")} describedBy={problem} />
                  <CostHelper asset={answers.asset} onResult={answer("cost")} />
                </>
              )}
            </Question>
          </div>
        )}

        <div className="card">
          <Question name="notes" title="Anything others should know?"><Switches name="notes" options={NOTES} values={answers.notes} onChange={answer("notes")} /></Question>
        </div>
      </div>

      <aside>
        <Preview answers={answers} answered={answered} all={questions.length} />
        {trouble && <p className="trouble" role="alert">{trouble}</p>}
        {session.authenticated
          ? <button className="button wide" disabled={sending} aria-busy={sending}>{sending ? <span className="spin" aria-hidden="true" /> : <Icon name="add" />}{sending ? "Posting" : "Post this report"}</button>
          : <><button type="button" className="button wide" onClick={onLogIn}><Icon name="wallet" />Log in to post this</button><p className="small">Your answers stay here while you log in.</p></>}
      </aside>
    </form>
  );
}

function Question({ name, title, missing = false, bare = false, children }: { name: keyof Answers; title?: string; missing?: boolean; bare?: boolean; children: ReactNode | ((problem: string | undefined) => ReactNode) }) {
  const id = useId();
  const content = typeof children === "function" ? children(missing ? id : undefined) : children;
  const problem = missing && <p className="missing" id={id}>This one still needs an answer.</p>;
  if (bare) return <div data-question={name} data-missing={missing || undefined}>{content}{problem}</div>;
  return <fieldset data-question={name} data-missing={missing || undefined} aria-describedby={missing ? id : undefined}><legend>{title}</legend>{content}{problem}</fieldset>;
}

/** Shows the report the way everyone will read it, so nobody has to wonder what becomes public. */
function Preview({ answers, answered, all }: { answers: Answers; answered: number; all: number }) {
  const gap = (width: string) => <i className={`gap ${width}`} />;
  const { outcome, place, country, week, asset, amount, payout, time, cost, notes } = answers;
  return (
    <section className="preview-card" aria-label="What everyone will see">
      <p className="preview-head"><b>What everyone will see</b><span>{answered} of {all} answered</span></p>
      <i className="progress" aria-hidden="true"><i style={vars({ "--at": answered / all })} /></i>
      <p className="route">{place ? <b>{PLACES[place as keyof typeof PLACES]}</b> : gap("long")}<span>{country ? toCountry(country) : <>to {gap("mid")}</>}</span></p>
      <ul>
        <li data-tone={outcome}><i className="badge" data-tone={outcome}><Icon name={outcome} size={18} /></i><b>{OUTCOMES[outcome]}</b></li>
        {outcome === "arrived" && <li>{time ? TIMES[time] : gap("mid")}</li>}
        {outcome === "arrived" && <li>Cost {cost === null ? gap("short") : <b>{cost}%</b>}</li>}
        <li>{amount ? AMOUNTS[amount] : gap("short")} in {asset}{payout && `, by ${inside(PAYOUTS[payout])}`}</li>
        {notes.map((note) => <li key={note}>{NOTES[note]}</li>)}
        <li>{week ? weekName(week) : gap("mid")}</li>
      </ul>
      <p className="small">Nothing else is shown. Your ID stays off the board.</p>
    </section>
  );
}

/** Works out the cost from the real amounts. They stay in this component and are not part of the report. */
function CostHelper({ asset, onResult }: { asset: string; onResult: (percent: number) => void }) {
  const [open, setOpen] = useState(false);
  const [amounts, setAmounts] = useState({ sent: "", worth: "", received: "" });
  const id = useId();
  const [sent, worth, received] = [amounts.sent, amounts.worth, amounts.received].map(readNumber) as [number, number, number];
  const result = costPercent(sent, worth, received);
  const plain = (value: number) => value.toLocaleString("en", { maximumFractionDigits: 6 });
  const box = (key: keyof typeof amounts, title: string, unit: string, hint: string) => (
    <Field title={title} unit={unit} hint={hint} inputMode="decimal" value={amounts[key]} onChange={(event) => setAmounts({ ...amounts, [key]: event.target.value })} />
  );
  return (
    <div className="helper" data-open={open || undefined}>
      <button type="button" className="plain" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>Not sure? Work it out from the amounts <Icon name="down" size={20} /></button>
      <div className="fold" id={id} inert={!open}>
        <div>
          <p className="small">These three numbers never leave this page. Only the rounded percentage goes into your report.</p>
          <div className="three">
            {box("sent", `${asset} you sent`, asset, "For example 50")}
            {box("worth", `Market rate for 1 ${asset} that day`, "local", "For example 15800")}
            {box("received", "Local money you got", "local", "For example 770000")}
          </div>
          {result !== null && (
            <div className="worked-out" role="status">
              <p>{plain(sent)} {asset} was worth {plain(sent * worth)} and you got {plain(received)}, so it cost about <b>{result}%</b>.</p>
              <button type="button" className="button quiet" onClick={() => onResult(result)}>Use {result}%</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Receipt({ code, onAnother }: { code: string; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="receipt" aria-live="polite">
      <span className="seal" aria-hidden="true"><Icon name="arrived" size={44} /></span>
      <h1>Your report is on the board</h1>
      <p>Keep this code somewhere safe. Your pass lives in this browser. If you clear the browser or switch to another one, this code is the only way to take the report down.</p>
      <div className="ticket">
        <output>{code}</output>
        <button type="button" className="button" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true), () => setCopied(false))}><Icon name={copied ? "arrived" : "copy"} />{copied ? "Copied" : "Copy the code"}</button>
      </div>
      <p className="small">Nyampe shows the code once and keeps only a scrambled copy, so it can’t be looked up later.</p>
      <div className="actions">
        <a className="button quiet" href="#board">See the board</a>
        <button type="button" className="plain" onClick={onAnother}>Add another report</button>
      </div>
    </section>
  );
}
