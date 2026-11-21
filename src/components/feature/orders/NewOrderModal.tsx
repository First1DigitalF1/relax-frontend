import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Gift,
  MapPin,
  Percent,
  Plus,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AlertBanner } from '@/src/components/ui/AlertBanner';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { Spinner } from '@/src/components/ui/Spinner';
import { Switch } from '@/src/components/ui/Switch';
import {
  buildNewOrderCatalog,
  selectNewOrderSources,
  type CatalogEntry,
} from '@/src/components/feature/orders/newOrderCatalog';
import { useCities } from '@/src/hooks/useCities';
import { useClients, useCreateClient } from '@/src/hooks/useClients';
import { usePackages, useServices } from '@/src/hooks/useServices';
import { useDrivers, useStaff } from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import { api, ORDER_CREATION_AVAILABLE, type CreateOrderLineInput } from '@/src/lib/api';
import { ApiError } from '@/src/lib/http';
import { TIME_SLOTS } from '@/src/lib/constants';
import { formatCurrency, formatDuration, formatTime12h } from '@/src/lib/formatters';
import { cn, createId } from '@/src/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import type { ClientTag, PaymentMethod, SpaPackage, SpaService } from '@/src/types/domain';

interface NewOrderModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  defaultTime?: string;
  defaultStaffId?: string;
}

interface DraftOrderItem {
  rowId: string;
  catalogKey: string;
  itemType: 'SERVICE' | 'PACKAGE' | 'ADDON';
  itemId: string;
  name: string;
  durationMinutes: number;
  staffId: string;
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  originalPrice?: number;
  discountMode: 'FIXED' | 'PERCENT';
  discountValue: number;
}

const ORDERS_BLOCKED_MESSAGE = 'إنشاء الطلبات غير متاح حالياً حتى تفعيل نظام الطلبات على الخادم';
const CLIENT_TAGS: ClientTag[] = ['جديدة', 'عميلة مميزة', 'VIP', 'باقات', 'متكررة', 'تفضل الهدوء'];
const ARABIC_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function addDaysIso(isoDate: string, delta: number): string {
  const parts = isoDate.split('-').map((p) => Number.parseInt(p, 10));
  const y = parts[0] ?? 2026;
  const m = (parts[1] ?? 11) - 1;
  const d = parts[2] ?? 16;
  const dt = new Date(Date.UTC(y, m, d + delta));
  return dt.toISOString().slice(0, 10);
}

function formatDayColumnHeader(isoDate: string): { weekday: string; dayNum: string; isToday: boolean } {
  const parts = isoDate.split('-').map((p) => Number.parseInt(p, 10));
  const y = parts[0] ?? 2026;
  const m = (parts[1] ?? 11) - 1;
  const d = parts[2] ?? 16;
  const dt = new Date(Date.UTC(y, m, d));
  const weekday = ARABIC_DAYS[dt.getUTCDay()] ?? '';
  return {
    weekday,
    dayNum: String(d),
    isToday: isoDate === '2026-11-16',
  };
}

function formatWeekRangeLabel(startIso: string, endIso: string): string {
  const sParts = startIso.split('-').map((p) => Number.parseInt(p, 10));
  const eParts = endIso.split('-').map((p) => Number.parseInt(p, 10));
  const sDay = sParts[2] ?? 16;
  const sMonth = ARABIC_MONTHS[(sParts[1] ?? 11) - 1] ?? '';
  const eDay = eParts[2] ?? 22;
  const eMonth = ARABIC_MONTHS[(eParts[1] ?? 11) - 1] ?? '';
  const eYear = eParts[0] ?? 2026;
  if (sMonth === eMonth) {
    return `${sDay} – ${eDay} ${eMonth} ${eYear}`;
  }
  return `${sDay} ${sMonth} – ${eDay} ${eMonth} ${eYear}`;
}

function computeLineDiscount(item: DraftOrderItem): number {
  const gross = Math.max(0, item.unitPrice * item.quantity);
  if (item.discountValue <= 0) return 0;
  if (item.discountMode === 'PERCENT') {
    const pct = Math.min(100, Math.max(0, item.discountValue));
    return Math.round(((gross * pct) / 100) * 100) / 100;
  }
  return Math.min(gross, Math.max(0, item.discountValue));
}

function computeLineTotal(item: DraftOrderItem): number {
  const gross = Math.max(0, item.unitPrice * item.quantity);
  return Math.max(0, Math.round((gross - computeLineDiscount(item)) * 100) / 100);
}

interface ItemCatalogPickerProps {
  value: string;
  selectedName: string;
  selectedDuration?: number;
  selectedType?: 'SERVICE' | 'PACKAGE' | 'ADDON';
  catalog: CatalogEntry[];
  onSelect: (entry: CatalogEntry) => void;
}

function ItemCatalogPicker({
  value,
  selectedName,
  selectedDuration,
  selectedType,
  catalog,
  onSelect,
}: ItemCatalogPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'SERVICE' | 'PACKAGE' | 'ADDON'>('ALL');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && e.target instanceof Node && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const counts = useMemo(() => {
    return {
      ALL: catalog.length,
      SERVICE: catalog.filter((c) => c.itemType === 'SERVICE').length,
      PACKAGE: catalog.filter((c) => c.itemType === 'PACKAGE').length,
      ADDON: catalog.filter((c) => c.itemType === 'ADDON').length,
    };
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((entry) => {
      if (filterTab !== 'ALL' && entry.itemType !== filterTab) return false;
      if (!q) return true;
      return entry.name.toLowerCase().includes(q) || entry.categoryLabel.toLowerCase().includes(q);
    });
  }, [catalog, filterTab, query]);

  const typeLabel =
    selectedType === 'PACKAGE' ? 'باقة' : selectedType === 'ADDON' ? 'إضافة' : 'خدمة';

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'w-full min-h-[42px] px-3 py-2 rounded-[10px] border bg-white text-start flex items-center justify-between gap-2 transition-all cursor-pointer',
          open
            ? 'border-[#CF3A69] ring-2 ring-[#CF3A69]/15'
            : 'border-[#F3E8EC] hover:border-[#E8D5DD]'
        )}
      >
        <div className="min-w-0 flex-1">
          {value ? (
            <div>
              <div className="text-[13px] font-bold text-[#2B151F] truncate">{selectedName}</div>
              <div className="text-[11px] text-[#8E717D] flex items-center gap-1.5 mt-0.5 tabular-nums">
                <span className="text-[#CF3A69] font-medium">{typeLabel}</span>
                {typeof selectedDuration === 'number' && selectedDuration > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(selectedDuration)}</span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[13px] text-[#B5A0A8]">
              <Search className="w-4 h-4 shrink-0" />
              <span className="truncate">ابحث عن خدمة أو باقة أو إضافة...</span>
            </div>
          )}
        </div>
        <ChevronDown
          className={cn('w-4 h-4 text-[#8E717D] shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-[340px] sm:w-[390px] max-w-[90vw] bg-white border border-[#F3E8EC] rounded-[12px] shadow-[0_14px_34px_rgba(43,21,31,0.14)] overflow-hidden">
          <div className="p-2.5 border-b border-[#F3E8EC] space-y-2.5 bg-[#FEFCFD]">
            <div className="flex items-center gap-2 px-2.5 h-9 rounded-[8px] border border-[#F3E8EC] bg-white focus-within:border-[#CF3A69]">
              <Search className="w-4 h-4 text-[#8E717D] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحثي باسم الخدمة أو الباقة..."
                className="w-full text-[13px] text-[#2B151F] placeholder:text-[#B5A0A8] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[#8E717D] hover:text-[#2B151F] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto scrollbar-thin">
              {(
                [
                  { id: 'ALL', label: `الكل (${counts.ALL})` },
                  { id: 'SERVICE', label: `الخدمات (${counts.SERVICE})` },
                  { id: 'PACKAGE', label: `الباقات (${counts.PACKAGE})` },
                  { id: 'ADDON', label: `الإضافات (${counts.ADDON})` },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setFilterTab(tabItem.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-[7px] text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    filterTab === tabItem.id
                      ? 'bg-[#2B151F] text-white'
                      : 'bg-white border border-[#F3E8EC] text-[#5A3F4B] hover:border-[#E8D5DD]'
                  )}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="max-h-64 overflow-y-auto scrollbar-thin divide-y divide-[#F3E8EC]/60">
            {filtered.length === 0 ? (
              <li className="px-4 py-6 text-center text-[13px] text-[#8E717D]">
                لا توجد عناصر مطابقة للبحث
              </li>
            ) : (
              filtered.map((entry) => {
                const isSelected = value === entry.key;
                return (
                  <li key={entry.key}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(entry);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={cn(
                        'w-full px-3.5 py-2.5 text-start flex items-center justify-between gap-3 transition-colors cursor-pointer',
                        isSelected ? 'bg-[#FFF9FA]' : 'hover:bg-[#FFF9FA]'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-bold text-[#2B151F] truncate">
                            {entry.name}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#CF3A69] shrink-0" />}
                        </div>
                        <div className="text-[11px] text-[#8E717D] mt-0.5 flex items-center gap-1.5">
                          <span>{entry.categoryLabel}</span>
                          {entry.durationMinutes > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{entry.durationMinutes} دقيقة</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-end shrink-0 tabular-nums">
                        <div className="text-[13px] font-bold text-[#CF3A69]">
                          {formatCurrency(entry.price)}
                        </div>
                        {entry.originalPrice && entry.originalPrice > entry.price && (
                          <div className="text-[11px] text-[#B5A0A8] line-through">
                            {formatCurrency(entry.originalPrice)}
                          </div>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function NewOrderModal({
  open,
  onClose,
  defaultDate = '2026-11-16',
  defaultTime = '16:00',
  defaultStaffId,
}: NewOrderModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: citiesData } = useCities();
  const { data: clientsData } = useClients({ pageSize: 100 });
  const { data: servicesData } = useServices();
  const { data: packagesData } = usePackages();
  const { data: staffData } = useStaff();
  const { data: driversData } = useDrivers();
  const createClientMutation = useCreateClient();

  const cities = citiesData?.cities ?? [];
  const branches = citiesData?.branches ?? [];
  const clients = clientsData?.items ?? [];
  // Only what a customer could book right now: active services and visitor-visible packages (S2). Memoized so the
  // filtered arrays keep their identity between renders (they are effect/memo dependencies below).
  const { services, packages } = useMemo<{ services: SpaService[]; packages: SpaPackage[] }>(
    () => selectNewOrderSources(servicesData ?? [], packagesData ?? []),
    [servicesData, packagesData]
  );
  const staff = staffData ?? [];
  const drivers = driversData ?? [];

  // Unified catalog of services, packages, and add-ons (add-ons only from the active services above)
  const catalog = useMemo<CatalogEntry[]>(() => buildNewOrderCatalog(services, packages), [services, packages]);

  // Top & Client state
  const [branchId, setBranchId] = useState('branch-riyadh');
  const [useOldPrice, setUseOldPrice] = useState(false);
  const [clientId, setClientId] = useState('');

  // Gift state
  const [isGift, setIsGift] = useState(false);
  const [giftRecipientName, setGiftRecipientName] = useState('');
  const [giftRecipientPhone, setGiftRecipientPhone] = useState('');
  const [giftRecipientEmail, setGiftRecipientEmail] = useState('');
  const [giftSenderName, setGiftSenderName] = useState('');
  const [giftRecipientAddress, setGiftRecipientAddress] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [giftSendMode, setGiftSendMode] = useState<'NOW' | 'SCHEDULED'>('NOW');
  const [giftSendDate, setGiftSendDate] = useState('2026-11-17');

  // Multi-item Order Lines
  const [orderItems, setOrderItems] = useState<DraftOrderItem[]>([]);

  // Appointment Slots
  const [overrideAvailability, setOverrideAvailability] = useState(false);
  const [specifyTime, setSpecifyTime] = useState(true);
  const [weekStartDate, setWeekStartDate] = useState(defaultDate);
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [selectedTime, setSelectedTime] = useState(defaultTime);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [expandedDaySlots, setExpandedDaySlots] = useState<Record<string, boolean>>({});

  // Delivery Address, Driver, & Delivery Fee
  const [selectedAddressId, setSelectedAddressId] = useState<string>('NEW');
  const [newAddrLabel, setNewAddrLabel] = useState('المنزل');
  const [newAddrCityId, setNewAddrCityId] = useState('city-riyadh');
  const [newAddrDistrict, setNewAddrDistrict] = useState('');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrNotes, setNewAddrNotes] = useState('');
  const [saveNewAddressToClient, setSaveNewAddressToClient] = useState(true);
  const [deliveryDriverId, setDeliveryDriverId] = useState('NONE');
  const [deliveryFee, setDeliveryFee] = useState<number>(0);

  // Discounts, Coupons, Vouchers, & Payment
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; type: 'PERCENT' | 'FIXED'; value: number } | null>(null);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; amount: number } | null>(null);
  const [manualDiscountOpen, setManualDiscountOpen] = useState(false);
  const [manualDiscountMode, setManualDiscountMode] = useState<'FIXED' | 'PERCENT'>('FIXED');
  const [manualDiscountValue, setManualDiscountValue] = useState<number>(0);

  const [recordPaymentNow, setRecordPaymentNow] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MADA');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Nested Add Client modal
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newType, setNewType] = useState<'INDIVIDUAL' | 'VIP_GROUP'>('INDIVIDUAL');
  const [newTags, setNewTags] = useState<string[]>(['جديدة']);
  const [newIsSaudi, setNewIsSaudi] = useState(true);
  const [newClientNotes, setNewClientNotes] = useState('');

  // Reset form cleanly when opened
  useEffect(() => {
    if (!open) return;
    const firstService = services[0];
    const initialStaff = defaultStaffId ?? staff[0]?.id ?? '';
    setSelectedDate(defaultDate);
    setWeekStartDate(defaultDate);
    setSelectedTime(defaultTime);
    setExpandedDaySlots({});

    if (orderItems.length === 0 && firstService) {
      setOrderItems([
        {
          rowId: createId('row'),
          catalogKey: `SRV:${firstService.id}`,
          itemType: 'SERVICE',
          itemId: firstService.id,
          name: firstService.nameAr,
          durationMinutes: firstService.durationMinutes,
          staffId: initialStaff,
          quantity: 1,
          unitPrice: firstService.price,
          regularPrice: firstService.price,
          originalPrice: firstService.originalPrice,
          discountMode: 'FIXED',
          discountValue: 0,
        },
      ]);
    }
  }, [open, services, staff, defaultDate, defaultTime, defaultStaffId, orderItems.length]);

  const activeClient = useMemo(() => clients.find((c) => c.id === clientId), [clients, clientId]);

  // Auto-select default client address & branch delivery fee when client or branch changes
  useEffect(() => {
    if (!activeClient) {
      setSelectedAddressId('NEW');
      return;
    }
    const firstAddr = activeClient.addresses[0];
    if (firstAddr) {
      setSelectedAddressId(firstAddr.id);
      const city = cities.find((c) => c.id === firstAddr.cityId);
      if (city) {
        setDeliveryFee(city.deliveryFee);
      }
    } else {
      setSelectedAddressId('NEW');
      setNewAddrCityId(activeClient.cityId);
      setNewAddrDistrict('');
      setNewAddrStreet(activeClient.address);
      const city = cities.find((c) => c.id === activeClient.cityId);
      if (city) {
        setDeliveryFee(city.deliveryFee);
      }
    }
  }, [activeClient, cities]);

  const handleBranchChange = (newBranchId: string) => {
    setBranchId(newBranchId);
    const branch = branches.find((b) => b.id === newBranchId);
    if (branch) {
      const city = cities.find((c) => c.id === branch.cityId);
      if (city) {
        setDeliveryFee(city.deliveryFee);
        setNewAddrCityId(city.id);
      }
      const branchDriver = drivers.find((d) => d.branchId === branch.id && d.active);
      if (deliveryDriverId !== 'NONE' && branchDriver) {
        setDeliveryDriverId(branchDriver.id);
      }
    }
  };

  // Sync Old Price toggle across all active rows
  const handleToggleOldPrice = (checked: boolean) => {
    setUseOldPrice(checked);
    setOrderItems((prev) =>
      prev.map((row) => {
        if (!row.catalogKey) return row;
        const targetPrice =
          checked && row.originalPrice ? row.originalPrice : row.regularPrice;
        return { ...row, unitPrice: targetPrice };
      })
    );
  };

  const validItems = useMemo(
    () => orderItems.filter((item) => Boolean(item.catalogKey && item.itemId)),
    [orderItems]
  );

  const itemsGrossTotal = useMemo(
    () => validItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [validItems]
  );

  const itemsDiscountTotal = useMemo(
    () => validItems.reduce((sum, item) => sum + computeLineDiscount(item), 0),
    [validItems]
  );

  const itemsNetAfterItemDiscounts = Math.max(0, itemsGrossTotal - itemsDiscountTotal);

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.type === 'PERCENT') {
      return Math.round((itemsNetAfterItemDiscounts * appliedCoupon.value) / 100);
    }
    return Math.min(itemsNetAfterItemDiscounts, appliedCoupon.value);
  }, [appliedCoupon, itemsNetAfterItemDiscounts]);

  const voucherDiscount = appliedVoucher
    ? Math.min(Math.max(0, itemsNetAfterItemDiscounts - couponDiscount), appliedVoucher.amount)
    : 0;

  const manualDiscountAmount = useMemo(() => {
    if (manualDiscountValue <= 0) return 0;
    const remainingAfterCodes = Math.max(
      0,
      itemsNetAfterItemDiscounts - couponDiscount - voucherDiscount
    );
    if (manualDiscountMode === 'PERCENT') {
      const pct = Math.min(100, Math.max(0, manualDiscountValue));
      return Math.round(((remainingAfterCodes * pct) / 100) * 100) / 100;
    }
    return Math.min(remainingAfterCodes, Math.max(0, manualDiscountValue));
  }, [manualDiscountMode, manualDiscountValue, itemsNetAfterItemDiscounts, couponDiscount, voucherDiscount]);

  const orderLevelDiscountTotal = couponDiscount + voucherDiscount + manualDiscountAmount;
  const totalCombinedDiscount = itemsDiscountTotal + orderLevelDiscountTotal;
  const servicesAfterAllDiscounts = Math.max(0, itemsNetAfterItemDiscounts - orderLevelDiscountTotal);
  const safeDeliveryFee = Math.max(0, Number.isFinite(deliveryFee) ? deliveryFee : 0);
  const grandTotal = Math.max(0, Math.round((servicesAfterAllDiscounts + safeDeliveryFee) * 100) / 100);
  const vatAmount = Math.round(grandTotal * 0.15 * 100) / 100;
  const subtotalExVat = Math.round((grandTotal - vatAmount) * 100) / 100;

  const isDirty = Boolean(
    clientId ||
      notes ||
      additionalInfo ||
      giftRecipientName ||
      couponInput ||
      voucherInput ||
      manualDiscountValue > 0 ||
      validItems.length > 1 ||
      validItems.some((i) => i.quantity > 1 || i.discountValue > 0)
  );

  // Item CRUD handlers
  const handleAddEmptyRow = () => {
    setOrderItems((prev) => [
      ...prev,
      {
        rowId: createId('row'),
        catalogKey: '',
        itemType: 'SERVICE',
        itemId: '',
        name: '',
        durationMinutes: 0,
        staffId: defaultStaffId ?? staff[0]?.id ?? '',
        quantity: 1,
        unitPrice: 0,
        regularPrice: 0,
        discountMode: 'FIXED',
        discountValue: 0,
      },
    ]);
  };

  const handleSelectCatalogItem = (rowId: string, entry: CatalogEntry) => {
    const resolvedPrice =
      useOldPrice && entry.originalPrice ? entry.originalPrice : entry.price;
    setOrderItems((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? {
              ...row,
              catalogKey: entry.key,
              itemType: entry.itemType,
              itemId: entry.itemId,
              name: entry.name,
              durationMinutes: entry.durationMinutes,
              unitPrice: resolvedPrice,
              regularPrice: entry.price,
              originalPrice: entry.originalPrice,
              staffId: row.staffId || defaultStaffId || staff[0]?.id || '',
            }
          : row
      )
    );
  };

  const handleAddSuggestedAddon = (serviceId: string, addonId: string) => {
    const entry = catalog.find((c) => c.key === `ADD:${serviceId}:${addonId}`);
    if (!entry) return;
    const existing = orderItems.find((row) => row.catalogKey === entry.key);
    if (existing) {
      setOrderItems((prev) =>
        prev.map((row) =>
          row.rowId === existing.rowId ? { ...row, quantity: row.quantity + 1 } : row
        )
      );
      toast.info(`تمت زيادة كمية «${entry.name}»`);
      return;
    }
    setOrderItems((prev) => [
      ...prev,
      {
        rowId: createId('row'),
        catalogKey: entry.key,
        itemType: 'ADDON',
        itemId: entry.itemId,
        name: entry.name,
        durationMinutes: entry.durationMinutes,
        staffId: orderItems[0]?.staffId || defaultStaffId || staff[0]?.id || '',
        quantity: 1,
        unitPrice: entry.price,
        regularPrice: entry.price,
        discountMode: 'FIXED',
        discountValue: 0,
      },
    ]);
  };

  const handleUpdateRow = (rowId: string, patch: Partial<DraftOrderItem>) => {
    setOrderItems((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row))
    );
  };

  const handleDuplicateRow = (row: DraftOrderItem) => {
    const copy: DraftOrderItem = { ...row, rowId: createId('row') };
    setOrderItems((prev) => {
      const idx = prev.findIndex((r) => r.rowId === row.rowId);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleRemoveRow = (rowId: string) => {
    setOrderItems((prev) => {
      if (prev.length <= 1) {
        return [
          {
            rowId: createId('row'),
            catalogKey: '',
            itemType: 'SERVICE',
            itemId: '',
            name: '',
            durationMinutes: 0,
            staffId: defaultStaffId ?? staff[0]?.id ?? '',
            quantity: 1,
            unitPrice: 0,
            regularPrice: 0,
            discountMode: 'FIXED',
            discountValue: 0,
          },
        ];
      }
      return prev.filter((r) => r.rowId !== rowId);
    });
  };

  // Availability toggle
  const handleToggleOverrideAvailability = (val: boolean) => {
    setSlotsLoading(true);
    setOverrideAvailability(val);
    setTimeout(() => setSlotsLoading(false), 320);
  };

  // Coupon & Voucher
  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    if (code === 'RELAX20') {
      setAppliedCoupon({ code, type: 'PERCENT', value: 20 });
      toast.success('تم تطبيق كود الخصم RELAX20 (خصم 20%)');
    } else if (code === 'WELCOME50') {
      setAppliedCoupon({ code, type: 'FIXED', value: 50 });
      toast.success('تم تطبيق كود الخصم WELCOME50 (-50 ر.س)');
    } else if (code === 'VIP100') {
      setAppliedCoupon({ code, type: 'FIXED', value: 100 });
      toast.success('تم تطبيق كود الخصم VIP100 (-100 ر.س)');
    } else {
      toast.error('كود الكوبون غير صالح (جربي RELAX20 أو WELCOME50)');
    }
  };

  const handleApplyVoucher = () => {
    const code = voucherInput.trim().toUpperCase();
    if (!code) return;
    if (code === 'SPA100' || code === 'GIFT100') {
      setAppliedVoucher({ code, amount: 100 });
      toast.success(`تم تفعيل قسيمة الخدمات ${code} بقيمة 100 ر.س`);
    } else {
      toast.error('رمز القسيمة غير صالح (جربي SPA100)');
    }
  };

  // Nested Client Create
  const handleCreateClient = async () => {
    // S3 amendment (D2): while order creation is blocked, the order form must not save a browser-only mock client.
    // api.createClient itself stays unchanged (the Clients page still uses it).
    if (!ORDER_CREATION_AVAILABLE) {
      toast.error(ORDERS_BLOCKED_MESSAGE);
      return;
    }
    if (!newFirstName.trim() || !newLastName.trim() || newPhone.trim().length < 9) {
      toast.error('يرجى إدخال الاسم ورقم الجوال بشكل صحيح');
      return;
    }
    const validTags = CLIENT_TAGS.filter((t) => newTags.includes(t));
    const created = await createClientMutation.mutateAsync({
      firstName: newFirstName.trim(),
      lastName: newLastName.trim(),
      phone: newPhone.trim(),
      email: newEmail.trim() || undefined,
      type: newType,
      tags: validTags,
      isSaudi: newIsSaudi,
      cityId: newAddrCityId || 'city-riyadh',
      address: newAddress.trim() || 'الرياض',
      notes: newClientNotes.trim() || undefined,
    });
    setClientId(created.id);
    setAddClientOpen(false);
    setNewFirstName('');
    setNewLastName('');
    setNewPhone('');
    setNewEmail('');
    setNewAddress('');
    setNewClientNotes('');
    toast.success(`تمت إضافة العميلة ${created.fullName} بنجاح`);
  };

  // Resolve Delivery Address string
  const resolvedDeliveryAddress = useMemo(() => {
    if (selectedAddressId !== 'NEW' && activeClient) {
      const saved = activeClient.addresses.find((a) => a.id === selectedAddressId);
      if (saved) {
        return `${saved.cityName}، ${saved.district}، ${saved.street}${saved.notes ? ` (${saved.notes})` : ''}`;
      }
    }
    const cityName = cities.find((c) => c.id === newAddrCityId)?.nameAr ?? 'الرياض';
    const parts = [cityName, newAddrDistrict.trim(), newAddrStreet.trim()].filter(Boolean);
    const base = parts.join('، ');
    return newAddrNotes.trim() ? `${base} (${newAddrNotes.trim()})` : base || activeClient?.address || 'الرياض';
  }, [selectedAddressId, activeClient, cities, newAddrCityId, newAddrDistrict, newAddrStreet, newAddrNotes]);

  const canSubmit = Boolean(ORDER_CREATION_AVAILABLE && clientId && validItems.length > 0 && !submitting);

  const handleSubmitOrder = async () => {
    // S3 (D2): real-API mode has no order API yet. Stop before any mock write (address, order) happens.
    if (!ORDER_CREATION_AVAILABLE) {
      toast.error(ORDERS_BLOCKED_MESSAGE);
      return;
    }
    if (!clientId) {
      toast.error('يرجى اختيار العميلة أولاً');
      return;
    }
    if (validItems.length === 0) {
      toast.error('يرجى إضافة خدمة أو عنصر واحد على الأقل');
      return;
    }

    setSubmitting(true);
    try {
      // Save newly typed address to client profile if opted in
      if (
        selectedAddressId === 'NEW' &&
        saveNewAddressToClient &&
        activeClient &&
        (newAddrDistrict.trim() || newAddrStreet.trim())
      ) {
        await api.addClientAddress(activeClient.id, {
          label: newAddrLabel.trim() || 'عنوان جديد',
          cityId: newAddrCityId,
          district: newAddrDistrict.trim() || 'الحي',
          street: newAddrStreet.trim() || activeClient.address,
          notes: newAddrNotes.trim() || undefined,
        });
      }

      const lineInputs: CreateOrderLineInput[] = validItems.map((item) => ({
        itemType: item.itemType,
        itemId: item.itemId,
        name: item.name,
        staffId: item.staffId || undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: computeLineDiscount(item),
        durationMinutes: item.durationMinutes,
      }));

      const selectedDriver =
        deliveryDriverId !== 'NONE'
          ? drivers.find((d) => d.id === deliveryDriverId)
          : undefined;

      const combinedNotes = [additionalInfo.trim(), notes.trim()].filter(Boolean).join(' · ');

      const { order } = await api.createOrder({
        clientId,
        branchId,
        staffId: validItems[0]?.staffId || defaultStaffId || staff[0]?.id,
        date: selectedDate,
        startTime: selectedTime,
        specifyTime,
        items: lineInputs,
        couponCode: appliedCoupon?.code,
        voucherCode: appliedVoucher?.code,
        manualDiscount: manualDiscountAmount,
        deliveryFee: safeDeliveryFee,
        deliveryAddress: resolvedDeliveryAddress,
        deliveryDriverId: selectedDriver?.id,
        deliveryDriverName: selectedDriver?.name,
        isGift,
        giftDetails: isGift
          ? {
              recipientName: giftRecipientName || 'ضيفة مميزة',
              recipientPhone: giftRecipientPhone || '0500000000',
              recipientAddress: giftRecipientAddress || resolvedDeliveryAddress,
              message: giftMessage || (giftSenderName ? `هدية من ${giftSenderName}` : undefined),
              sendMode: giftSendMode,
              sendDate: giftSendMode === 'SCHEDULED' ? giftSendDate : undefined,
            }
          : undefined,
        notes: combinedNotes || undefined,
        recordPaymentNow,
        paymentMethod,
        source: 'ADMIN',
      });

      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast.success(`تم إنشاء الطلب ${order.orderNumber} بنجاح (${order.items.length} عناصر)`);

      // Reset draft state before closing
      setOrderItems([]);
      setClientId('');
      setCouponInput('');
      setAppliedCoupon(null);
      setVoucherInput('');
      setAppliedVoucher(null);
      setManualDiscountValue(0);
      setManualDiscountOpen(false);
      setDeliveryDriverId('NONE');
      setAdditionalInfo('');
      setNotes('');
      setIsGift(false);
      onClose();
    } catch (e) {
      // ApiError carries an Arabic message (e.g. an unknown service/add-on, or ORDERS_NOT_AVAILABLE).
      toast.error(e instanceof ApiError ? e.message : 'تعذر إنشاء الطلب، يرجى المحاولة مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  };

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => addDaysIso(weekStartDate, idx)),
    [weekStartDate]
  );

  const suggestedAddonsForOrder = useMemo(() => {
    const activeServiceIds = validItems
      .filter((i) => i.itemType === 'SERVICE')
      .map((i) => i.itemId);
    const list: { serviceId: string; serviceName: string; addonId: string; nameAr: string; price: number }[] = [];
    services.forEach((s) => {
      if (activeServiceIds.includes(s.id)) {
        s.addons.forEach((a) => {
          list.push({
            serviceId: s.id,
            serviceName: s.nameAr,
            addonId: a.id,
            nameAr: a.nameAr,
            price: a.price,
          });
        });
      }
    });
    return list;
  }, [validItems, services]);

  const weekEndDate = weekDates[weekDates.length - 1] ?? weekStartDate;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="طلب جديد"
        subtitle="أضيفي العميلة والعناصر، ثم اختاري الموعد وموقع التوصيل. الإجمالي يتحدث مع كل تغيير."
        size="2xl"
        hasUnsavedChanges={isDirty}
        unsavedMessage="ستفقد ما أدخلته في هذا الطلب. هل تريد المتابعة؟"
        headerExtra={
          <div className="flex items-center gap-2.5">
            {isGift && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#F4D4DE]/70 text-[#B02652] text-[12px] font-bold">
                <Gift className="w-3.5 h-3.5" />
                <span>هدية</span>
              </span>
            )}
            <Select
              value={branchId}
              onChange={handleBranchChange}
              options={branches.map((b) => ({ value: b.id, label: `الفرع: ${b.nameAr}` }))}
              className="w-44"
            />
          </div>
        }
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="text-[11px] text-[#8E717D]">الإجمالي شامل الضريبة</div>
                <div className="text-[18px] font-bold text-[#CF3A69] tabular-nums">
                  {formatCurrency(grandTotal)}
                </div>
              </div>
              {!ORDER_CREATION_AVAILABLE ? (
                <div className="text-[12px] font-medium text-[#B45309]">{ORDERS_BLOCKED_MESSAGE}</div>
              ) : !clientId || validItems.length === 0 ? (
                <div className="text-[12px] text-[#8E717D] flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full border border-[#E8D5DD] inline-flex items-center justify-center text-[10px] font-bold">
                    !
                  </span>
                  <span>
                    {!clientId && validItems.length === 0
                      ? 'اختاري العميلة وأضيفي عنصراً واحداً على الأقل'
                      : !clientId
                        ? 'اختاري العميلة للمتابعة'
                        : 'أضيفي خدمة أو عنصراً واحداً على الأقل'}
                  </span>
                </div>
              ) : (
                <div className="text-[12px] font-medium text-[#065F46]">
                  جاهز للإنشاء · {validItems.length} {validItems.length === 1 ? 'عنصر' : 'عناصر'}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <Button variant="secondary" size="md" onClick={onClose}>
                إلغاء
              </Button>
              <Button
                variant="primary"
                size="md"
                loading={submitting}
                disabled={!canSubmit}
                iconStart={isGift ? <Gift className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                onClick={handleSubmitOrder}
              >
                {isGift ? 'إنشاء طلب الإهداء' : 'إنشاء الطلب'}
              </Button>
            </div>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Form Column (Right in RTL) */}
          <div className="lg:col-span-8 space-y-5">
            {!ORDER_CREATION_AVAILABLE && (
              <AlertBanner variant="warning" title="إنشاء الطلبات غير متاح حالياً">
                لا يوجد نظام طلبات على الخادم بعد، لذلك أُوقف إنشاء الطلبات من لوحة التحكم مؤقتاً حتى لا تُحفظ طلبات
                وهمية في المتصفح فقط. يمكنكِ استعراض الكتالوج والأسعار دون حفظ.
              </AlertBanner>
            )}
            {/* Top Mode Strip */}
            <div className="px-4 py-2.5 rounded-[10px] border border-[#F3E8EC] bg-[#FEFCFD] flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] text-[#5A3F4B]">
                يدعم إضافة أكثر من خدمة أو باقة، وتعديل الكمية والخصم لكل عنصر، وتعيين السائق ورسوم التوصيل.
              </span>
              <Switch
                size="sm"
                checked={useOldPrice}
                onChange={handleToggleOldPrice}
                label="استخدام السعر القديم"
              />
            </div>

            {/* 1. Client Section */}
            <section className="p-5 rounded-[12px] border border-[#F3E8EC] bg-white space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-bold text-[#2B151F]">العميلة</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  iconStart={<UserPlus className="w-4 h-4" />}
                  disabled={!ORDER_CREATION_AVAILABLE}
                  title={ORDER_CREATION_AVAILABLE ? undefined : ORDERS_BLOCKED_MESSAGE}
                  onClick={() => setAddClientOpen(true)}
                >
                  + أضيفي عميلة جديدة
                </Button>
              </div>

              <Select
                label="اختيار العميلة"
                requiredMark
                searchable
                value={clientId}
                onChange={setClientId}
                placeholder="ابحثي بالاسم أو رقم الجوال..."
                options={clients.map((c) => ({
                  value: c.id,
                  label: `${c.fullName} — ${c.phone} (${c.cityName})`,
                }))}
              />

              {activeClient && (
                <div className="px-3.5 py-2 rounded-[8px] bg-[#FFF9FA] border border-[#F3E8EC] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5A3F4B]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#2B151F]">{activeClient.fullName}</span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="tabular-nums">{activeClient.phone}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeClient.cityName}</span>
                  </div>
                  <div className="tabular-nums font-medium text-[#CF3A69]">
                    {activeClient.loyaltyPoints} نقطة ولاء · {activeClient.totalOrders} طلبات سابقة
                  </div>
                </div>
              )}
            </section>

            {/* 2. Gift Toggle Section */}
            <section className="p-5 rounded-[12px] border border-[#F3E8EC] bg-white space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-[#FFF9FA] border border-[#F4D4DE] flex items-center justify-center text-[#CF3A69] shrink-0">
                    <Gift className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="text-[14px] font-bold text-[#2B151F]">هذا الطلب هدية</div>
                    <div className="text-[12px] text-[#8E717D]">
                      تُرسل الخدمات للمستلمة ببطاقة إهداء فاخرة مع رسالة مخصصة وتنسيق الزيارة المنزلية.
                    </div>
                  </div>
                </div>
                <Switch checked={isGift} onChange={setIsGift} />
              </div>

              {isGift && (
                <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F4D4DE] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input
                      label="اسم المستلمة"
                      requiredMark
                      value={giftRecipientName}
                      onChange={(e) => setGiftRecipientName(e.target.value)}
                      placeholder="اكتبي اسم المستلمة"
                    />
                    <Input
                      label="جوال المستلمة"
                      variant="phone"
                      requiredMark
                      value={giftRecipientPhone}
                      onChange={(e) => setGiftRecipientPhone(e.target.value)}
                      placeholder="5XXXXXXXX"
                    />
                    <Input
                      label="البريد الإلكتروني للمستلمة"
                      optional
                      variant="email"
                      value={giftRecipientEmail}
                      onChange={(e) => setGiftRecipientEmail(e.target.value)}
                      placeholder="name@example.com"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="اسم المُهدِية كما يظهر في الهدية"
                      optional
                      value={giftSenderName}
                      onChange={(e) => setGiftSenderName(e.target.value)}
                      placeholder="مثال: أختك سارة"
                    />
                    <Input
                      label="عنوان المستلمة كما يظهر في الخريطة"
                      optional
                      value={giftRecipientAddress}
                      onChange={(e) => setGiftRecipientAddress(e.target.value)}
                      placeholder="الحي، الشارع، رقم الفيلا..."
                    />
                  </div>
                  <Textarea
                    label="رسالة شخصية"
                    optional
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    placeholder="اكتبي رسالة دافئة للمستلمة..."
                    rows={2}
                  />
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-[13px] font-medium text-[#2B151F]">متى تصل الهدية؟</span>
                    <RadioGroup
                      layout="segmented"
                      value={giftSendMode}
                      onChange={(v) => setGiftSendMode(v === 'SCHEDULED' ? 'SCHEDULED' : 'NOW')}
                      options={[
                        { value: 'NOW', label: 'الآن' },
                        { value: 'SCHEDULED', label: 'في تاريخ' },
                      ]}
                    />
                    {giftSendMode === 'SCHEDULED' && (
                      <input
                        type="date"
                        value={giftSendDate}
                        onChange={(e) => setGiftSendDate(e.target.value)}
                        className="h-9 px-3 rounded-[8px] border border-[#F3E8EC] bg-white text-[13px] tabular-nums"
                      />
                    )}
                  </div>
                  <div className="px-3.5 py-2.5 rounded-[8px] bg-white border border-[#F3E8EC] text-[12px] text-[#5A3F4B]">
                    تُرسل الهدية بعد دفع الطلب كاملاً. إن لم يُدفع الآن يبقى الطلب بانتظار السداد وتُرسل الهدية تلقائياً عند إتمام الدفع.
                  </div>
                </div>
              )}
            </section>

            {/* 3. Multi-Item Line Editor Section (Exact Video Pattern) */}
            <section className="p-5 rounded-[12px] border border-[#F3E8EC] bg-white space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-bold text-[#2B151F]">العناصر</h3>
                  <span className="text-[12px] font-bold text-[#CF3A69] tabular-nums">
                    ({validItems.length})
                  </span>
                </div>
                <span className="text-[12px] text-[#8E717D]">
                  أضيفي خدمات متعددة أو باقات أو إضافات في نفس الطلب
                </span>
              </div>

              {/* Desktop Table Header */}
              <div className="hidden md:grid grid-cols-12 gap-2.5 px-3 pb-1.5 border-b border-[#F3E8EC] text-[12px] font-bold text-[#8E717D]">
                <div className="col-span-4">العنصر</div>
                <div className="col-span-3">مزود الخدمة / الأخصائية</div>
                <div className="col-span-2 text-center">الكمية</div>
                <div className="col-span-1 text-center">سعر الوحدة</div>
                <div className="col-span-2 text-end">الخصم والإجمالي</div>
              </div>

              {/* Item Rows */}
              <div className="space-y-3">
                {orderItems.map((row) => {
                  const lineDiscount = computeLineDiscount(row);
                  const lineTotal = computeLineTotal(row);

                  return (
                    <div
                      key={row.rowId}
                      className="p-3 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                        {/* Item Selector */}
                        <div className="md:col-span-4">
                          <div className="md:hidden text-[11px] font-medium text-[#8E717D] mb-1">
                            العنصر
                          </div>
                          <ItemCatalogPicker
                            value={row.catalogKey}
                            selectedName={row.name}
                            selectedDuration={row.durationMinutes}
                            selectedType={row.itemType}
                            catalog={catalog}
                            onSelect={(entry) => handleSelectCatalogItem(row.rowId, entry)}
                          />
                        </div>

                        {/* Staff / Provider Selector */}
                        <div className="md:col-span-3">
                          <div className="md:hidden text-[11px] font-medium text-[#8E717D] mb-1">
                            الأخصائية
                          </div>
                          <Select
                            searchable
                            value={row.staffId}
                            onChange={(val) => handleUpdateRow(row.rowId, { staffId: val })}
                            placeholder="اختاري الأخصائية"
                            options={staff.map((st) => ({
                              value: st.id,
                              label: `${st.name} (${st.branchName})`,
                            }))}
                          />
                        </div>

                        {/* Quantity Stepper */}
                        <div className="md:col-span-2">
                          <div className="md:hidden text-[11px] font-medium text-[#8E717D] mb-1">
                            الكمية
                          </div>
                          <div className="h-10 rounded-[8px] border border-[#F3E8EC] bg-white flex items-center justify-between px-1">
                            <button
                              type="button"
                              aria-label="إنقاص الكمية"
                              disabled={row.quantity <= 1}
                              onClick={() =>
                                handleUpdateRow(row.rowId, {
                                  quantity: Math.max(1, row.quantity - 1),
                                })
                              }
                              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              aria-label="الكمية"
                              value={row.quantity}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                handleUpdateRow(row.rowId, {
                                  quantity: Number.isFinite(parsed) && parsed >= 1 ? parsed : 1,
                                });
                              }}
                              className="w-10 text-center text-[13px] font-bold text-[#2B151F] tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label="زيادة الكمية"
                              onClick={() =>
                                handleUpdateRow(row.rowId, { quantity: row.quantity + 1 })
                              }
                              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Unit Price */}
                        <div className="md:col-span-1">
                          <div className="md:hidden text-[11px] font-medium text-[#8E717D] mb-1">
                            سعر الوحدة
                          </div>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            aria-label="سعر الوحدة"
                            value={row.unitPrice}
                            onChange={(e) => {
                              const parsed = Number.parseFloat(e.target.value);
                              handleUpdateRow(row.rowId, {
                                unitPrice: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                              });
                            }}
                            className="w-full h-10 px-2 rounded-[8px] border border-[#F3E8EC] bg-white text-center text-[13px] font-bold text-[#2B151F] tabular-nums focus:outline-none focus:border-[#CF3A69]"
                          />
                        </div>

                        {/* Line Total + Actions */}
                        <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                          <div className="text-end">
                            <div className="text-[13px] font-bold text-[#2B151F] tabular-nums">
                              {formatCurrency(lineTotal)}
                            </div>
                            {lineDiscount > 0 && (
                              <div className="text-[11px] font-medium text-[#10B981] tabular-nums">
                                خصم -{formatCurrency(lineDiscount)}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title="تكرار العنصر"
                              aria-label="تكرار العنصر"
                              onClick={() => handleDuplicateRow(row)}
                              className="w-7 h-7 rounded-[7px] border border-[#F3E8EC] bg-white flex items-center justify-center text-[#5A3F4B] hover:border-[#CF3A69] hover:text-[#CF3A69] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="حذف العنصر"
                              aria-label="حذف العنصر"
                              onClick={() => handleRemoveRow(row.rowId)}
                              className="w-7 h-7 rounded-[7px] border border-[#F3E8EC] bg-white flex items-center justify-center text-[#8E717D] hover:border-[#EF4444] hover:text-[#EF4444] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Per-item Discount Control Bar */}
                      {row.catalogKey && (
                        <div className="pt-2 border-t border-[#F3E8EC]/70 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[12px] font-medium text-[#5A3F4B] flex items-center gap-1">
                              <Percent className="w-3.5 h-3.5 text-[#CF3A69]" />
                              <span>خصم على هذا العنصر:</span>
                            </span>
                            <div className="inline-flex rounded-[7px] border border-[#F3E8EC] bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() => handleUpdateRow(row.rowId, { discountMode: 'FIXED' })}
                                className={cn(
                                  'px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors',
                                  row.discountMode === 'FIXED'
                                    ? 'bg-[#2B151F] text-white'
                                    : 'text-[#5A3F4B] hover:bg-[#FFF9FA]'
                                )}
                              >
                                ر.س
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateRow(row.rowId, { discountMode: 'PERCENT' })}
                                className={cn(
                                  'px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors',
                                  row.discountMode === 'PERCENT'
                                    ? 'bg-[#2B151F] text-white'
                                    : 'text-[#5A3F4B] hover:bg-[#FFF9FA]'
                                )}
                              >
                                %
                              </button>
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={row.discountMode === 'PERCENT' ? 100 : row.unitPrice * row.quantity}
                              aria-label="قيمة خصم العنصر"
                              value={row.discountValue}
                              onChange={(e) => {
                                const val = Number.parseFloat(e.target.value);
                                handleUpdateRow(row.rowId, {
                                  discountValue: Number.isFinite(val) && val >= 0 ? val : 0,
                                });
                              }}
                              className="w-20 h-7 px-2 rounded-[7px] border border-[#F3E8EC] bg-white text-[12px] font-bold text-[#2B151F] tabular-nums focus:outline-none focus:border-[#CF3A69]"
                            />
                            {row.discountValue > 0 && (
                              <button
                                type="button"
                                onClick={() => handleUpdateRow(row.rowId, { discountValue: 0 })}
                                className="text-[11px] text-[#8E717D] hover:text-[#EF4444] cursor-pointer"
                              >
                                تصفير
                              </button>
                            )}
                          </div>

                          <div className="text-[11px] text-[#8E717D] tabular-nums">
                            السعر قبل الخصم: {formatCurrency(row.unitPrice * row.quantity)}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add another item button */}
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="w-full h-10 rounded-[10px] border border-dashed border-[#E8D5DD] bg-[#FFF9FA]/60 hover:bg-[#FFF9FA] hover:border-[#CF3A69] text-[13px] font-bold text-[#CF3A69] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة خدمة أو عنصر</span>
              </button>

              {/* Suggested Add-ons based on chosen services */}
              {suggestedAddonsForOrder.length > 0 && (
                <div className="pt-2 border-t border-[#F3E8EC]">
                  <div className="text-[12px] font-medium text-[#5A3F4B] mb-2">
                    إضافات مقترحة للخدمات المختارة (تُضاف كعنصر مستقل في الطلب):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestedAddonsForOrder.map((addon) => {
                      const alreadyAdded = orderItems.some(
                        (r) => r.catalogKey === `ADD:${addon.serviceId}:${addon.addonId}`
                      );
                      return (
                        <button
                          key={`${addon.serviceId}-${addon.addonId}`}
                          type="button"
                          onClick={() => handleAddSuggestedAddon(addon.serviceId, addon.addonId)}
                          className={cn(
                            'px-3 py-1.5 rounded-[8px] border text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer',
                            alreadyAdded
                              ? 'border-[#CF3A69] bg-[#F4D4DE]/40 text-[#B02652]'
                              : 'border-[#F3E8EC] bg-white text-[#2B151F] hover:border-[#CF3A69]'
                          )}
                        >
                          <Plus className="w-3.5 h-3.5 text-[#CF3A69]" />
                          <span>{addon.nameAr}</span>
                          <span className="text-[#CF3A69] font-bold tabular-nums">
                            +{addon.price} ر.س
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* 4. Appointment Slot Picker Section (7-day week navigation + availability override) */}
            <section className="p-5 rounded-[12px] border border-[#F3E8EC] bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-[15px] font-bold text-[#2B151F]">الموعد</h3>
                <div className="flex flex-wrap items-center gap-4">
                  <Switch
                    size="sm"
                    checked={overrideAvailability}
                    onChange={handleToggleOverrideAvailability}
                    label="تجاوز شروط التوفر والإتاحة"
                  />
                  <Switch
                    size="sm"
                    checked={specifyTime}
                    onChange={setSpecifyTime}
                    label="تحديد الوقت"
                  />
                </div>
              </div>

              {specifyTime && (
                <>
                  {/* Week navigation & Date jump */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="الأسبوع السابق"
                        onClick={() => setWeekStartDate((d) => addDaysIso(d, -7))}
                        className="w-8 h-8 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:border-[#CF3A69] cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span className="text-[13px] font-bold text-[#2B151F] tabular-nums px-1">
                        {formatWeekRangeLabel(weekStartDate, weekEndDate)}
                      </span>
                      <button
                        type="button"
                        aria-label="الأسبوع التالي"
                        onClick={() => setWeekStartDate((d) => addDaysIso(d, 7))}
                        className="w-8 h-8 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:border-[#CF3A69] cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-2 px-3 h-8 rounded-[8px] border border-[#F3E8EC] bg-[#FEFCFD] text-[12px] font-medium text-[#5A3F4B] cursor-pointer hover:border-[#CF3A69]">
                      <Calendar className="w-3.5 h-3.5 text-[#CF3A69]" />
                      <span>اختيار تاريخ:</span>
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          setSelectedDate(e.target.value);
                          setWeekStartDate(e.target.value);
                        }}
                        className="bg-transparent font-bold text-[#2B151F] tabular-nums focus:outline-none cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="relative">
                    {slotsLoading && (
                      <div className="absolute inset-0 z-10 bg-white/75 backdrop-blur-[1px] flex items-center justify-center rounded-[10px]">
                        <Spinner size="md" />
                      </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                      {weekDates.map((d) => {
                        const header = formatDayColumnHeader(d);
                        const isSelectedDay = d === selectedDate;
                        const isExpanded = Boolean(expandedDaySlots[d]);
                        const visibleSlots = isExpanded ? TIME_SLOTS : TIME_SLOTS.slice(0, 6);
                        const hiddenCount = Math.max(0, TIME_SLOTS.length - 6);

                        return (
                          <div
                            key={d}
                            className={cn(
                              'p-2 rounded-[10px] border space-y-1.5',
                              isSelectedDay ? 'border-[#CF3A69] bg-[#FFF9FA]' : 'border-[#F3E8EC] bg-white'
                            )}
                          >
                            <div className="text-center pb-1.5 border-b border-[#F3E8EC]">
                              <div className="text-[11px] text-[#8E717D]">{header.weekday}</div>
                              <div className="text-[14px] font-bold text-[#2B151F] tabular-nums">
                                {header.dayNum}
                              </div>
                              {header.isToday && (
                                <div className="text-[10px] font-bold text-[#CF3A69]">اليوم</div>
                              )}
                            </div>

                            <div className="space-y-1">
                              {visibleSlots.map((slot, sIdx) => {
                                const busySlot = (sIdx === 1 || sIdx === 4) && d === '2026-11-16';
                                const disabled = busySlot && !overrideAvailability;
                                const isOverrideBusy = busySlot && overrideAvailability;
                                const active = selectedDate === d && selectedTime === slot;

                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => {
                                      setSelectedDate(d);
                                      setSelectedTime(slot);
                                    }}
                                    className={cn(
                                      'w-full py-1.5 px-1 rounded-[6px] text-[11px] font-medium tabular-nums transition-colors cursor-pointer',
                                      active
                                        ? 'bg-[#CF3A69] text-white font-bold'
                                        : disabled
                                          ? 'bg-[#F3E8EC]/50 text-[#B5A0A8] line-through cursor-not-allowed'
                                          : isOverrideBusy
                                            ? 'bg-[#F4D4DE]/55 text-[#B02652] border border-[#F4D4DE] hover:bg-[#F4D4DE]'
                                            : 'bg-[#FFF9FA] text-[#2B151F] hover:bg-[#F4D4DE]/60'
                                    )}
                                  >
                                    {formatTime12h(slot)}
                                  </button>
                                );
                              })}
                            </div>

                            {hiddenCount > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDaySlots((prev) => ({
                                    ...prev,
                                    [d]: !prev[d],
                                  }))
                                }
                                className="w-full pt-1 text-[10px] font-bold text-[#8E717D] hover:text-[#CF3A69] cursor-pointer tabular-nums"
                              >
                                {isExpanded ? 'عرض أقل' : `${hiddenCount} أوقات أخرى`}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* 5. Delivery Location, Driver, & Delivery Fee Section */}
            <section className="p-5 rounded-[12px] border border-[#F3E8EC] bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4.5 h-4.5 text-[#CF3A69]" />
                  <h3 className="text-[15px] font-bold text-[#2B151F]">موقع الخدمة والتوصيل</h3>
                </div>
                <span className="text-[12px] text-[#8E717D]">
                  للزيارات المنزلية: حدّدي عنوان العميلة وسائق التوصيل ورسوم التوصيل
                </span>
              </div>

              {/* Client Saved Addresses + New Address Toggle */}
              {activeClient && activeClient.addresses.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[13px] font-medium text-[#2B151F]">عنوان التوصيل</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeClient.addresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setSelectedAddressId(addr.id);
                            const city = cities.find((c) => c.id === addr.cityId);
                            if (city) setDeliveryFee(city.deliveryFee);
                          }}
                          className={cn(
                            'p-3 rounded-[10px] border text-start transition-all cursor-pointer',
                            active
                              ? 'border-[#CF3A69] bg-[#FFF9FA] ring-1 ring-[#CF3A69]/25'
                              : 'border-[#F3E8EC] bg-white hover:border-[#E8D5DD]'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-bold text-[#2B151F]">
                              {addr.label}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#CF3A69]" />}
                          </div>
                          <div className="text-[12px] text-[#5A3F4B] mt-0.5 truncate">
                            {addr.cityName}، {addr.district}، {addr.street}
                          </div>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setSelectedAddressId('NEW')}
                      className={cn(
                        'p-3 rounded-[10px] border border-dashed text-start transition-all cursor-pointer flex items-center gap-2',
                        selectedAddressId === 'NEW'
                          ? 'border-[#CF3A69] bg-[#FFF9FA] text-[#CF3A69]'
                          : 'border-[#E8D5DD] text-[#5A3F4B] hover:border-[#CF3A69]'
                      )}
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <div>
                        <div className="text-[13px] font-bold">عنوان توصيل جديد</div>
                        <div className="text-[11px] text-[#8E717D]">إدخال حي وشارع مختلف لهذا الطلب</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* New / Custom Address Form */}
              {selectedAddressId === 'NEW' && (
                <div className="p-4 rounded-[10px] bg-[#FEFCFD] border border-[#F3E8EC] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Select
                      label="المدينة"
                      value={newAddrCityId}
                      onChange={(cid) => {
                        setNewAddrCityId(cid);
                        const c = cities.find((city) => city.id === cid);
                        if (c) setDeliveryFee(c.deliveryFee);
                      }}
                      options={cities.map((c) => ({
                        value: c.id,
                        label: `${c.nameAr} (${c.deliveryFee === 0 ? 'توصيل مجاني' : `${c.deliveryFee} ر.س`})`,
                      }))}
                    />
                    <Input
                      label="الحي"
                      value={newAddrDistrict}
                      onChange={(e) => setNewAddrDistrict(e.target.value)}
                      placeholder="مثال: حي النرجس"
                    />
                    <Input
                      label="تسمية العنوان"
                      optional
                      value={newAddrLabel}
                      onChange={(e) => setNewAddrLabel(e.target.value)}
                      placeholder="المنزل / الاستراحة"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="الشارع ورقم الفيلا / الشقة"
                      value={newAddrStreet}
                      onChange={(e) => setNewAddrStreet(e.target.value)}
                      placeholder="مثال: شارع أنس بن مالك، فيلا 14"
                    />
                    <Input
                      label="تعليمات الوصول"
                      optional
                      value={newAddrNotes}
                      onChange={(e) => setNewAddrNotes(e.target.value)}
                      placeholder="البوابة الجانبية، الدور الثاني..."
                    />
                  </div>
                  {activeClient && (
                    <Switch
                      size="sm"
                      checked={saveNewAddressToClient}
                      onChange={setSaveNewAddressToClient}
                      label="حفظ هذا العنوان في ملف العميلة للطلبات القادمة"
                    />
                  )}
                </div>
              )}

              {/* Delivery Driver + Delivery Fee */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F3E8EC]">
                <Select
                  label="سائق التوصيل"
                  searchable
                  value={deliveryDriverId}
                  onChange={setDeliveryDriverId}
                  options={[
                    { value: 'NONE', label: 'بدون سائق (توصيل ذاتي للأخصائية)' },
                    ...drivers
                      .filter((d) => d.active)
                      .map((d) => ({
                        value: d.id,
                        label: `${d.name} — ${d.branchName} (${d.vehicle})`,
                      })),
                  ]}
                />

                <div>
                  <label className="flex items-center justify-between mb-1.5 text-[13px] font-medium text-[#2B151F]">
                    <span>رسوم التوصيل (ر.س)</span>
                    <button
                      type="button"
                      onClick={() => setDeliveryFee(0)}
                      className="text-[11px] font-bold text-[#CF3A69] hover:underline cursor-pointer"
                    >
                      توصيل مجاني (0 ر.س)
                    </button>
                  </label>
                  <div className="relative flex items-center">
                    <Car className="pointer-events-none absolute start-3 w-4 h-4 text-[#8E717D]" />
                    <input
                      type="number"
                      min={0}
                      step="5"
                      value={deliveryFee}
                      onChange={(e) => {
                        const val = Number.parseFloat(e.target.value);
                        setDeliveryFee(Number.isFinite(val) && val >= 0 ? val : 0);
                      }}
                      className="w-full h-10 ps-10 pe-12 bg-white border border-[#F3E8EC] hover:border-[#E8D5DD] focus:border-[#CF3A69] focus:ring-2 focus:ring-[#CF3A69]/20 rounded-[8px] text-[14px] font-bold text-[#2B151F] tabular-nums focus:outline-none"
                    />
                    <span className="pointer-events-none absolute end-3 text-[12px] text-[#8E717D]">
                      ر.س
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 6. Additional Details */}
            <section className="p-5 rounded-[12px] border border-[#F3E8EC] bg-white space-y-4">
              <h3 className="text-[15px] font-bold text-[#2B151F]">تفاصيل إضافية</h3>
              <Textarea
                label="المعلومات الإضافية"
                optional
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="أدخلي الحي أو أي معلومات إضافية لتجهيز فريق الزيارة..."
                rows={2}
              />
              <Textarea
                label="ملاحظات"
                optional
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات خاصة بالطلب أو تفضيلات الزيوت والعطور..."
                rows={2}
              />
            </section>
          </div>

          {/* Order Summary Sidebar (Left in RTL) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-0 space-y-4">
            <div className="p-5 rounded-[14px] border border-[#F3E8EC] bg-[#FFF9FA] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-[#2B151F]">ملخص الطلب</h3>
                <span className="text-[12px] text-[#8E717D] tabular-nums">
                  {validItems.length} {validItems.length === 1 ? 'عنصر' : 'عناصر'}
                </span>
              </div>

              {/* Line Items Summary */}
              {validItems.length > 0 ? (
                <div className="space-y-2.5 text-[13px] pb-3 border-b border-[#F3E8EC]">
                  {validItems.map((item) => {
                    const lineDisc = computeLineDiscount(item);
                    const lineTot = computeLineTotal(item);
                    return (
                      <div key={item.rowId} className="space-y-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium text-[#2B151F]">
                            {item.name} × {item.quantity}
                          </span>
                          <span className="font-bold tabular-nums shrink-0">
                            {formatCurrency(lineTot)}
                          </span>
                        </div>
                        {lineDisc > 0 && (
                          <div className="flex items-center justify-between text-[11px] text-[#10B981]">
                            <span>خصم العنصر</span>
                            <span className="tabular-nums">-{formatCurrency(lineDisc)}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-3 text-center text-[13px] text-[#8E717D] border-b border-[#F3E8EC]">
                  لم تُضف عناصر بعد.
                </div>
              )}

              {/* Discounts, Coupons, Vouchers & Manual Discount */}
              <div className="space-y-2.5">
                <div className="text-[12px] font-bold text-[#5A3F4B]">الخصومات والقسائم</div>

                {/* Coupon */}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8E717D]" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="أدخلي رمز الكوبون (RELAX20)"
                      className="w-full h-9 ps-8 pe-2.5 rounded-[8px] border border-[#F3E8EC] bg-white text-[12px] text-[#2B151F] placeholder:text-[#B5A0A8] focus:outline-none focus:border-[#CF3A69]"
                    />
                  </div>
                  <Button variant="secondary" size="sm" onClick={handleApplyCoupon}>
                    تطبيق
                  </Button>
                </div>

                {/* Service Voucher */}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Ticket className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8E717D]" />
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value)}
                      placeholder="رمز قسيمة الخدمات (SPA100)"
                      className="w-full h-9 ps-8 pe-2.5 rounded-[8px] border border-[#F3E8EC] bg-white text-[12px] text-[#2B151F] placeholder:text-[#B5A0A8] focus:outline-none focus:border-[#CF3A69]"
                    />
                  </div>
                  <Button variant="secondary" size="sm" onClick={handleApplyVoucher}>
                    تطبيق
                  </Button>
                </div>

                {/* Manual Discount */}
                {!manualDiscountOpen ? (
                  <button
                    type="button"
                    onClick={() => setManualDiscountOpen(true)}
                    className="text-[12px] font-bold text-[#CF3A69] hover:underline flex items-center gap-1 cursor-pointer pt-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة خصم يدوي على الطلب</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-[10px] bg-white border border-[#F4D4DE] space-y-2">
                    <div className="flex items-center justify-between text-[12px] font-bold text-[#2B151F]">
                      <span>خصم يدوي مباشر</span>
                      <button
                        type="button"
                        onClick={() => {
                          setManualDiscountValue(0);
                          setManualDiscountOpen(false);
                        }}
                        className="text-[#8E717D] hover:text-[#EF4444] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="inline-flex rounded-[7px] border border-[#F3E8EC] overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => setManualDiscountMode('FIXED')}
                          className={cn(
                            'px-2.5 py-1.5 text-[11px] font-bold cursor-pointer',
                            manualDiscountMode === 'FIXED'
                              ? 'bg-[#2B151F] text-white'
                              : 'bg-white text-[#5A3F4B]'
                          )}
                        >
                          ر.س
                        </button>
                        <button
                          type="button"
                          onClick={() => setManualDiscountMode('PERCENT')}
                          className={cn(
                            'px-2.5 py-1.5 text-[11px] font-bold cursor-pointer',
                            manualDiscountMode === 'PERCENT'
                              ? 'bg-[#2B151F] text-white'
                              : 'bg-white text-[#5A3F4B]'
                          )}
                        >
                          %
                        </button>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={manualDiscountMode === 'PERCENT' ? 100 : itemsNetAfterItemDiscounts}
                        value={manualDiscountValue}
                        onChange={(e) => {
                          const v = Number.parseFloat(e.target.value);
                          setManualDiscountValue(Number.isFinite(v) && v >= 0 ? v : 0);
                        }}
                        placeholder="0"
                        className="w-full h-8 px-2.5 rounded-[7px] border border-[#F3E8EC] text-[13px] font-bold tabular-nums focus:outline-none focus:border-[#CF3A69]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-2 pt-3 border-t border-[#F3E8EC] text-[13px]">
                <div className="flex items-center justify-between text-[#5A3F4B]">
                  <span>المجموع الفرعي</span>
                  <span className="tabular-nums">{formatCurrency(subtotalExVat)}</span>
                </div>
                {totalCombinedDiscount > 0 && (
                  <div className="flex items-center justify-between text-[#10B981] font-medium">
                    <span>إجمالي الخصومات</span>
                    <span className="tabular-nums">-{formatCurrency(totalCombinedDiscount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[#5A3F4B]">
                  <span>رسوم التوصيل</span>
                  <span className="tabular-nums">
                    {safeDeliveryFee > 0 ? formatCurrency(safeDeliveryFee) : 'مجاني'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5A3F4B]">
                  <span>ضريبة القيمة المضافة (15%)</span>
                  <span className="tabular-nums">{formatCurrency(vatAmount)}</span>
                </div>
                <div className="p-3 mt-1 rounded-[10px] bg-white border border-[#F3E8EC] flex items-center justify-between">
                  <div>
                    <div className="text-[14px] font-bold text-[#2B151F]">الإجمالي</div>
                    <div className="text-[11px] text-[#8E717D]">شامل الضريبة</div>
                  </div>
                  <span className="text-[20px] font-bold text-[#CF3A69] tabular-nums">
                    {formatCurrency(grandTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Record Payment Now Card */}
            <div className="p-4 rounded-[14px] border border-[#F3E8EC] bg-white space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CreditCard className="w-4.5 h-4.5 text-[#CF3A69] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[13px] font-bold text-[#2B151F]">تسجيل دفعة الآن</div>
                    <div className="text-[11px] text-[#8E717D]">
                      أو سجّليها لاحقاً من نافذة تفاصيل الطلب
                    </div>
                  </div>
                </div>
                <Switch checked={recordPaymentNow} onChange={setRecordPaymentNow} size="sm" />
              </div>

              {recordPaymentNow && (
                <div className="pt-2 border-t border-[#F3E8EC]">
                  <RadioGroup
                    label="طريقة الدفع"
                    layout="segmented"
                    value={paymentMethod}
                    onChange={(val) => {
                      if (
                        val === 'MADA' ||
                        val === 'APPLE_PAY' ||
                        val === 'CASH' ||
                        val === 'BANK_TRANSFER'
                      ) {
                        setPaymentMethod(val);
                      }
                    }}
                    options={[
                      { value: 'MADA', label: 'مدى' },
                      { value: 'APPLE_PAY', label: 'Apple Pay' },
                      { value: 'CASH', label: 'نقدي' },
                      { value: 'BANK_TRANSFER', label: 'تحويل' },
                    ]}
                  />
                </div>
              )}
            </div>
          </aside>
        </div>
      </Modal>

      {/* Nested Add Client Modal */}
      <Modal
        open={addClientOpen}
        onClose={() => setAddClientOpen(false)}
        title="إضافة عميلة جديدة"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddClientOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              loading={createClientMutation.isPending}
              iconStart={<Plus className="w-4 h-4" />}
              onClick={handleCreateClient}
            >
              إنشاء
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="الاسم الأول"
              requiredMark
              value={newFirstName}
              onChange={(e) => setNewFirstName(e.target.value)}
              placeholder="أدخلي الاسم الأول"
            />
            <Input
              label="الاسم الأخير"
              requiredMark
              value={newLastName}
              onChange={(e) => setNewLastName(e.target.value)}
              placeholder="أدخلي الاسم الأخير"
            />
            <Select
              label="النوع"
              value={newType}
              onChange={(v) => setNewType(v === 'VIP_GROUP' ? 'VIP_GROUP' : 'INDIVIDUAL')}
              options={[
                { value: 'INDIVIDUAL', label: 'فرد' },
                { value: 'VIP_GROUP', label: 'عضوة VIP' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="البريد الإلكتروني"
              optional
              variant="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="name@example.com"
            />
            <Input
              label="العنوان"
              optional
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="الحي والشارع"
            />
            <Select
              label="الوسوم"
              multiple
              value={newTags}
              onChange={setNewTags}
              options={CLIENT_TAGS.map((t) => ({ value: t, label: t }))}
            />
          </div>

          <Input
            label="رقم الجوال"
            requiredMark
            variant="phone"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="5XXXXXXXX"
          />

          <Textarea
            label="ملاحظة"
            optional
            value={newClientNotes}
            onChange={(e) => setNewClientNotes(e.target.value)}
            placeholder="أي تفضيلات أو ملاحظات خاصة بالعميلة..."
          />

          <Switch
            checked={newIsSaudi}
            onChange={setNewIsSaudi}
            label="مواطنة سعودية"
          />
        </div>
      </Modal>
    </>
  );
}
