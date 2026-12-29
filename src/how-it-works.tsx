import { useState } from "react";

import { vars } from "./controls/style";
import { Icon } from "./icons";

/** Where each one stands in the picture: VeilPass on the left, you in the middle, Nyampe on the right. */
const SPOTS = { veilpass: 0, you: 1, nyampe: 2 } as const;
const STEPS = [
  { from: "veilpass", to: "you", carries: "a pass", who: "You get a pass, once", what: "You sign a message with your wallet. VeilPass checks that you hold at least 1 XLM and puts a pass in your browser. It is valid for 30 days." },
  { from: "nyampe", to: "you", carries: "a question", who: "Nyampe asks", what: "When you log in, Nyampe sends a random question that works once and only for this site." },
  { from: "you", to: "nyampe", carries: "a proof", who: "Your browser proves", what: "It answers with a zero-knowledge proof: maths that shows “I hold a valid pass” without showing which one." },
  { from: "nyampe", to: "nyampe", carries: "yes", who: "Nyampe checks", what: "It checks the proof against VeilPass’s current list on Stellar and learns two things: yes, and an ID made for this site." },
] as const;

const LIMITS = [
  ["It doesn’t make you anonymous.", "VeilPass saw your wallet when you got the pass. Cloudflare, which hosts Nyampe, sees your network address like any website’s host does."],
  ["A pass is not one person.", "Someone can get a second pass in another browser. That’s why the board shows the middle report, counts each pass once per row, and allows three reports a day."],
  ["It doesn’t prove what you hold today.", "VeilPass checked your balance when you got the pass."],
  ["Nobody checks the reports.", "The pass keeps out drive-by spam. It can’t tell whether a story is true."],
  ["Your ID lives in your browser.", "Clear it and you start over. The code you get after posting lets you take a report down anyway."],
] as const;

export function HowItWorks() {
  const [at, setAt] = useState(0);
  const step = STEPS[at]!;
  return (
    <div className="how-page">
      <div className="how-head">
        <h1>How the login works</h1>
        <p>On Stellar, an address is like a bank statement on a notice board. Whoever knows yours can see what you hold, what you were paid and when. If you had to post here with your address, one honest report would open all of that. So Nyampe asks a different question: do you use Stellar at all?</p>
      </div>

      <div className="walk">
        <div className="player">
          <div className="stage" aria-hidden="true">
            <div className="actors">
              {([["veilpass", "shield", "VeilPass"], ["you", "ewallet", "Your browser"], ["nyampe", "board", "Nyampe"]] as const).map(([name, icon, title]) => (
                <span key={name} data-on={step.from === name || step.to === name || undefined}><i><Icon name={icon} size={30} /></i>{title}</span>
              ))}
            </div>
            <i className="line" />
            <b key={at} className="parcel" style={vars({ "--from": SPOTS[step.from], "--to": SPOTS[step.to] })}>{step.carries}</b>
          </div>
          <div className="told-now">
            <p aria-live="polite"><b>{at + 1} of {STEPS.length}</b> {step.who}</p>
            <button type="button" className="button" onClick={() => setAt((at + 1) % STEPS.length)}>{at === STEPS.length - 1 ? "Start again" : "Next step"}<Icon name="arrow" size={20} /></button>
          </div>
        </div>
        <ol className="steps">
          {STEPS.map(({ who, what }, index) => (
            <li key={who} data-on={index === at || undefined}>
              <button type="button" aria-pressed={index === at} onClick={() => setAt(index)}><i aria-hidden="true">{index + 1}</i><b>{who}</b></button>
              <p>{what}</p>
            </li>
          ))}
        </ol>
      </div>

      <section className="limits" aria-labelledby="limits-title">
        <h2 id="limits-title">What this doesn’t do</h2>
        <dl>{LIMITS.map(([short, long]) => <div key={short}><dt>{short}</dt><dd>{long}</dd></div>)}</dl>
      </section>
    </div>
  );
}
