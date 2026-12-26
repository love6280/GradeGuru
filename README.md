# GradeGuru

An offline-first, installable Progressive Web App (**PWA**) for college students to calculate SGPA & CGPA, track semesters 1–8, scan marksheet screenshots inside the browser, plan optimal grade combinations, split weekly study hours, and export PDF reports.

All user data stays privately in `localStorage` — no backend, no login, and no cloud tracking.

## Features

- **SGPA Calculator**: Add, edit, and remove subjects with name, credits, grade, and difficulty (`Easy`, `Medium`, `Hard`) across Sem 1–8.
- **CGPA Tracker & Trend Chart**: Track all 8 semesters with either subject-by-subject details or quick summary entries (Total Credits + SGPA) and view an interactive SGPA vs cumulative CGPA chart.
- **Marksheet Screenshot OCR**: Upload a marksheet screenshot and extract subject rows locally in your browser using **Tesseract.js**, with an editable review table before importing.
- **Target CGPA Checker**: Calculate the exact average SGPA needed to hit your target CGPA — or see clearly when a target is mathematically not possible along with your maximum achievable CGPA.
- **Smart Grade Planner**: Discrete least-effort optimizer generating **Balanced**, **Safe**, and **Stretch** grade plans, with per-subject grade locking and proportional weekly study hour allocation.
- **PDF Export & Share**: Download a formatted academic PDF report (`jspdf` + `jspdf-autotable`) or share/copy a crisp summary.
- **Custom Grading Scale & Backups**: Edit grade points in Settings (defaults to `A+=10, A=9, B+=8, B=7, C+=6, C=5, D=4, F=0`), toggle Light/Dark mode, and export/restore JSON backups.

## Formulas

- `SGPA = sum(credits × gradePoint) / sum(credits)`
- `CGPA = sum(all semester credits × gradePoint) / sum(all semester credits)`
- `Percentage = CGPA × 10`

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4 + Framer Motion
- Recharts
- Tesseract.js
- jsPDF + jspdf-autotable
- `vite-plugin-pwa` (Workbox)
- Vitest

## Local Development

```bash
npm install
npm run dev
```

## Testing & Build

```bash
npm test        # Run Vitest unit tests
npm run build   # Typecheck and build production PWA bundle in dist/
npm run preview # Preview the production build locally
```

## Deployment (Netlify)

This repository includes `netlify.toml` pre-configured with:
- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **SPA redirect** & service worker cache headers

Push to GitHub and import the repository in Netlify, or drag and drop the `dist/` folder onto Netlify Drop.

---

Created by Love Kumar Jha
