import { useId, useState } from "react";

import { Icon } from "./icons";

export const VEILPASS_HINT = "VeilPass is a private login. Nyampe never sees your wallet address or balance.";

/** A small info button. Hover, focus or a tap shows the short VeilPass note. */
export function Hint({ text = VEILPASS_HINT }: { text?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className="hint" data-open={open || undefined}>
      <button
        type="button"
        className="hint-btn"
        aria-label="About VeilPass"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        onBlur={() => setOpen(false)}
      >
        <Icon name="how" size={18} />
      </button>
      <span id={id} className="hint-text" role="tooltip">{text}</span>
    </span>
  );
}
