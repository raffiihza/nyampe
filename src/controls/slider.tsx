import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { Icon } from "../icons";
import { vars } from "./style";

/**
 * The sliders are real range inputs with their own look on top. That way touch, arrow keys and screen readers work
 * the way each device does it.
 */
function Rail({ at, set, bubble, children }: { at: number; set: boolean; bubble?: ReactNode; children: ReactNode }) {
  return (
    <div className="rail" data-set={set || undefined} style={vars({ "--at": at })}>
      <span className="track" aria-hidden="true"><i /></span>
      {bubble !== undefined && <span className="bubble" aria-hidden="true">{bubble}</span>}
      {children}
    </div>
  );
}

/** A few named stops, like "Under $20" to "Over $500". Nothing is chosen until the person moves or taps it. */
export function StopSlider<Key extends string>({ title, stops, value, onChange, invalid, describedBy }: { title: string; stops: Record<Key, string>; value: Key | ""; onChange: (value: Key) => void; invalid?: boolean; describedBy?: string }) {
  const keys = Object.keys(stops) as Key[];
  const index = value ? keys.indexOf(value) : -1;
  const choose = (next: number) => onChange(keys[next]!);

  /** The input already stands at the first stop, so choosing that one makes no change event. */
  const chooseFirst = () => { if (index < 0) choose(0); };
  const press = (event: KeyboardEvent) => {
    if (index < 0 && /^(Arrow|Home|Enter| )/.test(event.key)) { event.preventDefault(); chooseFirst(); }
  };

  return (
    <div className="slider stops">
      <span className="now" data-set={index >= 0 || undefined} aria-hidden="true">{index < 0 ? "Slide or tap" : stops[keys[index]!]}</span>
      <Rail at={Math.max(index, 0) / (keys.length - 1)} set={index >= 0}>
        <span className="dots" aria-hidden="true">{keys.map((key, at) => <i key={key} data-past={at <= index || undefined} />)}</span>
        <input
          type="range" min={0} max={keys.length - 1} step={1} value={Math.max(index, 0)}
          aria-label={title} aria-valuetext={index < 0 ? "Not chosen yet" : stops[keys[index]!]} aria-invalid={invalid || undefined} aria-describedby={describedBy}
          onChange={(event) => choose(Number(event.target.value))} onPointerUp={chooseFirst} onKeyDown={press}
        />
      </Rail>
      <div className="stop-names" aria-hidden="true">
        {keys.map((key, at) => <span key={key} data-on={at === index || undefined} style={vars({ "--at": at / (keys.length - 1) })} onClick={() => choose(at)}>{stops[key]}</span>)}
      </div>
    </div>
  );
}

const FULL = 1_000;
const toPlace = (percent: number, max: number) => Math.sqrt(percent / max) * FULL;
const toPercent = (place: number, max: number) => Math.round((place / FULL) ** 2 * max * 2) / 2;

/**
 * A percentage in steps of 0.5. Most cash-outs cost a few percent, so the low end gets most of the room: 0 to 10%
 * takes almost half of the slider. The buttons above it move one step at a time.
 */
export function PercentSlider({ title, max, value, onChange, invalid, describedBy }: { title: string; max: number; value: number | null; onChange: (value: number) => void; invalid?: boolean; describedBy?: string }) {
  const dragging = useRef(false);
  const now = value ?? 0;
  const set = (next: number) => onChange(Math.min(max, Math.max(0, next)));

  function move(place: number) {
    const next = toPercent(place, max);
    // A screen reader moves in small jumps of its own. Make sure that each one changes the number.
    if (next === value && !dragging.current) set(now + Math.sign(place - toPlace(now, max)) * 0.5);
    else set(next);
  }
  function press(event: KeyboardEvent) {
    const next = { ArrowRight: now + 0.5, ArrowUp: now + 0.5, ArrowLeft: now - 0.5, ArrowDown: now - 0.5, PageUp: now + 5, PageDown: now - 5, Home: 0, End: max }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
  }

  return (
    <div className="slider percent">
      <div className="readout">
        <button type="button" className="step" aria-label="Half a percent less" disabled={now === 0} onClick={() => set(now - 0.5)}><Icon name="minus" /></button>
        <span aria-hidden="true">{value === null ? <small>Slide, or tap plus</small> : <b key={value}>{value}%</b>}</span>
        <button type="button" className="step" aria-label="Half a percent more" disabled={now === max} onClick={() => set(now + 0.5)}><Icon name="plus" /></button>
      </div>
      <Rail at={toPlace(now, max) / FULL} set={value !== null}>
        <input
          type="range" min={0} max={FULL} step={1} value={toPlace(now, max)}
          aria-label={title} aria-valuetext={value === null ? "Not set yet" : `${value} percent`} aria-invalid={invalid || undefined} aria-describedby={describedBy}
          onPointerDown={() => { dragging.current = true; }}
          onPointerUp={() => { dragging.current = false; if (value === null) set(0); }}
          onPointerCancel={() => { dragging.current = false; }}
          onChange={(event) => move(Number(event.target.value))} onKeyDown={press}
        />
      </Rail>
      <div className="marks" aria-hidden="true">{[0, 1, 5, 10, 25, max].map((mark) => <span key={mark} style={vars({ "--at": toPlace(mark, max) / FULL })}>{mark}%</span>)}</div>
    </div>
  );
}

/** Slides through a fixed list of amounts, so that $20 and $1,000 are equally easy to hit. */
export function AmountSlider({ title, amounts, index, onChange, text }: { title: string; amounts: readonly number[]; index: number; onChange: (index: number) => void; text: (amount: number) => string }) {
  return (
    <div className="slider amount">
      <Rail at={index / (amounts.length - 1)} set bubble={text(amounts[index]!)}>
        <input type="range" min={0} max={amounts.length - 1} step={1} value={index} aria-label={title} aria-valuetext={text(amounts[index]!)} onChange={(event) => onChange(Number(event.target.value))} />
      </Rail>
      <div className="ends" aria-hidden="true"><span>{text(amounts[0]!)}</span><span>{text(amounts.at(-1)!)}</span></div>
    </div>
  );
}
