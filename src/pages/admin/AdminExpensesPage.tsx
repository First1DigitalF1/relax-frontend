import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Plus, Receipt, Search, Trash2, Wallet } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import type { ExpenseCategory, ExpenseEntry } from '@/src/types/domain';

const EXPENSE_CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'SUPPLIES', label: 'مستلزمات التشغيل' },
  { value: 'TRANSPORT', label: 'النقل والأسطول' },
  { value: 'MARKETING', label: 'التسويق والإعلانات' },
  { value: 'MAINTENANCE', label: 'الصيانة والتجهيز' },
  { value: 'UTILITIES', label: 'فواتير ومرافق' },
  { value: 'SALARIES', label: 'بدلات ومكافآت' },
];

export function AdminExpensesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('SUPPLIES');
  const [branchName, setBranchName] = useState('فرع الرياض — الملقا');
  const [vendorName, setVendorName] = useState('');
  const [amountSar, setAmountSar] = useState('450');
  const [vatIncluded, setVatIncluded] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<ExpenseEntry['paymentMethod']>('MADA');
  const [date, setDate] = useState('2026-11-17');
  const [receiptRef, setReceiptRef] = useState('REC-9104');

  const expQuery = useQuery({
    queryKey: ['expenses'],
    queryFn: api.getExpenses,
  });

  const createMut = useMutation({
    mutationFn: api.createExpense,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      toast.success(`تم تسجيل مصروف "${created.title}"`);
      setModalOpen(false);
      setTitle('');
      setVendorName('');
    },
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteExpense,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      toast.info('تم حذف قيد المصروف');
    },
  });

  const expenses = expQuery.data ?? [];
  const totalSar = expenses.reduce((s, e) => s + e.amountSar, 0);
  const vatRecoverableSar = expenses
    .filter((e) => e.vatIncluded)
    .reduce((s, e) => s + Math.round((e.amountSar - e.amountSar / 1.15) * 100) / 100, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      if (
        q &&
        !e.title.toLowerCase().includes(q) &&
        !e.vendorName.toLowerCase().includes(q) &&
        !e.receiptRef.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, search, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">متتبع المصاريف التشغيلية</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            تسجيل وتصنيف المصروفات اليومية للفروع مع احتساب الضريبة القابلة للاسترداد
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
          تسجيل مصروف جديد
        </Button>
      </div>

      <AddonActivationBanner
        slug="expenses"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {expQuery.isLoading ? (
            <Skeleton className="h-[340px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>إجمالي المصاريف المسجلة</span>
                    <Wallet className="w-4 h-4 text-[#CF3A69]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatCurrency(totalSar)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">
                    عبر {formatNumber(expenses.length)} قيود تشغيلية
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>ضريبة المدخلات (15%)</span>
                    <Receipt className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#059669] mt-2 tabular-nums">
                    {formatCurrency(vatRecoverableSar)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">مؤهلة للإقرار الضريبي</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>أعلى بند إنفاق</span>
                    <Banknote className="w-4 h-4 text-[#B02652]" />
                  </div>
                  <div className="text-[20px] font-bold text-[#2B151F] mt-2">
                    التسويق والأسطول
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">ضمن الميزانية المعتمدة</div>
                </Card>
              </div>

              <Card className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="w-full sm:max-w-xs">
                    <Input
                      iconStart={<Search className="w-4 h-4" />}
                      placeholder="بحث بالعنوان، الجهة، أو رقم الإيصال..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>
                <Tabs
                  variant="pill"
                  activeId={categoryFilter}
                  onChange={(id) => setCategoryFilter(id as 'ALL' | ExpenseCategory)}
                  items={[
                    { id: 'ALL', label: 'الكل' },
                    ...EXPENSE_CATEGORIES.map((c) => ({ id: c.value, label: c.label })),
                  ]}
                />
              </Card>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="border-b border-[#F3E8EC] bg-[#FFF9FA] text-[12px] text-[#8E717D]">
                        <th className="py-3 px-4 font-medium text-start">البيان والمرجع</th>
                        <th className="py-3 px-4 font-medium text-start">التصنيف والفرع</th>
                        <th className="py-3 px-4 font-medium text-start">المستفيد والتاريخ</th>
                        <th className="py-3 px-4 font-medium text-start">المبلغ</th>
                        <th className="py-3 px-4 font-medium text-end">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3E8EC] text-[13px]">
                      {filtered.map((exp) => (
                        <tr key={exp.id} className="hover:bg-[#FFF9FA]/60">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#2B151F]">{exp.title}</div>
                            <div className="text-[11.5px] text-[#8E717D] tabular-nums">
                              إيصال {exp.receiptRef} · {exp.paymentMethod}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant="neutral">{exp.categoryLabel}</Badge>
                            <div className="text-[11.5px] text-[#8E717D] mt-1">{exp.branchName}</div>
                          </td>
                          <td className="py-3 px-4 text-[#5A3F4B] tabular-nums">
                            <div>{exp.vendorName}</div>
                            <div className="text-[11.5px] text-[#8E717D]">{exp.date}</div>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <div className="font-bold text-[#2B151F]">
                              {formatCurrency(exp.amountSar)}
                            </div>
                            <div className="text-[11px] text-[#8E717D]">
                              {exp.vatIncluded ? 'شامل الضريبة 15%' : 'معفى / بدون ضريبة'}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-end">
                            <Button
                              size="sm"
                              variant="ghost"
                              iconStart={<Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />}
                              onClick={() => deleteMut.mutate(exp.id)}
                            >
                              حذف
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="تسجيل مصروف تشغيلي"
        size="md"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createMut.isPending}
              onClick={() => {
                if (!title.trim() || !vendorName.trim()) {
                  toast.error('يرجى إدخال وصف المصروف واسم المورد/الجهة');
                  return;
                }
                const catLabel =
                  EXPENSE_CATEGORIES.find((c) => c.value === category)?.label ?? 'تشغيلي';
                createMut.mutate({
                  title: title.trim(),
                  category,
                  categoryLabel: catLabel,
                  branchName,
                  vendorName: vendorName.trim(),
                  amountSar: Math.max(1, Number(amountSar) || 0),
                  vatIncluded,
                  paymentMethod,
                  date,
                  receiptRef: receiptRef.trim() || 'REC-NEW',
                });
              }}
            >
              حفظ المصروف
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="وصف المصروف"
            requiredMark
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: تعبئة وقود أسطول التوصيل"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="التصنيف"
              value={category}
              onChange={(v) => setCategory(v as ExpenseCategory)}
              options={EXPENSE_CATEGORIES}
            />
            <Select
              label="الفرع"
              value={branchName}
              onChange={setBranchName}
              options={[
                { value: 'جميع الفروع', label: 'جميع الفروع' },
                { value: 'فرع الرياض — الملقا', label: 'فرع الرياض — الملقا' },
                { value: 'فرع الرياض — النرجس', label: 'فرع الرياض — النرجس' },
                { value: 'فرع جدة — الروضة', label: 'فرع جدة — الروضة' },
              ]}
            />
            <Input
              label="اسم الجهة / المورد"
              requiredMark
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="مثال: محطات الدريس"
            />
            <Input
              label="المبلغ (ر.س)"
              type="number"
              value={amountSar}
              onChange={(e) => setAmountSar(e.target.value)}
              dir="ltr"
            />
            <Select
              label="وسيلة الدفع"
              value={paymentMethod}
              onChange={(v) => setPaymentMethod(v as ExpenseEntry['paymentMethod'])}
              options={[
                { value: 'MADA', label: 'بطاقة مدى' },
                { value: 'CORPORATE_CARD', label: 'بطاقة الشركة' },
                { value: 'BANK_TRANSFER', label: 'تحويل بنكي' },
                { value: 'CASH', label: 'عهدة نقدية' },
              ]}
            />
            <Input
              label="التاريخ"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              dir="ltr"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <Input
              label="رقم الإيصال / الفاتورة"
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              dir="ltr"
            />
            <div className="flex items-center justify-between pt-5">
              <span className="text-[13px] font-medium text-[#2B151F]">شامل ضريبة 15%</span>
              <Switch checked={vatIncluded} onChange={setVatIncluded} />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
