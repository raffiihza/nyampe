import { VeilPass } from "@veilpass/sdk";
import { useState } from "react";

import type { AppConfig } from "../shared/api";
import { explain } from "./words";

export function LoginBox({ config, onDone }: { config: AppConfig | null; onDone: () => Promise<void> }) {
  const [step, setStep] = useState<"idle" | "window" | "checking">("idle");
  const [trouble, setTrouble] = useState("");

  /** The window has to open in the same moment as the click, or the browser blocks it. So nothing is awaited first. */
  async function logIn() {
    if (!config) return;
    setTrouble("");
    setStep("window");
    try {
      await new VeilPass({ loginOrigin: config.loginOrigin }).login({ gateId: config.gateId, onVerifying: () => setStep("checking") });
      await onDone();
    } catch (error) {
      setTrouble(explain(error));
    } finally {
      setStep("idle");
    }
  }

  const label = { idle: "Log in with VeilPass", window: "Waiting for the VeilPass window", checking: "Checking your proof" }[step];
  return (
    <div className="login">
      <h2>Log in without showing your wallet</h2>
      <p>VeilPass checked once that your wallet holds at least 1 XLM. Nyampe only learns that you have a valid pass, and gets an ID that works on this site alone. Your address stays with VeilPass.</p>
      <button type="button" className="button" disabled={!config || step !== "idle"} aria-busy={step !== "idle"} onClick={logIn}>{label}</button>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      {config && (
        <p className="small">
          First time? You need a computer and the Varial or xBull wallet on Stellar {config.network}. <a href={`${config.loginOrigin}/dashboard/enroll`} target="_blank" rel="noopener noreferrer">Get your pass from VeilPass</a>, then come back here.
        </p>
      )}
    </div>
  );
}
