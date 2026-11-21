import { ArrowLeft, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PACKAGE_BOOKING_CONTACT_LABEL,
  PACKAGE_BOOKING_CONTACT_PATH,
  PACKAGE_BOOKING_UNAVAILABLE_LABEL,
} from '@/src/components/feature/packages/packages';
import {
  CART_PRICE_CHANGED_LABEL,
  CART_REMOVE_HINT,
  CART_STATUS_LABELS,
} from '@/src/components/feature/cart/cartLines';
import { CATALOG_RETRY_LABEL } from '@/src/components/feature/catalog/CatalogStates';
import { Button } from '@/src/components/ui/Button';
import { Drawer } from '@/src/components/ui/Drawer';
import { useReconciledCart } from '@/src/hooks/useCart';
import { usePublicServices } from '@/src/hooks/useServices';
import { formatDuration } from '@/src/lib/formatters';
import { formatPrice, PRICE_UNAVAILABLE } from '@/src/lib/pricing';
import { cn } from '@/src/lib/utils';
import { useCartStore } from '@/src/stores/cartStore';

export function CartDrawer() {
  const navigate = useNavigate();
  const { items, drawerOpen, setDrawerOpen, removeItem, updateQuantity, addService } = useCartStore();
  const { data: services = [] } = usePublicServices();
  // S7-2: every saved line checked against the current public catalog; nothing in the store is changed here.
  const cart = useReconciledCart();
  const checked = cart.servicesState === 'ready';

  const trendingServices = services.filter((s) => s.popular).slice(0, 3);
  // C1: the subtitle counts payable sessions only (current durations).
  const subtitle =
    items.length === 0
      ? 'اختاري لحظات دلالك'
      : !checked
        ? 'جارٍ التحقق من السلة…'
        : cart.payableCount > 0
          ? `${cart.payableCount} جلسات متاحة · ${formatDuration(cart.payableDurationMinutes)}`
          : 'لا توجد جلسات متاحة للحجز حالياً';

  return (
    <Drawer
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      title="سلة الحجز"
      subtitle={subtitle}
      side="end"
      size="md"
      footer={
        items.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[15px] font-bold text-[#2B151F]">
              <span>الإجمالي المستحق</span>
              {/* Current catalog prices of payable lines only; never shown before the services list is known. */}
              <span className="text-[#CF3A69] tabular-nums" data-testid="cart-payable-total">
                {checked ? formatPrice(cart.payableTotal) : PRICE_UNAVAILABLE}
              </span>
            </div>
            {cart.servicesState === 'loading' && (
              <p className="text-[12px] text-[#8E717D]">جارٍ التحقق من الأسعار الحالية…</p>
            )}
            {cart.servicesState === 'error' && (
              <div role="alert" className="flex items-center justify-between gap-3 text-[12px] text-[#B91C1C]">
                <span>تعذّر التحقق من الأسعار الحالية، لذلك لا يظهر الإجمالي.</span>
                <Button variant="secondary" size="sm" onClick={cart.retryServices}>
                  {CATALOG_RETRY_LABEL}
                </Button>
              </div>
            )}
            {checked && cart.hasExcluded && (
              <p className="text-[12px] text-[#8E717D]">لا يشمل الإجمالي الخدمات غير المتاحة والباقات.</p>
            )}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              iconEnd={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                setDrawerOpen(false);
                navigate('/booking');
              }}
            >
              إتمام الحجز واختيار الموعد
            </Button>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="py-6 flex flex-col items-center text-center">
          {/* Signature Empty Cart Magic Illustration */}
          <div className="w-24 h-24 rounded-full bg-[#FFF9FA] border border-[#F4D4DE] flex items-center justify-center mb-4">
            <svg viewBox="0 0 80 80" className="w-14 h-14 text-[#CF3A69]" fill="none">
              <rect x="14" y="14" width="52" height="52" rx="14" stroke="#F4D4DE" strokeWidth="2" transform="rotate(8 40 40)" />
              <path
                d="M40 22C43 29 49 33 56 40C49 47 43 51 40 58C37 51 31 47 24 40C31 33 37 29 40 22Z"
                fill="#F4D4DE"
                fillOpacity="0.55"
                stroke="currentColor"
                strokeWidth="1.75"
              />
              <circle cx="40" cy="40" r="4" fill="currentColor" />
            </svg>
          </div>
          <h3 className="text-[20px] font-bold text-[#2B151F]">سلتك فارغة</h3>
          <p className="text-[13px] text-[#8E717D] mt-1 mb-6">اختاري جلستك المفضلة من الخدمات الأكثر طلباً</p>

          <div className="w-full space-y-2.5 text-start">
            {trendingServices.map((srv) => (
              <div
                key={srv.id}
                className="p-3.5 rounded-[12px] border border-[#F3E8EC] bg-white hover:border-[#CF3A69]/40 hover:-translate-y-[1px] transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-[#2B151F] truncate">{srv.nameAr}</div>
                  <div className="text-[12px] text-[#8E717D] tabular-nums">
                    {formatDuration(srv.durationMinutes)} · {formatPrice(srv.price)}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  iconStart={<Sparkles className="w-3.5 h-3.5 text-[#CF3A69]" />}
                  onClick={() => addService(srv)}
                >
                  أضيفي
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {cart.lines.map((line) => {
            const item = line.item;
            // Lines that are known to be unavailable are muted; they stay in the cart until the customer removes them.
            const unavailable = !line.payable && line.status !== 'CHECKING';
            return (
              <div
                key={item.id}
                data-cart-line={item.id}
                data-cart-status={line.status}
                className={cn(
                  'p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-3',
                  unavailable && 'bg-[#FAF7F8] opacity-80'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-[8px] bg-[#F4D4DE]/45 text-[#CF3A69] flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold text-[#2B151F]">{item.name}</div>
                      <div className="text-[12px] text-[#8E717D] tabular-nums">
                        {formatDuration(line.currentDurationMinutes ?? item.durationMinutes)}
                        {(item.addons ?? []).length > 0 ? ` · ${item.addons.length} إضافات` : ''}
                      </div>
                      {line.status === 'PRICE_CHANGED' && (
                        // C3: current price + notice only (no struck-through old price, which would read as a discount).
                        <div className="text-[12px] font-medium text-[#B45309] mt-0.5">{CART_PRICE_CHANGED_LABEL}</div>
                      )}
                      {(line.status === 'SERVICE_UNAVAILABLE' ||
                        line.status === 'ADDON_UNAVAILABLE' ||
                        line.status === 'INVALID') && (
                        <div className="text-[12px] font-medium text-[#B91C1C] mt-0.5">
                          {CART_STATUS_LABELS[line.status]} · {CART_REMOVE_HINT}
                        </div>
                      )}
                      {item.type === 'PACKAGE' && (
                        // S4: kept in the cart, but not bookable yet.
                        <div className="text-[12px] text-[#B45309] mt-0.5">
                          {PACKAGE_BOOKING_UNAVAILABLE_LABEL} ·{' '}
                          <Link
                            to={PACKAGE_BOOKING_CONTACT_PATH}
                            onClick={() => setDrawerOpen(false)}
                            className="font-medium underline underline-offset-2"
                          >
                            {PACKAGE_BOOKING_CONTACT_LABEL}
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`حذف ${item.name}`}
                    onClick={() => removeItem(item.id)}
                    className="text-[#8E717D] hover:text-[#EF4444] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
  
                <div className="flex items-center justify-between pt-2 border-t border-[#F3E8EC]">
                  <div className="inline-flex items-center gap-2 border border-[#F3E8EC] bg-white rounded-[8px] px-1.5 py-1">
                    <button
                      type="button"
                      aria-label="إنقاص الكمية"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-[13px] font-bold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="زيادة الكمية"
                      // C2: only payable lines can grow; unavailable lines can only be decreased or removed.
                      disabled={!line.payable}
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
  
                  {/* Current catalog price × quantity for payable lines; "—" for lines excluded from the total. */}
                  <span className="text-[14px] font-bold text-[#2B151F] tabular-nums">
                    {line.payable ? formatPrice(line.lineTotal) : PRICE_UNAVAILABLE}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Drawer>
  );
}
