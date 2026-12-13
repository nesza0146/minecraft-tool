import { useState, type ReactNode } from "react";
import { Check, Clipboard, Download, Terminal } from "lucide-react";
import { download, type State } from "./workspace";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function str(state: State, key: string, fallback = "") {
  return typeof state[key] === "string" ? state[key] : fallback;
}
export function TextField({
  label,
  value,
  change,
  multiline = false,
  type = "text",
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  multiline?: boolean;
  type?: string;
}) {
  return (
    <Field label={label}>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => change(e.target.value)}
          spellCheck={false}
        />
      ) : (
        <input
          value={value}
          type={type}
          onChange={(e) => change(e.target.value)}
          spellCheck={false}
        />
      )}
    </Field>
  );
}
export function Panel({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <h2>{title}</h2>
      <div className="panel-inner">{children}</div>
    </section>
  );
}
export type Result = { value?: string; error?: string };
export function evaluate(make: () => string): Result {
  try {
    return { value: make() };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "The current input could not be processed.",
    };
  }
}
export function Output({
  result,
  name = "command",
  extension = "mcfunction",
  canDownload = true,
  description,
}: {
  result: Result;
  name?: string;
  extension?: string;
  canDownload?: boolean;
  description?: string;
}) {
  const [status, setStatus] = useState({ value: "", message: "" });
  const [wrap, setWrap] = useState(true);
  const value = result.value ?? "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus({
        value,
        message: name[0].toUpperCase() + name.slice(1) + " copied",
      });
    } catch {
      setStatus({
        value,
        message:
          "Clipboard unavailable. Select the output and copy it manually.",
      });
    }
  }
  return (
    <Panel title="Generated output" className="output-panel">
      <div className="output-menu">
        <span>
          <Terminal size={15} />{" "}
          {extension === "mcfunction"
            ? "MINECRAFT COMMAND"
            : extension.toUpperCase()}
        </span>
        <label>
          <input
            type="checkbox"
            checked={wrap}
            onChange={(e) => setWrap(e.target.checked)}
          />{" "}
          Wrap lines
        </label>
      </div>
      <pre
        tabIndex={0}
        aria-label="Generated output"
        className={wrap ? "wrap" : undefined}
      >
        {value || "Output appears here once the input is valid."}
      </pre>
      {description && <p className="note">{description}</p>}
      <div className="output-count">
        {value.length.toLocaleString()} characters
      </div>
      <div className="actions">
        <button className="primary" disabled={!value} onClick={copy}>
          <Clipboard size={15} /> Copy {name}
        </button>
        {canDownload && (
          <button
            disabled={!value}
            onClick={() =>
              download(
                `craftsyntax.${extension}`,
                extension === "mcfunction"
                  ? value.replace(/^\//gm, "") + "\n"
                  : value,
              )
            }
          >
            <Download size={15} /> Download{" "}
            {extension === "mcfunction" ? "function" : extension.toUpperCase()}
          </button>
        )}
      </div>
      <div className="feedback" role="status">
        {result.error || (status.value === value ? status.message : "")}
      </div>
      {extension === "mcfunction" && value.length > 256 && (
        <p className="note">
          For commands beyond your chat input limit, use a command block or a
          function file where supported.
        </p>
      )}
    </Panel>
  );
}
export function CheckField({
  label,
  checked,
  change,
}: {
  label: string;
  checked: boolean;
  change: (checked: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => change(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}
export function Status({ children }: { children: ReactNode }) {
  return (
    <p className="status">
      <Check size={15} />
      {children}
    </p>
  );
}
