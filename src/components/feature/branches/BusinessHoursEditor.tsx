import { CopyCheck } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import {
  TIME_VALUES,
  WEEK_DAYS,
  formatHoursSummary,
  formatTime12h,
  validateBusinessHours,
  type BusinessHoursValue,
  type DayHours,
  type DayKey,
} from './businessHours';

const TIME_OPTIONS = TIME_VALUES.map((v) => ({ value: v, label: formatTime12h(v, 'ar') }));

interface BusinessHoursEditorProps {
  value: BusinessHoursValue;
  onChange: (value: BusinessHoursValue) => void;
  /** Saved text that could not be parsed; shown as a hint because saving replaces it. */
  unparsedText?: string;
}

/** Structured weekly hours (Sat..Fri) that generate the Arabic and English summary strings. */
export function BusinessHoursEditor({ value, onChange, unparsedText }: BusinessHoursEditorProps) {
  const errors = validateBusinessHours(value);
  const preview = formatHoursSummary(value);
  const openKeys = WEEK_DAYS.filter((d) => value.days[d.key].open).map((d) => d.key);

  const setDay = (key: DayKey, patch: Partial<DayHours>) =>
    onChange({ ...value, days: { ...value.days, [key]: { ...value.days[key], ...patch } } });

  const applyFirstOpenDay = () => {
    const firstKey = openKeys[0];
    if (!firstKey) return;
    const { from, to } = value.days[firstKey];
    const days = { ...value.days };
    for (const key of openKeys) days[key] = { ...days[key], from, to };
    onChange({ ...value, days });
  };

  return (
    <div className="space-y-3">
      <Switch
        checked={value.enabled}
        onChange={(enabled) => onChange({ ...value, enabled })}
        label="تحديد ساعات العمل"
        description={value.enabled ? undefined : 'لن تُعرض ساعات عمل لهذا الفرع'}
      />

      {value.enabled && (
        <div className="space-y-3 rounded-[10px] border border-[#F3E8EC] bg-[#FFF9FA] p-3 sm:p-4">
          {unparsedText && (
            <div className="text-[12px] text-[#8E717D]">
              النص الحالي: <span className="text-[#5A3F4B]">{unparsedText}</span>
              <span className="block">سيتم استبداله بالساعات المحددة أدناه عند الحفظ.</span>
            </div>
          )}

          <div className="space-y-2">
            {WEEK_DAYS.map((d) => {
              const day = value.days[d.key];
              const error = errors[d.key];
              return (
                <div key={d.key} className="space-y-1">
                  <div className="grid grid-cols-2 sm:grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                    <div className="col-span-2 sm:col-span-1">
                      <Switch
                        size="sm"
                        checked={day.open}
                        onChange={(open) => setDay(d.key, { open })}
                        label={d.ar}
                        description={day.open ? undefined : 'مغلق'}
                      />
                    </div>
                    <Select
                      value={day.from}
                      onChange={(from) => setDay(d.key, { from })}
                      options={TIME_OPTIONS}
                      disabled={!day.open}
                    />
                    <Select
                      value={day.to}
                      onChange={(to) => setDay(d.key, { to })}
                      options={TIME_OPTIONS}
                      disabled={!day.open}
                    />
                  </div>
                  {error && (
                    <p role="alert" className="text-[12px] text-[#EF4444] sm:ps-[148px]">
                      {d.ar}: {error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <Button
            variant="secondary"
            size="sm"
            iconStart={<CopyCheck className="w-4 h-4" />}
            disabled={openKeys.length < 2}
            onClick={applyFirstOpenDay}
          >
            تطبيق ساعات أول يوم مفتوح على باقي الأيام المفتوحة
          </Button>

          <div className="space-y-1 border-t border-[#F3E8EC] pt-3 text-[12px]">
            <div className="font-bold text-[#8E717D]">معاينة النص المعروض</div>
            <div className="text-[#2B151F]">{preview.ar}</div>
            <div dir="ltr" className="text-start text-[#5A3F4B]">
              {preview.en}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
