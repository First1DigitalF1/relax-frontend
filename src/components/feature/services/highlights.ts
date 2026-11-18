import type { ServiceHighlight, ServiceHighlightKind, SpaService } from '@/src/types/domain';

/**
 * All highlights of a service (admin view: includes inactive when the API sent them).
 * Mock services have no `highlights`, so they are derived from the Arabic `benefits` / `includes` arrays.
 */
export function serviceHighlights(service: Pick<SpaService, 'id' | 'benefits' | 'includes' | 'highlights'>): ServiceHighlight[] {
  if (service.highlights) return service.highlights;
  const derive = (kind: ServiceHighlightKind, texts: string[]) =>
    texts.map((textAr, i) => ({
      id: `${service.id}-${kind.toLowerCase()}-${i + 1}`,
      serviceId: service.id,
      kind,
      textAr,
      textEn: null,
      sortOrder: i + 1,
      active: true,
    }));
  return [...derive('BENEFIT', service.benefits), ...derive('INCLUDE', service.includes)];
}

/** Arabic: textAr. English: textEn when present and non-empty, otherwise textAr. */
export function highlightText(item: Pick<ServiceHighlight, 'textAr' | 'textEn'>, locale: 'ar' | 'en'): string {
  if (locale === 'en') {
    const en = item.textEn?.trim();
    if (en) return en;
  }
  return item.textAr;
}

/** Storefront list for one kind: active items in display order, in the interface language. */
export function localizedHighlights(
  service: Pick<SpaService, 'id' | 'benefits' | 'includes' | 'highlights'>,
  kind: ServiceHighlightKind,
  locale: 'ar' | 'en'
): string[] {
  return serviceHighlights(service)
    .filter((h) => h.kind === kind && h.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((h) => highlightText(h, locale));
}
