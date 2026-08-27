import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  DAYS,
  dayExercises,
  loadEntries,
  loadPlan,
  loadSessions,
  savePlan,
  saveEntries,
  saveSessions,
  setsFor,
  type Entries,
  type Plan,
  type Session,
} from "./workout-storage";

const INK = [23, 23, 28] as [number, number, number];
const MUTED = [120, 122, 130] as [number, number, number];

function weekRange(week: string) {
  const start = new Date(week + "T12:00:00");
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}`;
}

/** Build and download a PDF of every plan, weekly log and saved session. */
export function exportPdf() {
  const plan = loadPlan();
  const entries = loadEntries();
  const sessions = loadSessions();
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 70;

  // --- Cover -------------------------------------------------------------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.setTextColor(...INK);
  doc.text("LIFT LOG", 40, y);
  y += 26;
  doc.setFontSize(16);
  doc.text(plan?.name ?? "No plan", 40, y);
  y += 22;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(`Exported ${new Date().toLocaleString()}`, 40, y);
  y += 16;

  const weeks = Object.keys(entries).sort().reverse();
  const exerciseCount = new Set(
    (plan?.splits ?? []).flatMap((s) => s.days.flatMap((d) => dayExercises(s, d))),
  ).size;
  doc.text(
    `Splits: ${plan?.splits.length ?? 0}   ·   Exercises: ${exerciseCount}   ·   Weeks tracked: ${weeks.length}   ·   Sessions saved: ${sessions.length}`,
    40,
    y,
  );
  y += 28;

  // --- Plan overview -----------------------------------------------------
  if (plan) {
    autoTable(doc, {
      startY: y,
      head: [["Split", "Days", "Exercises (sets)"]],
      body: plan.splits.map((s) => [
        s.name,
        s.days.join(", "),
        s.days
          .map((d) => `${d}: ${dayExercises(s, d).map((e) => `${e} ×${setsFor(s, e)}`).join(", ") || "—"}`)
          .join("\n"),
      ]),
      styles: { fontSize: 9, cellPadding: 6, textColor: INK },
      headStyles: { fillColor: INK, textColor: [255, 255, 255] },
      margin: { left: 40, right: 40 },
    });
  }

  // --- Weekly logs -------------------------------------------------------
  for (const week of weeks) {
    for (const split of plan?.splits ?? []) {
      const cells = entries[week]?.[split.id];
      if (!cells) continue;
      const days = split.days.length ? split.days : [...DAYS];
      const exercises = [...new Set(days.flatMap((d) => dayExercises(split, d)))];
      const body = exercises
        .map((ex) => [ex, ...days.map((d) => cells[ex]?.[d] ?? "—")])
        .filter((row) => row.slice(1).some((v) => v !== "—"));
      if (!body.length) continue;

      doc.addPage();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(...INK);
      doc.text(`${split.name}`, 40, 60);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...MUTED);
      doc.text(`Week of ${weekRange(week)}`, 40, 76);

      autoTable(doc, {
        startY: 92,
        head: [["Exercise", ...days]],
        body,
        styles: { fontSize: 9, cellPadding: 6, textColor: INK },
        headStyles: { fillColor: INK, textColor: [255, 255, 255] },
        columnStyles: { 0: { fontStyle: "bold" } },
        margin: { left: 40, right: 40 },
      });
    }
  }

  // --- Session history ---------------------------------------------------
  if (sessions.length) {
    doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...INK);
    doc.text("Saved sessions", 40, 60);

    const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date));
    autoTable(doc, {
      startY: 76,
      head: [["Date", "Day", "Split", "Lifts"]],
      body: sorted.map((s: Session) => [
        s.date,
        s.day,
        s.splitName,
        s.lifts.map((l) => `${l.exercise}: ${l.value}`).join("\n"),
      ]),
      styles: { fontSize: 9, cellPadding: 6, textColor: INK },
      headStyles: { fillColor: INK, textColor: [255, 255, 255] },
      margin: { left: 40, right: 40 },
    });
  }

  // --- Footer ------------------------------------------------------------
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Lift Log export", 40, doc.internal.pageSize.getHeight() - 24);
    doc.text(`${i} / ${pages}`, pageW - 40, doc.internal.pageSize.getHeight() - 24, {
      align: "right",
    });
  }

  doc.save(`lift-log-${new Date().toISOString().slice(0, 10)}.pdf`);
}

type Backup = {
  app: "lift-log";
  version: 1;
  exportedAt: string;
  plan: Plan | null;
  entries: Entries;
  sessions: Session[];
};

/** Download a machine-readable backup that can be imported again. */
export function exportBackup() {
  const data: Backup = {
    app: "lift-log",
    version: 1,
    exportedAt: new Date().toISOString(),
    plan: loadPlan(),
    entries: loadEntries(),
    sessions: loadSessions(),
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `lift-log-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Restore a previously exported backup file. Returns the restored data. */
export async function importBackup(file: File) {
  const parsed = JSON.parse(await file.text()) as Partial<Backup>;
  if (parsed?.app !== "lift-log") throw new Error("Not a Lift Log backup file");
  const plan = parsed.plan ?? null;
  const entries = parsed.entries ?? {};
  const sessions = parsed.sessions ?? [];
  savePlan(plan);
  saveEntries(entries);
  saveSessions(sessions);
  return { plan, entries, sessions };
}
