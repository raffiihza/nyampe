import { useId, useState } from "react";

import { PLACES } from "../shared/places";
import { AMOUNTS, NOTES, OUTCOMES, PAYOUTS, TIMES, type Report } from "../shared/report";
import { MIN_PASSES, type RouteSummary } from "../shared/summary";
import { Picker } from "./controls/picker";
import { vars } from "./controls/style";
import { Icon } from "./icons";
import { countryName, inside, toCountry, TOOK, weekName } from "./words";

const TIME_KEYS = Object.keys(TIMES) as (keyof typeof TIMES)[];

export function BoardView({ routes, sample }: { routes: RouteSummary[]; sample: boolean }) {
  const [country, setCountry] = useState("");
  const countries = [...new Set(routes.map((route) => route.country))].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const shown = routes.filter((route) => !country || route.country === country);

  return (
    <section aria-label="Cash-out reports">
      <div className="board-head">
        <div><h1>The board</h1><p>One row for each way out. Tap a row to read its reports.</p></div>
        <Picker title="Money arrives in" options={[["", "Any country"], ...countries.map((code) => [code, countryName(code)] as const)]} value={country} onChange={setCountry} />
      </div>
      {sample && <p className="sample"><b>Sample data.</b> Nobody has reported yet, so these rows are made up to show how the board works. They disappear with the first real report.</p>}
      <div className="board">{shown.map((route, index) => <Row key={`${route.place}:${route.country}`} route={route} sample={sample} index={index} />)}</div>
      <p className="small">
        Cost is the share of the money that got lost on the way: fees and a worse exchange rate together. Typical means the middle report, and it shows from {MIN_PASSES} arrivals.
        Each VeilPass pass counts once per row. A pass is not proof of a separate person.
      </p>
    </section>
  );
}

function Row({ route, sample, index }: { route: RouteSummary; sample: boolean; index: number }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const tooFew = <small>Shows from {MIN_PASSES} arrivals</small>;
  const time = route.typicalTime === null ? -1 : TIME_KEYS.indexOf(route.typicalTime);
  return (
    <article className="row" data-open={open || undefined} style={vars({ "--turn": index })}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="where"><b>{PLACES[route.place]}</b><span>{toCountry(route.country)}</span>{sample && <em>Sample</em>}</span>
        <span className="figure"><span>Typical cost</span>{route.typicalCost === null ? tooFew : <b>{route.typicalCost}%</b>}<CostBar percent={route.typicalCost} /></span>
        <span className="figure"><span>Typical time</span>{route.typicalTime === null ? tooFew : <b>{TIMES[route.typicalTime]}</b>}<i className="meter" aria-hidden="true">{TIME_KEYS.map((key, at) => <i key={key} data-on={(time >= 0 && at <= time) || undefined} />)}</i></span>
        <span className="figure"><span>Arrived</span><b>{route.arrived} of {route.passes}</b><Arrivals arrived={route.arrived} all={route.passes} /></span>
        <Icon name="down" />
      </button>
      <div className="fold" id={id} role="region" aria-label={`Reports: ${PLACES[route.place]} to ${countryName(route.country)}`} inert={!open}>
        <ul className="reports">{route.reports.map((report, at) => <li key={at}><ReportText report={report} /></li>)}</ul>
      </div>
    </article>
  );
}

/** Fills up at 10%, because nearly every cash-out costs less than that. */
function CostBar({ percent }: { percent: number | null }) {
  return <i className="cost-bar" aria-hidden="true"><i style={vars({ "--at": Math.min(1, (percent ?? 0) / 10) })} /></i>;
}

/** One dot for each pass, filled if its money arrived. Many passes become one bar. */
function Arrivals({ arrived, all }: { arrived: number; all: number }) {
  if (all > 8) return <i className="cost-bar good" aria-hidden="true"><i style={vars({ "--at": arrived / all })} /></i>;
  return <i className="dots" aria-hidden="true">{Array.from({ length: all }, (_, at) => <i key={at} data-on={at < arrived || undefined} />)}</i>;
}

/** One report in words. The board, "My reports" and the preview in the form all use it. */
export function ReportText({ report }: { report: Report }) {
  const facts = [AMOUNTS[report.amount], `in ${report.asset}`, `by ${inside(PAYOUTS[report.payout])}`, ...report.notes.map((note) => inside(NOTES[note]))];
  return (
    <>
      <i className="badge" data-tone={report.outcome}><Icon name={report.outcome} size={18} /></i>
      <span className="told">
        <span><b>{OUTCOMES[report.outcome]}</b>{report.outcome === "arrived" && <> {TOOK[report.time]} and cost {report.costPercent}%</>}</span>
        <span>{facts.join(", ")}</span>
      </span>
      <span className="week">{weekName(report.week)}</span>
    </>
  );
}
