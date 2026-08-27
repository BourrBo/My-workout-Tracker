import { useMemo, useState } from "react";
import { DAYS, allExercises, type Entries, type Plan } from "@/lib/workout-storage";

function mondayKeyOf(d: Date) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  x.setHours(12, 0, 0, 0);
  return x.toISOString().slice(0, 10);
}

type Logged = { split: string; exercise: string; value: string };

function loggedFor(plan: Plan, entries: Entries, date: Date): Logged[] {
  const wk = entries[mondayKeyOf(date)];
  if (!wk) return [];
  const dayName = DAYS[(date.getDay() + 6) % 7];
  const out: Logged[] = [];
  for (const split of plan.splits) {
    const s = wk[split.id];
    if (!s) continue;
    for (const ex of allExercises(split)) {
      const v = s[ex]?.[dayName];
      if (v && v.trim()) out.push({ split: split.name, exercise: ex, value: v });
    }
  }
  return out;
}

export function HistoryCalendar({ plan, entries }: { plan: Plan; entries: Entries }) {
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);

  const weeks = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = new Date(first);
    start.setDate(start.getDate() - ((first.getDay() + 6) % 7));
    const rows: Date[][] = [];
    const cur = new Date(start);
    for (let r = 0; r < 6; r++) {
      const row: Date[] = [];
      for (let c = 0; c < 7; c++) {
        row.push(new Date(cur));
        cur.setDate(cur.getDate() + 1);
      }
      rows.push(row);
      if (cur.getMonth() !== cursor.getMonth() && cur > first) break;
    }
    return rows;
  }, [cursor]);

  const selectedDate = selected ? new Date(selected + "T12:00:00") : null;
  const selectedLogs = selectedDate ? loggedFor(plan, entries, selectedDate) : [];

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-xl font-black tracking-tight">Workout calendar</h2>
        <button
          className="btn-ghost"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
        >
          ←
        </button>
        <span className="min-w-40 text-center text-sm font-semibold">{monthLabel}</span>
        <button
          className="btn-ghost"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
        >
          →
        </button>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {DAYS.map((d) => (
          <div key={d}>{d.slice(0, 3)}</div>
        ))}
      </div>

      <div className="mt-1 space-y-1">
        {weeks.map((row, i) => (
          <div key={i} className="grid grid-cols-7 gap-1">
            {row.map((d) => {
              const key = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 10);
              const logs = loggedFor(plan, entries, d);
              const inMonth = d.getMonth() === cursor.getMonth();
              const isToday = key === new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
              return (
                <button
                  key={key}
                  onClick={() => setSelected(key)}
                  className={`aspect-square rounded-lg border p-1 text-left text-xs transition ${
                    selected === key
                      ? "border-accent bg-accent/20"
                      : logs.length
                        ? "border-accent/60 bg-accent/10 hover:border-accent"
                        : "border-border bg-background hover:border-accent/40"
                  } ${inMonth ? "" : "opacity-35"}`}
                >
                  <span className={`font-bold ${isToday ? "text-accent" : ""}`}>{d.getDate()}</span>
                  {logs.length > 0 && (
                    <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                      {logs.length} lift{logs.length > 1 ? "s" : ""}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {selectedDate && (
        <div className="mt-5 rounded-xl border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
            {selectedDate.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          {selectedLogs.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Nothing logged this day.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {[...new Set(selectedLogs.map((l) => l.split))].map((sp) => (
                <div key={sp}>
                  <p className="text-sm font-bold">{sp}</p>
                  <ul className="mt-1 space-y-1">
                    {selectedLogs
                      .filter((l) => l.split === sp)
                      .map((l) => (
                        <li key={l.exercise} className="flex justify-between gap-4 text-sm">
                          <span className="text-muted-foreground">{l.exercise}</span>
                          <span className="font-semibold">{l.value}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
