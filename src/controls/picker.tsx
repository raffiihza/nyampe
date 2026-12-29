import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { Icon } from "../icons";

type Option = readonly [key: string, text: string];
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * A list to pick one thing from. On a computer it opens under its button, on a phone it slides up from the bottom.
 * Keys: arrows, Home, End, Enter, Space and Escape. Long lists get a search box, short ones jump to the letter you type.
 */
export function Picker({ title, options, value, onChange, placeholder = "Choose", search = false, invalid, describedBy, hideTitle = false }: {
  title: string; options: Option[]; value: string; onChange: (value: string) => void;
  placeholder?: string; search?: boolean; invalid?: boolean; describedBy?: string; hideTitle?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => {
    const wanted = plain(query.trim());
    if (!wanted) return options;
    const starts = options.filter(([, text]) => plain(text).startsWith(wanted));
    return [...starts, ...options.filter((option) => !starts.includes(option) && plain(option[1]).includes(wanted))];
  }, [options, query]);
  const chosen = options.find(([key]) => key === value)?.[1];

  function show() {
    setQuery("");
    setAt(Math.max(0, options.findIndex(([key]) => key === value)));
    setOpen(true);
  }
  function close(backToButton = true) {
    setOpen(false);
    if (backToButton) button.current?.focus();
  }
  function choose(option: Option | undefined) {
    if (!option) return;
    onChange(option[0]);
    close();
  }

  useEffect(() => {
    if (!open) return;
    // On a touch screen the keyboard would cover the list at once, so the search box waits for a tap there.
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    (search && !touch ? box.current : list.current)?.focus();
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, search]);
  useEffect(() => { if (open) list.current?.children[at]?.scrollIntoView?.({ block: "nearest" }); }, [open, at]);

  function press(event: KeyboardEvent) {
    if ((event.target as Element).closest("button") && /^(Enter| )$/.test(event.key)) return; // That is the Close button.
    const last = shown.length - 1;
    const next = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last }[event.key];
    if (next !== undefined && !(event.target === box.current && /Home|End/.test(event.key))) { event.preventDefault(); setAt(next); }
    else if (event.key === "Enter" || (event.key === " " && event.target !== box.current)) { event.preventDefault(); choose(shown[at]); }
    else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === "Tab") close();
    else if (!search && event.key.length === 1) {
      const found = shown.findIndex(([, text], index) => index > at && plain(text).startsWith(plain(event.key)));
      const again = found < 0 ? shown.findIndex(([, text]) => plain(text).startsWith(plain(event.key))) : found;
      if (again >= 0) setAt(again);
    }
  }

  const active = shown[at] ? `${id}-${shown[at][0]}` : undefined;
  return (
    <div className="picker" ref={root} data-open={open || undefined}>
      <span id={`${id}-title`} className={hideTitle ? "unseen" : "title"}>{title}</span>
      <button
        ref={button} type="button" className="picked" data-empty={!chosen || undefined}
        aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id}-title ${id}-value`} aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onClick={() => (open ? close() : show())} onKeyDown={(event) => { if (!open && /^Arrow(Down|Up)$/.test(event.key)) { event.preventDefault(); show(); } }}
      >
        <span id={`${id}-value`}>{chosen ?? placeholder}</span><Icon name="down" />
      </button>
      {open && (
        <>
          <div className="shade" aria-hidden="true" onClick={() => close()} />
          <div className="sheet" onKeyDown={press}>
            <div className="sheet-head"><b aria-hidden="true">{title}</b><button type="button" className="plain" onClick={() => close()}>Close</button></div>
            {search && (
              <label className="find"><Icon name="search" /><span className="unseen">Search: {title}</span>
                <input ref={box} role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={active} autoComplete="off" spellCheck={false} placeholder="Type to search" value={query} onChange={(event) => { setQuery(event.target.value); setAt(0); }} />
              </label>
            )}
            <ul ref={list} id={`${id}-list`} role="listbox" aria-labelledby={`${id}-title`} tabIndex={search ? -1 : 0} aria-activedescendant={active}>
              {shown.map((option, index) => (
                <li key={option[0]} id={`${id}-${option[0]}`} role="option" aria-selected={option[0] === value} data-at={index === at || undefined} onPointerMove={() => { if (index !== at) setAt(index); }} onClick={() => choose(option)}>
                  <span>{option[1]}</span>{option[0] === value && <Icon name="arrived" size={20} />}
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p className="none" role="status">Nothing matches “{query}”.</p>}
          </div>
        </>
      )}
    </div>
  );
}
