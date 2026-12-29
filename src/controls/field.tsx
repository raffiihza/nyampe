import { useId, type InputHTMLAttributes, type ReactNode } from "react";

import { Icon } from "../icons";

/** A text box whose title moves up out of the way when you type. */
export function Field({ title, unit, hint, done, ...input }: { title: string; unit?: ReactNode; hint?: string; done?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, "title" | "placeholder">) {
  const id = useId();
  return (
    <div className="field" data-done={done || undefined}>
      <div className="box">
        <input id={id} placeholder=" " autoComplete="off" aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
        <label htmlFor={id}>{title}</label>
        {unit && <span className="unit" aria-hidden="true">{unit}</span>}
        <span className="tick" aria-hidden="true"><Icon name="arrived" size={20} /></span>
      </div>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export const CODE_LENGTH = 16;
/** "abcdefghjklm" becomes "ABCD-EFGH-JKLM". */
export const tidyCode = (text: string) => (text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH).match(/.{1,4}/g) ?? []).join("-");

/** The box for a report's code. It puts the dashes in by itself and fills one bar for every four letters. */
export function CodeField({ title, value, onChange }: { title: string; value: string; onChange: (value: string) => void }) {
  const letters = value.replaceAll("-", "").length;
  return (
    <div className="code-field">
      <Field title={title} name="receipt" value={value} onChange={(event) => onChange(tidyCode(event.target.value))} spellCheck={false} autoCapitalize="characters" done={letters === CODE_LENGTH} hint="16 letters and numbers, like ABCD-EFGH-JKLM-NPQR" />
      <span className="bars" aria-hidden="true">{[0, 1, 2, 3].map((group) => <i key={group}><b className={`fill-${Math.min(4, Math.max(0, letters - group * 4))}`} /></i>)}</span>
    </div>
  );
}
