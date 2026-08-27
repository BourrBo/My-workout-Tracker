import { useState } from "react";
import type { Entries, Split } from "@/lib/workout-storage";
import {
  dayExercises,
  formatSetValue,
  getCell,
  joinSetValues,
  parseSetValue,
  setsFor,
  splitSetValues,
} from "@/lib/workout-storage";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  split: Split;
  index: number;
  week: string;
  entries: Entries;
  onCell: (exercise: string, day: string, value: string) => void;
  onAddExercise: (day: string, name: string, sets: number) => void;
  onRemoveExercise: (day: string, name: string) => void;
  onSaveDay: (day: string) => void;
};

export function SplitGrid({
  split,
  index,
  week,
  entries,
  onCell,
  onAddExercise,
  onRemoveExercise,
  onSaveDay,
}: Props) {
  const [addingDay, setAddingDay] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [newSets, setNewSets] = useState(1);

  const submit = () => {
    const clean = name.trim();
    if (!clean || !addingDay) return;
    onAddExercise(addingDay, clean, newSets);
    setName("");
    setNewSets(1);
    setAddingDay(null);
  };


  return (
    <section className="rounded-2xl border border-border bg-card">
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-sm font-black text-accent-foreground">
          {index + 1}
        </span>
        <h2 className="text-xl font-bold tracking-tight">{split.name}</h2>
        <span className="text-sm text-muted-foreground">{split.days.join(" · ")}</span>
      </header>

      <div className="overflow-x-auto">
        <div
          className="grid min-w-max items-start"
          style={{ gridTemplateColumns: `repeat(${split.days.length}, minmax(260px, 1fr))` }}
        >
          {split.days.map((day) => {
            const exercises = dayExercises(split, day);
            return (
              <div key={day} className="border-r border-border last:border-r-0">
                <div className="cell-head">{day}</div>

                <div className="space-y-2 p-3">
                  {exercises.length === 0 && (
                    <p className="px-1 py-3 text-sm text-muted-foreground">
                      No lifts yet for {day}.
                    </p>
                  )}

                  {exercises.map((ex) => {
                    const count = setsFor(split, ex);
                    const values = splitSetValues(
                      getCell(entries, week, split.id, ex, day),
                      count,
                    );
                    return (
                      <div
                        key={ex}
                        className="rounded-xl border border-border bg-muted/40 px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold">{ex}</span>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-md bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-accent">
                              {count} set{count > 1 ? "s" : ""}
                            </span>
                            <button
                              onClick={() => onRemoveExercise(day, ex)}
                              className="text-muted-foreground transition hover:text-destructive"
                              aria-label={`Remove ${ex} from ${day}`}
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                        <div className="mt-1 space-y-1">
                          {values.map((v, si) => {
                            const parsed = parseSetValue(v);
                            const write = (next: { weight: string; reps: string }) =>
                              onCell(
                                ex,
                                day,
                                joinSetValues(
                                  values.map((x, k) =>
                                    k === si ? formatSetValue(next) : x,
                                  ),
                                ),
                              );
                            return (
                              <div key={si} className="flex items-center gap-2">
                                <span className="w-8 shrink-0 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                  S{si + 1}
                                </span>
                                <label className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    step="0.1"
                                    min="0"
                                    value={parsed.weight}
                                    onChange={(e) =>
                                      write({ ...parsed, weight: e.target.value })
                                    }
                                    placeholder="60"
                                    className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground/50"
                                  />
                                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    kg
                                  </span>
                                </label>
                                <label className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    step="1"
                                    min="0"
                                    value={parsed.reps}
                                    onChange={(e) => write({ ...parsed, reps: e.target.value })}
                                    placeholder="8"
                                    className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground/50"
                                  />
                                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                    reps
                                  </span>
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}


                  <div className="flex items-center gap-2">
                    <button className="btn-add flex-1" onClick={() => setAddingDay(day)}>
                      <span className="btn-add-icon" aria-hidden="true">
                        +
                      </span>
                      Add line
                    </button>
                    <button className="btn-primary shrink-0" onClick={() => onSaveDay(day)}>
                      Save {day.slice(0, 3)}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Dialog
        open={addingDay !== null}
        onOpenChange={(o) => {
          if (!o) {
            setAddingDay(null);
            setName("");
          }
        }}
      >
        <DialogContent className="rounded-2xl border-border bg-card sm:max-w-md">
          <DialogHeader>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
              {split.name} · {addingDay}
            </p>
            <DialogTitle className="text-2xl font-black tracking-tight">
              Add exercise line
            </DialogTitle>
            <DialogDescription>
              This lift is added to {addingDay} only.
            </DialogDescription>
          </DialogHeader>

          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="e.g. Incline dumbbell press"
            className="field"
          />

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Sets
            </p>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNewSets(n)}
                  className={`h-11 w-11 rounded-xl border text-base font-bold transition ${
                    newSets === n
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-accent/50"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>


          <DialogFooter className="gap-2 sm:gap-2">
            <button className="btn-ghost" onClick={() => setAddingDay(null)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={submit} disabled={!name.trim()}>
              Add line
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
