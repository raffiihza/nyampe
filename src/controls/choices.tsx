import { Icon, type IconName } from "../icons";
import { vars } from "./style";

type Shared<Key extends string> = { name: string; options: Record<Key, string>; invalid?: boolean };

/** One answer out of a few, as tiles with a picture. Underneath they are normal radio buttons. */
export function Tiles<Key extends string>({ name, options, icons, value, onChange, tone }: Shared<Key> & { icons: Record<Key, IconName>; value: Key | ""; onChange: (value: Key) => void; tone?: boolean }) {
  return (
    <div className="tiles">
      {(Object.keys(options) as Key[]).map((key) => (
        <label key={key} data-tone={tone ? key : undefined}>
          <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} />
          <span><i className="badge"><Icon name={icons[key]} size={24} /></i>{options[key]}</span>
        </label>
      ))}
    </div>
  );
}

/** Two or three short answers in one bar. A light patch glides to the chosen one. */
export function Segments<Key extends string>({ title, name, options, value, onChange }: Shared<Key> & { title?: string; value: Key; onChange: (value: Key) => void }) {
  const keys = Object.keys(options) as Key[];
  return (
    <div className="segments" role={title ? "radiogroup" : undefined} aria-label={title} style={vars({ "--count": keys.length, "--at": keys.indexOf(value) })}>
      <i className="patch" aria-hidden="true" />
      {keys.map((key) => (
        <label key={key}><input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} /><span>{options[key]}</span></label>
      ))}
    </div>
  );
}

/** The last eight weeks as small calendar leaves. */
export function Weeks({ name, weeks, value, onChange }: { name: string; weeks: { key: string; top: string; main: string; full: string }[]; value: string; onChange: (value: string) => void }) {
  return (
    <div className="weeks">
      {weeks.map((week) => (
        <label key={week.key}>
          <input type="radio" name={name} value={week.key} checked={value === week.key} onChange={() => onChange(week.key)} aria-label={week.full} />
          <span aria-hidden="true"><small>{week.top}</small>{week.main}</span>
        </label>
      ))}
    </div>
  );
}

/** Things that can be on or off, each with a small switch. */
export function Switches<Key extends string>({ name, options, values, onChange }: Shared<Key> & { values: Key[]; onChange: (values: Key[]) => void }) {
  return (
    <div className="switches">
      {(Object.keys(options) as Key[]).map((key) => (
        <label key={key}>
          <input type="checkbox" role="switch" name={name} value={key} checked={values.includes(key)} onChange={(event) => onChange(event.target.checked ? [...values, key] : values.filter((other) => other !== key))} />
          <span>{options[key]}</span><i aria-hidden="true" />
        </label>
      ))}
    </div>
  );
}
