import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { exportPdf, importBackup } from "@/lib/export-data";
import { PlanSetup } from "@/components/PlanSetup";
import { SplitGrid } from "@/components/SplitGrid";
import { HistoryCalendar } from "@/components/HistoryCalendar";
import { toast } from "sonner";
import {
  initStorage,
  loadEntries,
  loadPlan,
  savePlan,
  saveEntries,
  setCell,
  dayExercises,
  dateForDay,
  formatDate,
  getCell,
  loadSessions,
  saveSessions,
  uid,
  weekKey,
  weekLabel,
  type Entries,
  type Plan,
} from "@/lib/workout-storage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lift Log — Weekly Workout Split Tracker" },
      {
        name: "description",
        content:
          "Track your workout split week by week. Build a custom grid of days and lifts, log every set, and review your progress in a calendar.",
      },
      { property: "og:title", content: "Lift Log — Weekly Workout Split Tracker" },
      {
        property: "og:description",
        content:
          "Build your split, log your lifts in a clean weekly grid, and see your progress in a monthly calendar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [entries, setEntries] = useState<Entries>({});
  const [editing, setEditing] = useState(false);
  const [offset, setOffset] = useState(0);
  const [view, setView] = useState<"grid" | "progress">("grid");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    initStorage().then(() => {
      if (cancelled) return;
      setPlan(loadPlan());
      setEntries(loadEntries());
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) return <div className="min-h-screen bg-background" />;

  if (!plan || editing) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <PlanSetup
          initial={editing ? plan : null}
          onCancel={editing ? () => setEditing(false) : undefined}
          onDone={(p) => {
            setPlan(p);
            savePlan(p);
            setEditing(false);
          }}
        />
      </main>
    );
  }

  const week = weekKey(offset);

  const mutate = (next: Entries) => {
    setEntries(next);
    saveEntries(next);
  };

  const updatePlan = (p: Plan) => {
    setPlan(p);
    savePlan(p);
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-6">
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
              Lift Log
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">{plan.name}</h1>
          </div>
          <button
            className="btn-ghost"
            onClick={() => setView(view === "progress" ? "grid" : "progress")}
          >
            {view === "progress" ? "Back to grid" : "See the progress"}
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              try {
                exportPdf();
                toast.success("PDF export downloaded");
              } catch {
                toast.error("Couldn't build the PDF");
              }
            }}
          >
            Export PDF
          </button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
            Restore
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                const data = await importBackup(file);
                setPlan(data.plan);
                setEntries(data.entries);
                toast.success("Backup restored");
              } catch {
                toast.error("That file isn't a valid Lift Log backup");
              }
            }}
          />
          <button className="btn-ghost" onClick={() => setEditing(true)}>
            Edit plan
          </button>
          <button
            className="btn-ghost hover:border-destructive hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            Delete plan
          </button>

        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8">
        {view === "progress" ? (
          <HistoryCalendar plan={plan} entries={entries} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <button className="btn-ghost" onClick={() => setOffset((o) => o - 1)}>
                ← Previous
              </button>
              <span className="flex-1 text-center text-sm font-semibold">{weekLabel(offset)}</span>
              <button className="btn-ghost" onClick={() => setOffset((o) => o + 1)}>
                Next →
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {plan.splits.map((split, i) => (
                <SplitGrid
                  key={split.id}
                  split={split}
                  index={i}
                  week={week}
                  entries={entries}
                  onCell={(ex, day, value) =>
                    mutate(setCell(entries, week, split.id, ex, day, value))
                  }
                  onAddExercise={(day, name, sets) =>
                    updatePlan({
                      ...plan,
                      splits: plan.splits.map((s) => {
                        if (s.id !== split.id) return s;
                        const byDay = { ...(s.exercisesByDay ?? {}) };
                        for (const d of s.days) byDay[d] = byDay[d] ?? s.exercises;
                        if (!byDay[day].includes(name)) byDay[day] = [...byDay[day], name];
                        return {
                          ...s,
                          exercisesByDay: byDay,
                          sets: { ...(s.sets ?? {}), [name]: sets },
                        };
                      }),
                    })
                  }

                  onSaveDay={(day) => {
                    const lifts = dayExercises(split, day)
                      .map((ex) => ({
                        exercise: ex,
                        value: getCell(entries, week, split.id, ex, day),
                      }))
                      .filter((l) => l.value.trim());
                    if (lifts.length === 0) {
                      toast.error(`Nothing logged for ${day} yet.`);
                      return;
                    }
                    const date = dateForDay(week, day);
                    saveSessions([
                      ...loadSessions(),
                      {
                        id: uid(),
                        date,
                        day,
                        splitId: split.id,
                        splitName: split.name,
                        lifts,
                        savedAt: Date.now(),
                      },
                    ]);
                    toast.success(`Saved ${split.name} · ${formatDate(date)}`);
                  }}
                  onRemoveExercise={(day, name) =>
                    updatePlan({
                      ...plan,
                      splits: plan.splits.map((s) => {
                        if (s.id !== split.id) return s;
                        const byDay = { ...(s.exercisesByDay ?? {}) };
                        for (const d of s.days) byDay[d] = byDay[d] ?? s.exercises;
                        byDay[day] = byDay[day].filter((e) => e !== name);
                        return { ...s, exercisesByDay: byDay };
                      }),
                    })
                  }
                />
              ))}
            </div>
          </>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Everything saves automatically on this device. Log like “60kg × 8”.
        </p>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="rounded-2xl border-border bg-card sm:max-w-md">
          <AlertDialogHeader>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-destructive">
              Danger zone
            </p>
            <AlertDialogTitle className="text-2xl font-black tracking-tight">
              Delete “{plan.name}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This wipes the plan, every split and all logged lifts on this device. It can’t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel className="btn-ghost mt-0">Keep plan</AlertDialogCancel>
            <AlertDialogAction
              className="btn-primary bg-destructive text-destructive-foreground hover:bg-destructive"
              onClick={() => {
                setPlan(null);
                savePlan(null);
                setEntries({});
                saveEntries({});
                setEditing(false);
                setOffset(0);
                setView("grid");
                setConfirmDelete(false);
              }}
            >
              Delete everything
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>

  );
}
