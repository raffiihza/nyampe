import { VeilPass } from "@veilpass/sdk";
import { useEffect, useRef, useState } from "react";

import type { AppConfig } from "../shared/api";
import { Hint } from "./hint";
import { Icon } from "./icons";
import { explain } from "./words";

const STEPS = [
  { title: "VeilPass opens in its own window", text: "It knows your pass from an earlier visit." },
  { title: "Your browser proves that you hold a pass", text: "The proof doesn’t say which one, or whose." },
  { title: "Nyampe lets you in", text: "It gets a yes and an ID made for this site." },
];

/** The login itself, with its three steps lighting up as they happen. */
export function LoginPanel({ config, onDone }: { config: AppConfig | null; onDone: () => Promise<unknown> }) {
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
  const busyWith = { idle: -1, window: 0, checking: 2 }[step];
  return (
    <div className="login">
      <ol>
        {STEPS.map(({ title, text }, index) => (
          <li key={title} data-state={index === busyWith ? "now" : index < busyWith ? "done" : undefined}>
            <i aria-hidden="true">{index < busyWith ? <Icon name="arrived" size={18} /> : index + 1}</i><b>{title}</b><span>{text}</span>
          </li>
        ))}
      </ol>
      <div className="login-go">
        <button type="button" className="button wide" disabled={!config || step !== "idle"} aria-busy={step !== "idle"} onClick={logIn}>
          {step === "idle" ? <Icon name="wallet" /> : <span className="spin" aria-hidden="true" />}{label}
        </button>
        <Hint />
      </div>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      <p className="keeps"><Icon name="shield" size={20} /><span>Nyampe never gets your wallet address or balance. VeilPass saw them once, when it gave you the pass.</span></p>
      {config && (
        <p className="first">
          <b>First time here?</b> Get a pass first, on a computer, with the Varial or xBull wallet on Stellar {config.network}. Your wallet needs at least 1 XLM.{" "}
          <a href={`${config.loginOrigin}/dashboard/enroll`} target="_blank" rel="noopener noreferrer">Get your pass from VeilPass</a>
        </p>
      )}
    </div>
  );
}

/** The same login in a window over the page. Every page can open it. */
export function LoginDialog({ open, config, onClose, onDone }: { open: boolean; config: AppConfig | null; onClose: () => void; onDone: () => Promise<unknown> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const box = dialog.current;
    if (!box || box.open === open) return;
    if (!open) box.close?.();
    else if (box.showModal) box.showModal();
    else box.setAttribute("open", "");
    // Otherwise the browser starts on the close button.
    if (open) box.querySelector("h2")?.focus();
  }, [open]);
  return (
    <dialog ref={dialog} className="window" aria-labelledby="login-title" onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      {open && (
        <div className="inside">
          <div className="window-head"><h2 id="login-title" tabIndex={-1}>Log in with your Stellar wallet</h2><button type="button" className="round" aria-label="Close" onClick={onClose}><Icon name="failed" /></button></div>
          <LoginPanel config={config} onDone={onDone} />
        </div>
      )}
    </dialog>
  );
}
