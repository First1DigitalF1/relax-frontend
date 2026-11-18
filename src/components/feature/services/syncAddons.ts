import { api } from '@/src/lib/api';
import type { ServiceAddonAdmin } from '@/src/types/domain';
import { addonBody, addonOrderChanged, addonPatch, type AddonDraft } from './addons';

/** An error from one add-on row; `rowKey` lets the form show API field errors on that row. */
export interface AddonRowError extends Error {
  rowKey?: string;
}

/**
 * Pushes the form's add-ons to the server: create new rows -> patch changed rows -> set the full order if it changed.
 * Sequential; `onCreated` records new ids so a retry after a partial failure never duplicates add-ons.
 */
export async function syncServiceAddons(
  serviceId: string,
  drafts: AddonDraft[],
  original: ServiceAddonAdmin[],
  onCreated: (key: string, id: string) => void
): Promise<void> {
  const originalById = new Map(original.map((a) => [a.id, a]));
  const ids: string[] = [];
  let created = false;
  for (const row of drafts) {
    try {
      if (!row.id) {
        const item = await api.createServiceAddon(serviceId, addonBody(row));
        onCreated(row.key, item.id);
        ids.push(item.id);
        created = true;
        continue;
      }
      ids.push(row.id);
      const patch = addonPatch(row, originalById.get(row.id));
      if (Object.keys(patch).length > 0) await api.updateServiceAddon(serviceId, row.id, patch);
    } catch (err) {
      throw Object.assign(err instanceof Error ? err : new Error(String(err)), { rowKey: row.key }) as AddonRowError;
    }
  }
  if (ids.length > 0 && (created || addonOrderChanged(ids, original))) {
    await api.reorderServiceAddons(serviceId, ids);
  }
}
