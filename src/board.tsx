import { useState } from "react";

import { PLACES } from "../shared/places";
import { AMOUNTS, NOTES, OUTCOMES, PAYOUTS, TIMES, type Report } from "../shared/report";
import { MIN_PASSES, type RouteSummary } from "../shared/summary";
import { countryName, weekName } from "./words";

export function BoardView({ routes, sample }: { routes: RouteSummary[]; sample: boolean }) {
  const [country, setCountry] = useState("");
  const countries = [...new Set(routes.map((route) => route.country))].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const shown = routes.filter((route) => !country || route.country === country);

  return (
    <section aria-label="Cash-out reports">
      {sample && <p className="sample"><b>Sample data.</b> Nobody has reported yet, so these rows are made up to show how the board works. They disappear with the first real report.</p>}
      <div className="filter">
        <label htmlFor="country-filter">Money arrives in</label>
        <select id="country-filter" value={country} onChange={(event) => setCountry(event.target.value)}>
          <option value="">Any country</option>
          {countries.map((code) => <option key={code} value={code}>{countryName(code)}</option>)}
        </select>
      </div>
      <div className="board">
        <div className="line titles" aria-hidden="true"><span>Cash out through</span><span>Typical cost</span><span>Typical time</span><span>Arrived</span></div>
        {shown.map((route) => <Line key={`${route.place}:${route.country}`} route={route} sample={sample} />)}
      </div>
      <p className="small">
        Cost is the share of the money that got lost on the way: fees and a worse exchange rate together. Typical means the middle report, and it shows from {MIN_PASSES} arrivals.
        Each VeilPass pass counts once per row. A pass is not proof of a separate person.
      </p>
    </section>
  );
}

function Line({ route, sample }: { route: RouteSummary; sample: boolean }) {
  const tooFew = `Shows from ${MIN_PASSES} arrivals`;
  return (
    <details>
      <summary><span className="line">
        <span className="where"><b>{PLACES[route.place]}</b><span>to {countryName(route.country)}{sample && <em>Sample</em>}</span></span>
        <span className="figure" data-label="Typical cost">{route.typicalCost === null ? <small>{tooFew}</small> : `${route.typicalCost}%`}</span>
        <span className="figure" data-label="Typical time">{route.typicalTime === null ? <small>{tooFew}</small> : <span className="time">{TIMES[route.typicalTime]}</span>}</span>
        <span className="figure" data-label="Arrived">{route.arrived} of {route.passes}</span>
      </span></summary>
      <ul className="reports">{route.reports.map((report, index) => <li key={index}><ReportText report={report} /></li>)}</ul>
    </details>
  );
}

/** For the middle of a sentence. It keeps the capitals in "ID papers". */
const inside = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** One report in words. The board and "My reports" both use it. */
export function ReportText({ report }: { report: Report }) {
  const facts = [AMOUNTS[report.amount], `in ${report.asset}`, `by ${inside(PAYOUTS[report.payout])}`, ...report.notes.map((note) => inside(NOTES[note]))];
  return (
    <>
      <b className={report.outcome}>{OUTCOMES[report.outcome]}</b>
      {report.outcome === "arrived" && <span>{inside(TIMES[report.time])}, cost {report.costPercent}%</span>}
      <span>{facts.join(", ")}</span>
      <span className="week">{weekName(report.week)}</span>
    </>
  );
}
