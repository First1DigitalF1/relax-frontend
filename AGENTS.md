# AGENTS.md: Let's Relax frontend

React 19 + Vite 8 + TypeScript (strict) + Tailwind 4 + React Router 7 + Zustand + TanStack Query. Arabic-first, RTL (`index.html` sets `dir="rtl"`).
Project rules, money and business defaults live in `../backend/AGENTS.md`, and status in `../backend/PROGRESS.md`. Read them first.

## Run
```
npm install
npm run dev        # http://localhost:3000
npm run lint       # tsc --noEmit
npm run build
```
- Real backend: create `.env.local` (gitignored) with `VITE_USE_REAL_API=true` and `VITE_API_URL=http://localhost:4000/api/v1`. Without it, everything uses the localStorage mock.

## Where things go
- **Pages:** `src/pages/<public|client|staff|admin>/`, routes in `src/router/routes/<area>.tsx`.
- **Data:** `src/lib/api.ts` is the single data layer. Migrated methods branch on `USE_REAL_API` and call `http()` from `src/lib/http.ts`; the mock stays as the fallback. Pages use hooks in `src/hooks/` (TanStack Query) where they exist.
- **Errors:** the API returns codes, and `src/lib/http.ts` maps them to Arabic messages (`ApiError.message`).
- **Styling:** use logical Tailwind properties (`ms-`/`me-`/`ps-`/`pe-`/`start`/`end`), never `ml`/`mr`/`left`/`right`, to stay RTL/LTR safe.
- **Totals:** never compute money totals for display once a server endpoint exists; show what the API returns.
- **Deliberately unchanged for now:** keep `.npmrc`-free installs. `esbuild` is pinned to ^0.28 so vite 8 peers resolve; `react-is` comes in as a recharts peer.
