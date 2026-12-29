const STEPS = [
  { who: "You and VeilPass, once", what: "You sign a message with your wallet. VeilPass checks that you hold at least 1 XLM and puts a pass in your browser. It is valid for 30 days." },
  { who: "Nyampe asks", what: "When you log in, Nyampe sends a random question that works once and only for this site." },
  { who: "Your browser proves", what: "It answers with a zero-knowledge proof: maths that shows “I hold a valid pass” without showing which one." },
  { who: "Nyampe checks", what: "It checks the proof against VeilPass’s current list on Stellar and learns two things: yes, and an ID made for this site." },
];

export function HowItWorks() {
  return (
    <article>
      <h1>How it works</h1>
      <p>On Stellar, an address is like a bank statement on a notice board. Whoever knows yours can see what you hold, what you were paid and when. If you had to post here with your address, one honest report would open all of that. So Nyampe asks a different question: do you use Stellar at all?</p>
      <ol className="steps">{STEPS.map((step) => <li key={step.who}><b>{step.who}</b><span>{step.what}</span></li>)}</ol>

      <h2>What this doesn’t do</h2>
      <ul className="limits">
        <li><b>It doesn’t make you anonymous.</b> VeilPass saw your wallet when you got the pass. Cloudflare, which hosts Nyampe, sees your network address like any website’s host does.</li>
        <li><b>A pass is not one person.</b> Someone can get a second pass in another browser. That’s why the board shows the middle report, counts each pass once per row, and allows three reports a day.</li>
        <li><b>It doesn’t prove what you hold today.</b> VeilPass checked your balance when you got the pass.</li>
        <li><b>Nobody checks the reports.</b> The pass keeps out drive-by spam. It can’t tell whether a story is true.</li>
        <li><b>Your ID lives in your browser.</b> Clear it and you start over. The code you get after posting lets you take a report down anyway.</li>
      </ul>
    </article>
  );
}
