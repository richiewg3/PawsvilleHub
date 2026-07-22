import { useEffect, useMemo, useState } from "react";
import { PortalShell } from "../components/PortalShell";
import { usePersistentState } from "../lib/usePersistentState";
import { localDayKey, formatLongDate } from "../lib/dateKey";
import { useSettings } from "../lib/settings";

/**
 * Daily Casino Rewards Tracker — a configurable checklist of reward links.
 * Completion state resets automatically when the local calendar day changes.
 */

interface CasinoEntry {
  id: string;
  name: string;
  reward: string;
  link: string;
  resetTime?: string;
}

interface EntryState {
  done: boolean;
  note: string;
}

/** Placeholder entries — edit these (or via the UI) to add real casinos. */
const DEFAULT_ENTRIES: CasinoEntry[] = [
  { id: "lucky-nova", name: "Lucky Nova", reward: "Daily mystery bonus", link: "https://example.com/lucky-nova", resetTime: "00:00 UTC" },
  { id: "golden-spin", name: "Golden Spin", reward: "Free daily chest", link: "https://example.com/golden-spin" },
  { id: "moonlight", name: "Moonlight Casino", reward: "Five free spins", link: "https://example.com/moonlight", resetTime: "06:00 local" },
  { id: "royal-clover", name: "Royal Clover", reward: "Daily coin reward", link: "https://example.com/royal-clover" },
  { id: "neon-jackpot", name: "Neon Jackpot", reward: "Mystery reward", link: "https://example.com/neon-jackpot" },
];

interface StoredData {
  day: string;
  states: Record<string, EntryState>;
  entries: CasinoEntry[];
}

type Filter = "all" | "remaining" | "done";

function isStored(v: unknown): v is StoredData {
  return typeof v === "object" && v != null && "day" in v && "states" in v;
}

export default function CasinoTracker() {
  const { playSound } = useSettings();
  const today = localDayKey();

  const [data, setData] = usePersistentState<StoredData>(
    "casino",
    { day: today, states: {}, entries: DEFAULT_ENTRIES },
    isStored,
  );

  // Reset completion when the local day has changed (works after overnight close).
  useEffect(() => {
    if (data.day !== today) {
      setData((d) => ({ day: today, states: {}, entries: d.entries ?? DEFAULT_ENTRIES }));
    }
    // Re-check at the next midnight in case the tab stays open.
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
    const ms = nextMidnight.getTime() - now.getTime();
    const timer = window.setTimeout(() => {
      const fresh = localDayKey();
      setData((d) => ({ day: fresh, states: {}, entries: d.entries ?? DEFAULT_ENTRIES }));
    }, Math.min(ms, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [data.day, today, setData]);

  const entries = data.entries ?? DEFAULT_ENTRIES;
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState(false);

  const getState = (id: string): EntryState => data.states[id] ?? { done: false, note: "" };

  const setEntryState = (id: string, patch: Partial<EntryState>) => {
    setData((d) => ({
      ...d,
      day: today,
      states: { ...d.states, [id]: { ...getStateFrom(d, id), ...patch } },
    }));
  };

  const completed = entries.filter((e) => getState(e.id).done).length;
  const remaining = entries.length - completed;
  const progress = entries.length ? Math.round((completed / entries.length) * 100) : 0;

  const visible = useMemo(() => {
    return entries.filter((e) => {
      const done = getState(e.id).done;
      if (filter === "remaining") return !done;
      if (filter === "done") return done;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, filter, data.states]);

  const toggleDone = (id: string) => {
    const now = getState(id).done;
    setEntryState(id, { done: !now });
    playSound(now ? "pop" : "click");
  };

  const markAll = () => {
    setData((d) => {
      const states = { ...d.states };
      for (const e of entries) states[e.id] = { ...getStateFrom(d, e.id), done: true };
      return { ...d, day: today, states };
    });
    playSound("open");
  };

  const resetDay = () => {
    setData((d) => ({ ...d, day: today, states: {} }));
  };

  const openAllUnclaimed = () => {
    const unclaimed = entries.filter((e) => !getState(e.id).done);
    if (unclaimed.length === 0) return;
    let blocked = 0;
    for (const e of unclaimed) {
      const w = window.open(e.link, "_blank", "noopener,noreferrer");
      if (!w) blocked++;
    }
    if (blocked > 0) {
      alert(
        `Your browser blocked ${blocked} popup${blocked > 1 ? "s" : ""}. Allow popups for this site to open all unclaimed links at once.`,
      );
    }
  };

  return (
    <PortalShell title="Daily Casino Rewards Tracker" subtitle="reward checklist" accent="#ffd166">
      <div className="casino">
        <div className="glass casino-summary">
          <div className="cs-date">
            <span className="cs-day">{formatLongDate()}</span>
            <span className="cs-sub">Resets automatically at local midnight</span>
          </div>
          <div className="cs-stats">
            <div className="cs-stat">
              <strong>{completed}</strong>
              <span>done</span>
            </div>
            <div className="cs-stat">
              <strong>{remaining}</strong>
              <span>left</span>
            </div>
            <div className="cs-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Daily completion">
              <div className="cs-progress-fill" style={{ width: `${progress}%` }} />
              <span className="cs-progress-label">{progress}%</span>
            </div>
          </div>
        </div>

        <div className="casino-toolbar">
          <div className="seg" role="group" aria-label="Filter entries">
            {(["all", "remaining", "done"] as Filter[]).map((f) => (
              <button key={f} type="button" className={filter === f ? "active" : ""} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === "all" ? "All" : f === "remaining" ? "Remaining" : "Completed"}
              </button>
            ))}
          </div>
          <div className="casino-actions">
            <button type="button" className="btn btn-sm" onClick={markAll}>
              Mark all
            </button>
            <button type="button" className="btn btn-sm" onClick={resetDay}>
              Reset day
            </button>
            <button type="button" className="btn btn-sm" onClick={openAllUnclaimed}>
              Open unclaimed
            </button>
            <button type="button" className={`btn btn-sm ${editing ? "primary" : ""}`} aria-pressed={editing} onClick={() => setEditing((e) => !e)}>
              {editing ? "Done editing" : "Edit list"}
            </button>
          </div>
        </div>

        <ul className="casino-list">
          {visible.map((e) => {
            const st = getState(e.id);
            return (
              <li key={e.id} className={`glass casino-item ${st.done ? "is-done" : ""}`}>
                <label className="ci-check">
                  <input type="checkbox" checked={st.done} onChange={() => toggleDone(e.id)} aria-label={`Mark ${e.name} completed`} />
                  <span className="ci-box" aria-hidden />
                </label>
                <div className="ci-main">
                  <div className="ci-head">
                    <span className="ci-name">{e.name}</span>
                    <span className="ci-reward">{e.reward}</span>
                    {st.done && <span className="chip ci-status">✓ Claimed</span>}
                  </div>
                  <input
                    className="field ci-note"
                    placeholder="Add a note…"
                    value={st.note}
                    onChange={(ev) => setEntryState(e.id, { note: ev.target.value })}
                    aria-label={`Note for ${e.name}`}
                  />
                </div>
                <div className="ci-side">
                  {e.resetTime && <span className="ci-reset">↻ {e.resetTime}</span>}
                  <a className="btn btn-sm" href={e.link} target="_blank" rel="noopener noreferrer">
                    Claim ↗
                  </a>
                </div>
              </li>
            );
          })}
          {visible.length === 0 && <li className="casino-empty">Nothing here — try another filter.</li>}
        </ul>

        {editing && <EntryEditor entries={entries} onChange={(next) => setData((d) => ({ ...d, entries: next }))} />}

        <p className="casino-notice">Links and rewards are user-configured. Availability and eligibility may vary.</p>
      </div>

      <style>{`
        .casino { display: flex; flex-direction: column; gap: 16px; }
        .casino-summary { padding: 18px 22px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px; }
        .cs-date { display: flex; flex-direction: column; }
        .cs-day { font-size: 1.15rem; font-weight: 650; }
        .cs-sub { font-size: 0.78rem; color: var(--text-faint); }
        .cs-stats { display: flex; align-items: center; gap: 22px; }
        .cs-stat { display: flex; flex-direction: column; align-items: center; line-height: 1.1; }
        .cs-stat strong { font-size: 1.5rem; }
        .cs-stat span { font-size: 0.72rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.08em; }
        .cs-progress { position: relative; width: 140px; height: 26px; border-radius: 999px; background: rgba(0,0,0,0.3); border: 1px solid var(--border); overflow: hidden; }
        .cs-progress-fill { position: absolute; inset: 0; width: 0; background: linear-gradient(90deg, #ffd166, #8affc1); transition: width 0.3s ease; }
        .cs-progress-label { position: absolute; inset: 0; display: grid; place-items: center; font-size: 0.78rem; font-weight: 700; color: #05060a; mix-blend-mode: difference; }
        .casino-toolbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
        .casino-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .casino-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
        .casino-item { display: flex; align-items: center; gap: 14px; padding: 14px 16px; transition: opacity 0.2s ease; }
        .casino-item.is-done { opacity: 0.62; }
        .ci-check { position: relative; display: inline-flex; cursor: pointer; flex-shrink: 0; }
        .ci-check input { position: absolute; opacity: 0; width: 26px; height: 26px; cursor: pointer; }
        .ci-box { width: 26px; height: 26px; border-radius: 8px; border: 2px solid var(--border-strong); display: inline-block; transition: all 0.15s ease; }
        .ci-check input:checked + .ci-box { background: #8affc1; border-color: #8affc1; box-shadow: 0 0 14px -4px #8affc1; }
        .ci-check input:checked + .ci-box::after { content: "✓"; color: #05060a; font-weight: 900; display: grid; place-items: center; height: 100%; }
        .ci-check input:focus-visible + .ci-box { box-shadow: var(--ring); }
        .ci-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
        .ci-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .ci-name { font-weight: 650; }
        .ci-reward { color: var(--text-dim); font-size: 0.88rem; }
        .ci-status { color: #8affc1; border-color: color-mix(in srgb, #8affc1 40%, transparent); }
        .ci-note { max-width: 340px; font-size: 0.85rem; padding: 6px 10px; }
        .ci-side { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; }
        .ci-reset { font-size: 0.72rem; color: var(--text-faint); }
        .casino-empty { color: var(--text-faint); text-align: center; padding: 24px; }
        .casino-notice { font-size: 0.78rem; color: var(--text-faint); text-align: center; margin: 4px 0 0; }
        @media (max-width: 640px) {
          .casino-item { flex-wrap: wrap; }
          .ci-note { max-width: none; }
          .ci-side { flex-direction: row; width: 100%; justify-content: space-between; }
        }
      `}</style>
    </PortalShell>
  );
}

function getStateFrom(d: StoredData, id: string): EntryState {
  return d.states[id] ?? { done: false, note: "" };
}

/** Inline editor for adding / editing / removing casino entries. */
function EntryEditor({ entries, onChange }: { entries: CasinoEntry[]; onChange: (next: CasinoEntry[]) => void }) {
  const update = (id: string, patch: Partial<CasinoEntry>) => onChange(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const remove = (id: string) => onChange(entries.filter((e) => e.id !== id));
  const add = () =>
    onChange([
      ...entries,
      { id: `casino-${Date.now().toString(36)}`, name: "New casino", reward: "Daily reward", link: "https://example.com" },
    ]);

  return (
    <div className="glass editor">
      <h2 className="editor-title">Edit reward entries</h2>
      <div className="editor-rows">
        {entries.map((e) => (
          <div key={e.id} className="editor-row">
            <input className="field" value={e.name} onChange={(ev) => update(e.id, { name: ev.target.value })} aria-label="Casino name" placeholder="Name" />
            <input className="field" value={e.reward} onChange={(ev) => update(e.id, { reward: ev.target.value })} aria-label="Reward" placeholder="Reward" />
            <input className="field" value={e.link} onChange={(ev) => update(e.id, { link: ev.target.value })} aria-label="Claim link" placeholder="https://…" />
            <input className="field editor-reset" value={e.resetTime ?? ""} onChange={(ev) => update(e.id, { resetTime: ev.target.value })} aria-label="Reset time" placeholder="Reset (optional)" />
            <button type="button" className="btn btn-sm" onClick={() => remove(e.id)} aria-label={`Remove ${e.name}`}>
              ✕
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-sm primary" onClick={add}>
        + Add entry
      </button>
      <style>{`
        .editor { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
        .editor-title { font-size: 1rem; }
        .editor-rows { display: flex; flex-direction: column; gap: 8px; }
        .editor-row { display: grid; grid-template-columns: 1fr 1fr 1.4fr 0.8fr auto; gap: 8px; align-items: center; }
        .editor-reset { min-width: 0; }
        @media (max-width: 720px) { .editor-row { grid-template-columns: 1fr 1fr; } }
      `}</style>
    </div>
  );
}
