Live Link - https://shivam-workout-tracker.lovable.app

# Lift Log

Lift Log is a focused workout split tracker for planning training days, recording sets, and reviewing consistency over time. It keeps the weekly grid intentionally simple: choose a split, add your exercises, log the work, and save completed days for your history.

## Features

- Create and edit custom workout plans with multiple splits.
- Assign splits to specific days of the week.
- Track one or more sets per exercise with weight and rep values.
- Move between the current week and previous or future weeks.
- Save completed workout days and review them in a monthly history calendar.
- Export workout data as a PDF.
- Restore a JSON backup when moving browsers or recovering data.
- Store data locally in IndexedDB, with a localStorage fallback when IndexedDB is unavailable.

## Getting started

### Requirements

- Node.js 18 or newer
- npm 9 or newer

### Install and run locally

```bash
git clone https://github.com/BourrBo/My-workout-Tracker.git
cd My-workout-Tracker
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

### Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build |
| `npm run build:dev` | Create a development-mode build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run format` | Format the project with Prettier |

## Using Lift Log

1. Create a plan and give it a name.
2. Add one or more workout splits, including their training days and exercises.
3. Fill in the weekly grid as you train. Exercise cells support set values such as `60 x 8`.
4. Save a day when its lifts are complete so it appears in the progress calendar.
5. Use **Export PDF** for a printable copy or **Restore** to import a previously exported backup.

Your plan, entries, and saved sessions remain in the browser where you use the app. Clearing browser storage removes local data, so export a backup before clearing site data or changing browsers.

## Tech stack

- React 19 and TypeScript
- TanStack Start and TanStack Router
- Vite
- Tailwind CSS 4
- Radix UI primitives
- IndexedDB for browser storage
- `jsPDF` and `jspdf-autotable` for PDF export

## Project structure

```text
src/
	components/       Plan setup, weekly split grid, and history calendar
	components/ui/    Reusable Radix-based UI components
	lib/              Storage, backup/export, and shared utilities
	routes/           TanStack Router route components
	styles.css        Global styles and Tailwind layers
```

## Production build

Build the application and serve the generated output with the deployment platform of your choice:

```bash
npm run build
npm run preview
```

The app is client-side local-first: no account or backend service is required for workout data.
