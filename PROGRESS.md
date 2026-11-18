# PROGRESS (frontend)

The project-wide status and backlog live in `../backend/PROGRESS.md`. This file tracks frontend-only slices.

## Done
### Structured branch business hours (2026-11-18)
- `src/components/feature/branches/BusinessHoursEditor.tsx` + `businessHours.ts` replace the two free-text hours inputs in the branch add/edit modals.
- **Editor:** each day Sat..Fri has an open/closed switch plus from/to times in 30-minute steps. A top-level "تحديد ساعات العمل" switch turns hours off, which saves `null` for both strings. One button copies the first open day's hours to the other open days. A live Arabic + English preview sits under the grid.
- **Defaults** for a new branch: Sat–Thu 9:00 AM–11:00 PM, Friday closed.
- **Validation:** an open day must close strictly after it opens (same day only, no overnight). The error shows under that day's row and blocks saving.
- **Hours strings are now standardized.** Both strings are always generated, never typed:
  - Arabic: `السبت - الخميس: 9:00 ص - 11:00 م، الجمعة: مغلق`
  - English: `Sat - Thu: 9:00 AM - 11:00 PM, Fri: Closed`
  - The grammar is documented in `businessHours.ts`. Existing seed/mock strings parse into the editor, and days a string doesn't mention count as closed. Unrecognised text shows as "النص الحالي: …" and is replaced on save.
- A later availability slice can parse these strings (`parseHoursSummary`) into structured storage, such as a per-branch weekly hours table.

**Verified:**
- `npx tsc --noEmit` (exit 0) and `npm run build` (exit 0).
- A throwaway script checked the hours logic: formatting, parsing every seed string, round trips, validation, and worst-case length (190/180 characters, under the API limit of 200).
- Sending the exact "hours off" payload to the real API saved `null` (PATCH 200); the original text was then restored.

**Not verified:** clicking through in a browser. The browser pane can only start from the old Arabic-named folder, which must not be touched.
