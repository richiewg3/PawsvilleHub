import { useCallback, useMemo, useRef, useState } from "react";
import { PortalShell } from "../components/PortalShell";
import { usePersistentState } from "../lib/usePersistentState";
import {
  DEFAULT_OPTIONS,
  InvalidPatternError,
  PRESETS,
  buildRegex,
  countMatches,
  replaceAll,
  replaceFirst,
  runRules,
  type ReplaceOptions,
  type Rule,
} from "../lib/findReplace";

/**
 * Find & Replace — a genuinely useful, fully-local text utility with regex,
 * batch rules, presets, undo/redo and file import/export.
 */

const MAX_CHARS = 5_000_000; // guard against pathological files

export default function FindReplace() {
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [opts, setOpts] = useState<ReplaceOptions>(DEFAULT_OPTIONS);
  const [rules, setRules] = usePersistentState<Rule[]>("fr-rules", []);
  const [savePresets, setSavePresets] = usePersistentState<boolean>("fr-savetext", false);
  const [savedText, setSavedText] = usePersistentState<string>("fr-text", "");
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");

  // Undo / redo stacks of the text area content.
  const undoStack = useRef<string[]>([]);
  const redoStack = useRef<string[]>([]);
  const [, forceRerender] = useState(0);

  const pushHistory = useCallback((prev: string) => {
    undoStack.current.push(prev);
    if (undoStack.current.length > 100) undoStack.current.shift();
    redoStack.current = [];
    forceRerender((n) => n + 1);
  }, []);

  const applyText = useCallback(
    (next: string, message: string) => {
      pushHistory(text);
      setText(next);
      setStatus(message);
      if (savePresets) setSavedText(next);
    },
    [text, pushHistory, savePresets, setSavedText],
  );

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (prev === undefined) return;
    redoStack.current.push(text);
    setText(prev);
    setStatus("Undid last change");
    forceRerender((n) => n + 1);
  }, [text]);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (next === undefined) return;
    undoStack.current.push(text);
    setText(next);
    setStatus("Redid change");
    forceRerender((n) => n + 1);
  }, [text]);

  // Live match count + regex validity.
  const matchInfo = useMemo(() => {
    if (!find) return { count: 0, valid: true };
    try {
      buildRegex(find, opts);
      return { count: countMatches(text, find, opts), valid: true };
    } catch (e) {
      return { count: 0, valid: false, message: e instanceof InvalidPatternError ? e.message : "Invalid pattern" };
    }
  }, [text, find, opts]);

  // Preview: highlight the first ~200 matches in the source.
  const preview = useMemo(() => {
    if (!find || !matchInfo.valid) return null;
    try {
      const re = buildRegex(find, opts);
      const parts: { text: string; hit: boolean }[] = [];
      let last = 0;
      let n = 0;
      for (const m of text.matchAll(re)) {
        if (m.index == null) continue;
        if (n++ > 300) break;
        if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false });
        parts.push({ text: m[0], hit: true });
        last = m.index + m[0].length;
        if (m[0].length === 0) last++; // avoid infinite on zero-width
      }
      parts.push({ text: text.slice(last), hit: false });
      return parts;
    } catch {
      return null;
    }
  }, [text, find, opts, matchInfo.valid]);

  const doReplaceFirst = () => {
    if (!guardValid()) return;
    const { result, count } = replaceFirst(text, find, replace, opts);
    applyText(result, count ? "Replaced first match" : "No match found");
  };
  const doReplaceAll = () => {
    if (!guardValid()) return;
    const { result, count } = replaceAll(text, find, replace, opts);
    applyText(result, `Replaced ${count} match${count === 1 ? "" : "es"}`);
  };

  const guardValid = () => {
    if (!matchInfo.valid) {
      setError(matchInfo.message ?? "Invalid regular expression");
      return false;
    }
    setError("");
    return true;
  };

  const runBatch = () => {
    if (rules.length === 0) {
      setStatus("No rules to run — add some below");
      return;
    }
    const { result, total } = runRules(text, rules, opts);
    applyText(result, `Batch applied — ${total} replacement${total === 1 ? "" : "s"}`);
  };

  const applyPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    try {
      const result = preset.run(text);
      applyText(result, `Applied: ${preset.label}`);
    } catch {
      setError("Preset failed on this input");
    }
  };

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied result to clipboard");
    } catch {
      setStatus("Copy failed — select the text and copy manually");
    }
  };

  const clearAll = () => {
    if (text && !confirm("Clear all text?")) return;
    applyText("", "Cleared");
  };

  // ---- File import / export ----
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const loadFile = (file: File) => {
    setError("");
    if (file.size > MAX_CHARS) {
      setError(`File is too large (${(file.size / 1e6).toFixed(1)} MB). Limit is ${MAX_CHARS / 1e6} MB.`);
      return;
    }
    const isText = file.type.startsWith("text/") || /\.(txt|md|csv|json|log|xml|html?|js|ts|css)$/i.test(file.name);
    if (!isText && file.type !== "") {
      setError("That doesn't look like a text file. Only plain-text files are supported.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      applyText(content, `Loaded ${file.name}`);
    };
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsText(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  };

  const exportFile = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "find-replace-result.txt";
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Exported result as text file");
  };

  const onTextChange = (v: string) => {
    setText(v);
    if (savePresets) setSavedText(v);
  };

  const restoreSession = () => {
    if (savedText) applyText(savedText, "Restored saved text");
  };

  return (
    <PortalShell title="Find & Replace" subtitle="local text utility" accent="#ff9ff3" escapeToHub>
      <div className="fr">
        {/* Controls */}
        <div className="glass fr-controls">
          <div className="fr-fields">
            <div className="fr-field">
              <label htmlFor="fr-find">Find</label>
              <input
                id="fr-find"
                className={`field ${!matchInfo.valid ? "field-error" : ""}`}
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder={opts.regex ? "regular expression" : "text to find"}
                spellCheck={false}
              />
            </div>
            <div className="fr-field">
              <label htmlFor="fr-replace">Replace</label>
              <input
                id="fr-replace"
                className="field"
                value={replace}
                onChange={(e) => setReplace(e.target.value)}
                placeholder={opts.regex ? "use $1 for groups" : "replacement text"}
                spellCheck={false}
              />
            </div>
          </div>

          <div className="fr-actions">
            <button type="button" className="btn btn-sm" onClick={doReplaceFirst} disabled={!find}>
              Replace first
            </button>
            <button type="button" className="btn btn-sm primary" onClick={doReplaceAll} disabled={!find}>
              Replace all
            </button>
            <span className="fr-count" aria-live="polite">
              {find ? (matchInfo.valid ? `${matchInfo.count} match${matchInfo.count === 1 ? "" : "es"}` : "invalid pattern") : ""}
            </span>
          </div>

          <div className="fr-options" role="group" aria-label="Matching options">
            <Toggle label="Case sensitive" checked={opts.caseSensitive} onChange={(v) => setOpts((o) => ({ ...o, caseSensitive: v }))} />
            <Toggle label="Whole word" checked={opts.wholeWord} onChange={(v) => setOpts((o) => ({ ...o, wholeWord: v }))} />
            <Toggle label="Regex" checked={opts.regex} onChange={(v) => setOpts((o) => ({ ...o, regex: v }))} />
            <Toggle label="Multiline" checked={opts.multiline} onChange={(v) => setOpts((o) => ({ ...o, multiline: v }))} />
            <Toggle label="Preserve case" checked={opts.preserveCase} onChange={(v) => setOpts((o) => ({ ...o, preserveCase: v }))} />
          </div>

          <div className="fr-toolbar">
            <button type="button" className="btn btn-sm" onClick={undo} disabled={undoStack.current.length === 0}>
              ↶ Undo
            </button>
            <button type="button" className="btn btn-sm" onClick={redo} disabled={redoStack.current.length === 0}>
              ↷ Redo
            </button>
            <button type="button" className="btn btn-sm" onClick={copyResult} disabled={!text}>
              Copy
            </button>
            <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
              Import
            </button>
            <button type="button" className="btn btn-sm" onClick={exportFile} disabled={!text}>
              Export
            </button>
            <button type="button" className="btn btn-sm" onClick={clearAll} disabled={!text}>
              Clear
            </button>
            <input ref={fileRef} type="file" accept=".txt,.md,.csv,.json,.log,.xml,.html,.htm,text/*" hidden onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
          </div>

          {error && (
            <p className="fr-error" role="alert">
              ⚠ {error}
            </p>
          )}
          <p className="fr-status" role="status" aria-live="polite">
            {status}
          </p>
        </div>

        {/* Editor + preview */}
        <div className="fr-panes">
          <div className="fr-pane">
            <div className="fr-pane-head">
              <span>Text {text ? `· ${text.length.toLocaleString()} chars` : ""}</span>
              <label className="fr-save-toggle">
                <input type="checkbox" checked={savePresets} onChange={(e) => setSavePresets(e.target.checked)} />
                Remember text on this device
              </label>
            </div>
            <textarea
              className={`field fr-textarea ${dragOver ? "drag" : ""}`}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              placeholder="Paste or type text here, or drop a text file…"
              spellCheck={false}
              aria-label="Text to process"
            />
            {savedText && !text && (
              <button type="button" className="btn btn-sm fr-restore" onClick={restoreSession}>
                Restore previous session
              </button>
            )}
          </div>

          <div className="fr-pane">
            <div className="fr-pane-head">
              <span>Preview {find && matchInfo.valid ? `· ${matchInfo.count} highlighted` : ""}</span>
            </div>
            <div className="field fr-preview" aria-label="Match preview">
              {preview ? (
                preview.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))
              ) : (
                <span className="fr-preview-empty">{text ? "Enter a search term to preview matches." : "Preview of matches appears here."}</span>
              )}
            </div>
          </div>
        </div>

        {/* Presets */}
        <div className="glass fr-presets">
          <h2 className="fr-h2">One-click transforms</h2>
          <div className="fr-preset-grid">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className="btn btn-sm" onClick={() => applyPreset(p.id)} disabled={!text}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Batch rules */}
        <BatchRules rules={rules} setRules={setRules} onRun={runBatch} hasText={!!text} />
      </div>

      <style>{`
        .fr { display: flex; flex-direction: column; gap: 16px; }
        .fr-controls { padding: 16px; display: flex; flex-direction: column; gap: 14px; }
        .fr-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .fr-field { display: flex; flex-direction: column; gap: 5px; }
        .field-error { border-color: #ff6b6b !important; }
        .fr-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .fr-count { font-size: 0.82rem; color: var(--text-dim); }
        .fr-options { display: flex; gap: 8px; flex-wrap: wrap; }
        .fr-toolbar { display: flex; gap: 8px; flex-wrap: wrap; }
        .fr-error { color: #ff8a8a; font-size: 0.85rem; margin: 0; }
        .fr-status { color: var(--text-faint); font-size: 0.8rem; margin: 0; min-height: 1em; }
        .fr-panes { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .fr-pane { display: flex; flex-direction: column; gap: 6px; }
        .fr-pane-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: var(--text-dim); gap: 10px; }
        .fr-save-toggle { display: inline-flex; align-items: center; gap: 6px; font-size: 0.76rem; cursor: pointer; }
        .fr-textarea { min-height: 320px; resize: vertical; font-family: var(--mono); font-size: 0.85rem; line-height: 1.5; white-space: pre; overflow: auto; }
        .fr-textarea.drag { border-color: var(--cyan); box-shadow: 0 0 0 2px color-mix(in srgb, var(--cyan) 40%, transparent); }
        .fr-preview { min-height: 320px; max-height: 480px; overflow: auto; font-family: var(--mono); font-size: 0.85rem; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
        .fr-preview mark { background: color-mix(in srgb, #ff9ff3 45%, transparent); color: var(--text); border-radius: 3px; }
        .fr-preview-empty { color: var(--text-faint); }
        .fr-restore { align-self: flex-start; }
        .fr-presets { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .fr-h2 { font-size: 1rem; }
        .fr-preset-grid { display: flex; gap: 8px; flex-wrap: wrap; }
        @media (max-width: 760px) {
          .fr-fields { grid-template-columns: 1fr; }
          .fr-panes { grid-template-columns: 1fr; }
        }
      `}</style>
    </PortalShell>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`fr-toggle ${checked ? "on" : ""}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
      <style>{`
        .fr-toggle { display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border); font-size: 0.8rem; cursor: pointer; user-select: none; transition: all 0.15s ease; }
        .fr-toggle.on { border-color: color-mix(in srgb, var(--accent) 55%, transparent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
        .fr-toggle input { accent-color: var(--accent); }
      `}</style>
    </label>
  );
}

function BatchRules({
  rules,
  setRules,
  onRun,
  hasText,
}: {
  rules: Rule[];
  setRules: (updater: (prev: Rule[]) => Rule[]) => void;
  onRun: () => void;
  hasText: boolean;
}) {
  const add = () =>
    setRules((r) => [...r, { id: `rule-${Date.now().toString(36)}`, find: "", replace: "", enabled: true }]);
  const update = (id: string, patch: Partial<Rule>) => setRules((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const remove = (id: string) => setRules((r) => r.filter((x) => x.id !== id));
  const move = (id: string, dir: -1 | 1) =>
    setRules((r) => {
      const i = r.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= r.length) return r;
      const copy = r.slice();
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  return (
    <div className="glass fr-batch">
      <div className="fr-batch-head">
        <h2 className="fr-h2">Batch replacements</h2>
        <div className="fr-batch-actions">
          <button type="button" className="btn btn-sm" onClick={add}>
            + Add rule
          </button>
          <button type="button" className="btn btn-sm primary" onClick={onRun} disabled={rules.length === 0 || !hasText}>
            Run all rules in order
          </button>
        </div>
      </div>
      {rules.length === 0 ? (
        <p className="fr-batch-empty">No rules yet. Rules run top-to-bottom on the text above.</p>
      ) : (
        <ol className="fr-batch-list">
          {rules.map((rule, i) => (
            <li key={rule.id} className="fr-batch-row">
              <span className="fr-batch-num">{i + 1}</span>
              <label className="fr-batch-enable">
                <input type="checkbox" checked={rule.enabled} onChange={(e) => update(rule.id, { enabled: e.target.checked })} aria-label={`Rule ${i + 1} enabled`} />
              </label>
              <input className="field" value={rule.find} onChange={(e) => update(rule.id, { find: e.target.value })} placeholder="find" aria-label={`Rule ${i + 1} find`} />
              <span className="fr-batch-arrow" aria-hidden>→</span>
              <input className="field" value={rule.replace} onChange={(e) => update(rule.id, { replace: e.target.value })} placeholder="replace" aria-label={`Rule ${i + 1} replace`} />
              <div className="fr-batch-move">
                <button type="button" className="btn btn-sm" onClick={() => move(rule.id, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                <button type="button" className="btn btn-sm" onClick={() => move(rule.id, 1)} disabled={i === rules.length - 1} aria-label="Move down">↓</button>
                <button type="button" className="btn btn-sm" onClick={() => remove(rule.id)} aria-label="Delete rule">✕</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <style>{`
        .fr-batch { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .fr-batch-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .fr-batch-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .fr-batch-empty { color: var(--text-faint); font-size: 0.85rem; margin: 0; }
        .fr-batch-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
        .fr-batch-row { display: grid; grid-template-columns: auto auto 1fr auto 1fr auto; gap: 8px; align-items: center; }
        .fr-batch-num { font-family: var(--mono); color: var(--text-faint); font-size: 0.8rem; width: 18px; }
        .fr-batch-arrow { color: var(--text-dim); }
        .fr-batch-move { display: flex; gap: 4px; }
        @media (max-width: 640px) {
          .fr-batch-row { grid-template-columns: auto auto 1fr; grid-auto-rows: auto; }
          .fr-batch-arrow { display: none; }
          .fr-batch-move { grid-column: 1 / -1; justify-content: flex-end; }
        }
      `}</style>
    </div>
  );
}
