import { Badge } from '@/src/components/ui/Badge';
import type { PermissionSection } from './rbacUtils';

/** Read-only permissions grouped by resource. */
export function PermissionList({ sections }: { sections: PermissionSection[] }) {
  if (sections.length === 0) return <p className="text-[13px] text-[#8E717D]">لا توجد صلاحيات.</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {sections.map((s) => (
        <div key={s.resource} className="space-y-1.5">
          <div className="text-[13px] font-bold text-[#2B151F]">{s.labelAr}</div>
          <div className="flex flex-wrap gap-1.5">
            {s.items.map((p) => (
              <Badge key={p.key} variant="neutral">
                <span title={p.key}>{p.descriptionAr}</span>
              </Badge>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
