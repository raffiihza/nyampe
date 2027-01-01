import { useState } from "react";

import type { RouteSummary } from "../shared/summary";
import { PLACES } from "../shared/places";
import { MIN_PASSES } from "../shared/summary";
import { AmountSlider } from "./controls/slider";
import { vars } from "./controls/style";
import { Icon } from "./icons";
import { Crossing } from "./scene";
import { toCountry, TOOK } from "./words";

/** The front page. It answers: what is this, what do I get from it, and is it safe to take part? */
export function Home({ routes, sample, loggedIn, onLogIn }: { routes: RouteSummary[] | null; sample: RouteSummary[]; loggedIn: boolean; onLogIn: () => void }) {
  return (
    <div className="home">
      <section className="hero" aria-labelledby="hero-title">
        <div className="words">
          <h1 id="hero-title">See what cashing out from Stellar really costs</h1>
          <div>
            <p>Nyampe is a public board. People who turned USDC or XLM into local money write down how much they lost on the way, how long it took, and whether it arrived.</p>
            <div className="actions">
              {loggedIn
                ? <a className="button" href="#report"><Icon name="add" />Add your report</a>
                : <button type="button" className="button" onClick={onLogIn}><Icon name="wallet" />Log in with your wallet</button>}
              <a className="button quiet" href="#board">Read the board</a>
            </div>
            <p className="small">Reading is free and needs no login. You log in to add a report, and your wallet address stays hidden from Nyampe.</p>
          </div>
        </div>
        <Crossing />
      </section>

      <Compare routes={routes} sample={sample} />

      <section className="join" aria-labelledby="join-title">
        <h2 id="join-title">Cashed out before? Add yours in three steps</h2>
        <ol>
          <li><b>Get a pass, once</b><span>VeilPass checks that your wallet holds at least 1 XLM. You need a computer for this step.</span></li>
          <li><b>Log in</b><span>Your browser shows Nyampe that you have a pass, not which wallet is yours.</span></li>
          <li><b>Tap your answers</b><span>All rough: a range instead of the amount, a week instead of the date.</span></li>
        </ol>
        <div className="actions">
          {loggedIn
            ? <a className="button" href="#report"><Icon name="add" />Add your report</a>
            : <button type="button" className="button" onClick={onLogIn}><Icon name="wallet" />Log in with your wallet</button>}
          <a className="more" href="#how">See how the login works <Icon name="arrow" size={18} /></a>
        </div>
      </section>
    </div>
  );
}

const SENT = [10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1_000] as const;
function dollars(amount: number) {
  const digits = amount < 100 && amount % 1 ? 2 : 0;
  return `$${amount.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Slide an amount and see what each way out would leave of it. Uses the same middle values as the board. */
function Compare({ routes, sample }: { routes: RouteSummary[] | null; sample: RouteSummary[] }) {
  const [index, setIndex] = useState(5);
  const known = (list: RouteSummary[]) => list.filter((route) => route.typicalCost !== null).sort((a, b) => a.typicalCost! - b.typicalCost!).slice(0, 4);
  const real = known(routes ?? []);
  const isSample = real.length === 0;
  const amount = SENT[index]!;

  return (
    <section className="compare" aria-labelledby="compare-title">
      <div>
        <h2 id="compare-title">Check before you send your money</h2>
        <p>Slide to the amount you want to cash out. You see what would be left of it with each way out, going by the reports.</p>
        <AmountSlider title="Amount you want to cash out" amounts={SENT} index={index} onChange={setIndex} text={dollars} />
      </div>
      <div className="ways">
        <ul>
          {(isSample ? known(sample) : real).map((route) => {
            const cost = route.typicalCost!;
            return (
              <li key={`${route.place}:${route.country}`}>
                <span className="way"><b>{PLACES[route.place]}</b><span>{toCountry(route.country)}{route.typicalTime && `, ${TOOK[route.typicalTime]}`}</span></span>
                <span className="left"><b>about {dollars(amount * (1 - cost / 100))}</b><span>{cost}% lost</span></span>
                <span className="flow" aria-hidden="true" style={vars({ "--lost": cost / 100 })}><i /><u /></span>
              </li>
            );
          })}
        </ul>
        {isSample && <p className="sample"><b>Sample data.</b> These numbers are made up to show how it works. Real ones appear once a way out has {MIN_PASSES} arrivals.</p>}
        <a className="more" href="#board">Open the whole board <Icon name="arrow" size={18} /></a>
      </div>
    </section>
  );
}
