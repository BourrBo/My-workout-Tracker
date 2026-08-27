import { idbDel, idbGet, idbSet } from "./idb";

export type Split = {
  id: string;
  name: string;
  days: string[];
  exercises: string[];
  /** per-day exercise lists; falls back to `exercises` when a day is missing */
  exercisesByDay?: Record<string, string[]>;
  /** how many sets each exercise has (1–3); defaults to 1 */
  sets?: Record<string, number>;
};

/** Number of sets configured for an exercise (defaults to 1). */
export function setsFor(split: Split, exercise: string): number {
  const n = split.sets?.[exercise];
  return n && n > 0 ? n : 1;
}

const SET_SEP = " | ";

/** Split a stored cell value into its individual set values. */
export function splitSetValues(value: string, count: number): string[] {
  const parts = value ? value.split(SET_SEP) : [];
  return Array.from({ length: count }, (_, i) => parts[i] ?? "");
}

/** Join per-set values back into one stored cell value. */
export function joinSetValues(values: string[]): string {
  const trimmed = [...values];
  while (trimmed.length && !trimmed[trimmed.length - 1].trim()) trimmed.pop();
  return trimmed.join(SET_SEP);
}

/** A single set stored as "weight × reps" (e.g. "60 × 8"). */
export type SetValue = { weight: string; reps: string };

/** Parse one set cell into weight / reps. Falls back to the first two numbers. */
export function parseSetValue(value: string): SetValue {
  const nums = value.match(/\d+(?:\.\d+)?/g) ?? [];
  return { weight: nums[0] ?? "", reps: nums[1] ?? "" };
}

/** Format weight / reps back into the stored cell format. */
export function formatSetValue({ weight, reps }: SetValue): string {
  const w = weight.trim();
  const r = reps.trim();
  if (!w && !r) return "";
  if (!r) return w;
  if (!w) return `× ${r}`;
  return `${w} × ${r}`;
}


/** Exercises logged for one specific day of a split. */
export function dayExercises(split: Split, day: string): string[] {
  return split.exercisesByDay?.[day] ?? split.exercises;
}

/** Every exercise used anywhere in a split. */
export function allExercises(split: Split): string[] {
  const set = new Set<string>(split.exercises);
  for (const list of Object.values(split.exercisesByDay ?? {})) {
    for (const ex of list) set.add(ex);
  }
  return [...set];
}

export type Plan = {
  name: string;
  splits: Split[];
};

/** entries[weekKey][splitId][exercise][day] = logged text (e.g. "60kg x 8") */
export type Entries = Record<string, Record<string, Record<string, Record<string, string>>>>;

export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const PLAN_KEY = "wt.plan.v1";
const ENTRIES_KEY = "wt.entries.v1";

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

/** ISO-ish week key: monday date of that week, YYYY-MM-DD */
export function weekKey(offset = 0) {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // monday = 0
  d.setDate(d.getDate() - day + offset * 7);
  d.setHours(12, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

export function weekLabel(offset: number) {
  const key = weekKey(offset);
  const d = new Date(key + "T12:00:00");
  const end = new Date(d);
  end.setDate(end.getDate() + 6);
  const fmt = (x: Date) =>
    x.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const rel = offset === 0 ? "This week" : offset === -1 ? "Last week" : `${Math.abs(offset)} weeks ago`;
  return `${rel} · ${fmt(d)} – ${fmt(end)}`;
}

/**
 * In-memory cache hydrated from IndexedDB by `initStorage()`.
 * Reads stay synchronous for the UI; writes go to IndexedDB in the background.
 */
const cache: { plan: Plan | null; entries: Entries; sessions: Session[] } = {
  plan: null,
  entries: {},
  sessions: [],
};

function readLegacy<T>(key: string, fallback: T | null = null): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return fallback;
  }
}

let initPromise: Promise<void> | null = null;

/** Load everything from IndexedDB (migrating old localStorage data once). */
export function initStorage(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const [plan, entries, sessions] = await Promise.all([
          idbGet<Plan | null>(PLAN_KEY),
          idbGet<Entries>(ENTRIES_KEY),
          idbGet<Session[]>(SESSIONS_KEY),
        ]);

        const migrated = plan === undefined && entries === undefined && sessions === undefined;
        cache.plan = plan ?? (migrated ? readLegacy<Plan>(PLAN_KEY, null) : null);
        cache.entries = entries ?? (migrated ? readLegacy<Entries>(ENTRIES_KEY, {}) : null) ?? {};
        cache.sessions =
          sessions ?? (migrated ? readLegacy<Session[]>(SESSIONS_KEY, []) : null) ?? [];

        if (migrated && (cache.plan || cache.sessions.length || Object.keys(cache.entries).length)) {
          await Promise.all([
            idbSet(PLAN_KEY, cache.plan),
            idbSet(ENTRIES_KEY, cache.entries),
            idbSet(SESSIONS_KEY, cache.sessions),
          ]);
          try {
            localStorage.removeItem(PLAN_KEY);
            localStorage.removeItem(ENTRIES_KEY);
            localStorage.removeItem(SESSIONS_KEY);
          } catch {
            /* ignore */
          }
        }
      } catch {
        // IndexedDB unavailable (private mode etc.) — fall back to localStorage
        cache.plan = readLegacy<Plan>(PLAN_KEY, null);
        cache.entries = readLegacy<Entries>(ENTRIES_KEY, {}) ?? {};
        cache.sessions = readLegacy<Session[]>(SESSIONS_KEY, []) ?? [];
      }
    })();
  }
  return initPromise;
}

function persist(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  idbSet(key, value).catch(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  });
}

export function loadPlan(): Plan | null {
  return cache.plan;
}

export function savePlan(plan: Plan | null) {
  cache.plan = plan;
  if (typeof window === "undefined") return;
  if (plan) persist(PLAN_KEY, plan);
  else idbDel(PLAN_KEY).catch(() => localStorage.removeItem(PLAN_KEY));
}

export function loadEntries(): Entries {
  return cache.entries;
}

export function saveEntries(entries: Entries) {
  cache.entries = entries;
  persist(ENTRIES_KEY, entries);
}

export function getCell(
  entries: Entries,
  week: string,
  splitId: string,
  exercise: string,
  day: string,
) {
  return entries[week]?.[splitId]?.[exercise]?.[day] ?? "";
}

export function setCell(
  entries: Entries,
  week: string,
  splitId: string,
  exercise: string,
  day: string,
  value: string,
): Entries {
  const next: Entries = { ...entries };
  const w = { ...(next[week] ?? {}) };
  const s = { ...(w[splitId] ?? {}) };
  const e = { ...(s[exercise] ?? {}) };
  e[day] = value;
  s[exercise] = e;
  w[splitId] = s;
  next[week] = w;
  return next;
}

/** A saved workout session: one split on one specific day/date. */
export type Session = {
  id: string;
  date: string; // YYYY-MM-DD
  day: string;
  splitId: string;
  splitName: string;
  lifts: { exercise: string; value: string }[];
  savedAt: number;
};

const SESSIONS_KEY = "wt.sessions.v1";

export function loadSessions(): Session[] {
  return cache.sessions;
}

export function saveSessions(sessions: Session[]) {
  cache.sessions = sessions;
  persist(SESSIONS_KEY, sessions);
}

/** Actual calendar date for a given day name inside the week starting at weekKey. */
export function dateForDay(week: string, day: string) {
  const d = new Date(week + "T12:00:00");
  d.setDate(d.getDate() + DAYS.indexOf(day as (typeof DAYS)[number]));
  return d.toISOString().slice(0, 10);
}

export function formatDate(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
