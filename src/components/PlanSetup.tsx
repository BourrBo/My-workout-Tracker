import { useState } from "react";
import { DAYS, uid, type Plan, type Split } from "@/lib/workout-storage";

type Props = {
  initial?: Plan | null;
  onDone: (plan: Plan) => void;
  onCancel?: () => void;
};

export function PlanSetup({ initial, onDone, onCancel }: Props) {
  const [step, setStep] = useState(initial ? 2 : 0);
  const [name, setName] = useState(initial?.name ?? "");
  const [count, setCount] = useState(initial?.splits.length ?? 3);
  const [splits, setSplits] = useState<Split[]>(initial?.splits ?? []);
  const [setCounts, setSetCounts] = useState<Record<string, number[]>>(() => {
    const map: Record<string, number[]> = {};
    for (const s of initial?.splits ?? []) {
      map[s.id] = s.exercises.map((ex) => s.sets?.[ex] ?? 1);
    }
    return map;
  });

  function startSplits() {
    const n = Math.max(1, Math.min(7, count));
    const next = Array.from({ length: n }, (_, i) => ({
      id: uid(),
      name: `Split ${i + 1}`,
      days: [] as string[],
      exercises: ["", "", ""],
    }));
    setSplits(next);
    setSetCounts(Object.fromEntries(next.map((s) => [s.id, [1, 1, 1]])));
    setStep(2);
  }

  function update(i: number, patch: Partial<Split>) {
    setSplits((s) => s.map((sp, idx) => (idx === i ? { ...sp, ...patch } : sp)));
  }

  function sets(splitId: string) {
    return setCounts[splitId] ?? [];
  }

  function updateSets(splitId: string, fn: (arr: number[]) => number[]) {
    setSetCounts((m) => ({ ...m, [splitId]: fn(m[splitId] ?? []) }));
  }

  function toggleDay(i: number, day: string) {
    const sp = splits[i];
    update(i, {
      days: sp.days.includes(day) ? sp.days.filter((d) => d !== day) : [...sp.days, day],
    });
  }

  const ready =
    name.trim().length > 0 &&
    splits.length > 0 &&
    splits.every((s) => s.days.length > 0 && s.exercises.some((e) => e.trim()));

  function finish() {
    onDone({
      name: name.trim(),
      splits: splits.map((s) => {
        const counts = sets(s.id);
        const setsMap: Record<string, number> = {};
        s.exercises.forEach((ex, idx) => {
          const clean = ex.trim();
          if (clean) setsMap[clean] = counts[idx] ?? 1;
        });
        return {
          ...s,
          name: s.name.trim() || "Split",
          days: DAYS.filter((d) => s.days.includes(d)),
          exercises: s.exercises.map((e) => e.trim()).filter(Boolean),
          sets: setsMap,
        };
      }),
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
        Setup
      </p>

      {step === 0 && (
        <section className="mt-6 space-y-6">
          <h1 className="text-4xl font-black tracking-tight">
            What&apos;s your workout plan called?
          </h1>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(1)}
            placeholder="Push Pull Legs"
            className="field text-2xl"
          />
          <button className="btn-primary" disabled={!name.trim()} onClick={() => setStep(1)}>
            Continue
          </button>
        </section>
      )}

      {step === 1 && (
        <section className="mt-6 space-y-6">
          <h1 className="text-4xl font-black tracking-tight">How many splits?</h1>
          <p className="text-muted-foreground">
            Push Pull Legs is a 3 day split, so that&apos;s 3.
          </p>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button
                key={n}
                onClick={() => setCount(n)}
                className={`h-14 w-14 rounded-xl border text-lg font-bold transition ${
                  count === n
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-card text-foreground hover:border-accent/50"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <button className="btn-ghost" onClick={() => setStep(0)}>
              Back
            </button>
            <button className="btn-primary" onClick={startSplits}>
              Continue
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="mt-6 space-y-8">
          <h1 className="text-4xl font-black tracking-tight">
            Days &amp; lifts for each split
          </h1>

          {splits.map((sp, i) => (
            <div key={sp.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-sm font-black text-accent-foreground">
                  {i + 1}
                </span>
                <input
                  value={sp.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                  placeholder={`Split ${i + 1} name`}
                  className="field flex-1"
                />
              </div>

              <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Which days?
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    onClick={() => toggleDay(i, d)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                      sp.days.includes(d)
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-accent/50"
                    }`}
                  >
                    {d.slice(0, 3)}
                  </button>
                ))}
              </div>

              <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Exercises <span className="text-muted-foreground/60">· sets</span>
              </p>
              <div className="mt-2 space-y-2">
                {sp.exercises.map((ex, j) => (
                  <div key={j} className="flex flex-wrap items-center gap-2">
                    <input
                      value={ex}
                      onChange={(e) =>
                        update(i, {
                          exercises: sp.exercises.map((x, k) => (k === j ? e.target.value : x)),
                        })
                      }
                      placeholder="Bench Press"
                      className="field min-w-[10rem] flex-1"
                    />
                    <div className="flex items-center gap-1 rounded-xl border border-border bg-background p-1">
                      {[1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            updateSets(sp.id, (arr) => {
                              const next = [...arr];
                              while (next.length < sp.exercises.length) next.push(1);
                              next[j] = n;
                              return next;
                            })
                          }
                          className={`h-9 w-9 rounded-lg text-sm font-bold transition ${
                            (sets(sp.id)[j] ?? 1) === n
                              ? "bg-accent text-accent-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                          aria-label={`${n} set${n > 1 ? "s" : ""}`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <button
                      className="btn-ghost px-3"
                      onClick={() => {
                        update(i, { exercises: sp.exercises.filter((_, k) => k !== j) });
                        updateSets(sp.id, (arr) => arr.filter((_, k) => k !== j));
                      }}
                      aria-label="Remove exercise"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  className="btn-ghost"
                  onClick={() => {
                    update(i, { exercises: [...sp.exercises, ""] });
                    updateSets(sp.id, (arr) => [...arr, 1]);
                  }}
                >
                  + Add line
                </button>
              </div>

            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            {onCancel && (
              <button className="btn-ghost" onClick={onCancel}>
                Cancel
              </button>
            )}
            {!initial && (
              <button className="btn-ghost" onClick={() => setStep(1)}>
                Back
              </button>
            )}
            <button className="btn-primary" disabled={!ready} onClick={finish}>
              Start tracking
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
