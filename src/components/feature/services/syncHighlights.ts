import { api } from '@/src/lib/api';
import type { ServiceHighlight, ServiceHighlightKind } from '@/src/types/domain';

/** Editable row in the service form. `id` is set once the item exists on the server. */
export interface HighlightDraft {
  key: string;
  id?: string;
  kind: ServiceHighlightKind;
  textAr: string;
  textEn: string;
  active: boolean;
}

export const HIGHLIGHT_KINDS: ServiceHighlightKind[] = ['BENEFIT', 'INCLUDE'];

export function toDrafts(items: ServiceHighlight[]): HighlightDraft[] {
  return [...items]
    .sort((a, b) => (a.kind === b.kind ? a.sortOrder - b.sortOrder : a.kind < b.kind ? -1 : 1))
    .map((h) => ({ key: h.id, id: h.id, kind: h.kind, textAr: h.textAr, textEn: h.textEn ?? '', active: h.active }));
}

/**
 * Pushes the form's benefits/includes to the server, in this order per kind:
 * create new rows -> patch changed rows -> set the full display order if it changed.
 * Sequential on purpose; `onCreated` records new ids so a retry after a partial failure never duplicates rows.
 */
export async function syncServiceHighlights(
  serviceId: string,
  drafts: HighlightDraft[],
  original: ServiceHighlight[],
  onCreated: (key: string, id: string) => void
): Promise<void> {
  const originalById = new Map(original.map((h) => [h.id, h]));
  for (const kind of HIGHLIGHT_KINDS) {
    const rows = drafts.filter((d) => d.kind === kind);
    const ids: string[] = [];
    let created = false;
    for (const row of rows) {
      const textAr = row.textAr.trim();
      const textEn = row.textEn.trim() || null;
      if (!row.id) {
        const item = await api.createServiceHighlight(serviceId, { kind, textAr, textEn, active: row.active });
        onCreated(row.key, item.id);
        ids.push(item.id);
        created = true;
        continue;
      }
      ids.push(row.id);
      const before = originalById.get(row.id);
      const patch: { textAr?: string; textEn?: string | null; active?: boolean } = {};
      if (!before || before.textAr !== textAr) patch.textAr = textAr;
      if (!before || (before.textEn ?? null) !== textEn) patch.textEn = textEn;
      if (!before || before.active !== row.active) patch.active = row.active;
      if (Object.keys(patch).length > 0) await api.updateServiceHighlight(serviceId, row.id, patch);
    }
    const originalOrder = original
      .filter((h) => h.kind === kind)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((h) => h.id);
    const orderChanged = created || ids.length !== originalOrder.length || ids.some((id, i) => id !== originalOrder[i]);
    if (ids.length > 0 && orderChanged) await api.reorderServiceHighlights(serviceId, kind, ids);
  }
}
