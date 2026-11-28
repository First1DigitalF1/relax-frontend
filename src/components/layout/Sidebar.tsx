import {
  Activity,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarCheck2,
  CalendarOff,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Crown,
  Globe,
  Headphones,
  History,
  Home,
  Inbox,
  Laptop,
  LayoutGrid,
  LifeBuoy,
  Lock,
  MapPin,
  Megaphone,
  MessageCircle,
  Bell,
  Package,
  Percent,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Truck,
  UserCog,
  Users,
  Wand2,
  Workflow,
  ScrollText,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { USE_REAL_API } from '@/src/lib/http';
import { cn } from '@/src/lib/utils';
import { isAdminPageSimulated } from '@/src/router/adminBetaPages';
import { SIMULATED_LABEL } from '@/src/components/layout/SimulatedDataPage';
import { useUiStore } from '@/src/stores/uiStore';

interface NavGroup {
  title: string;
  items: {
    to: string;
    label: string;
    icon: typeof Home;
    end?: boolean;
    badge?: string;
    /** Real API mode: the page shows demo data (marked "تجريبي"). */
    simulated?: boolean;
  }[];
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    title: 'عام',
    items: [
      { to: '/admin', label: 'الرئيسية', icon: Home, end: true },
      { to: '/admin/onboarding', label: 'إعداد الحساب', icon: CheckSquare, badge: '83%' },
      { to: '/admin/inbox', label: 'صندوق الوارد', icon: Inbox, badge: '3' },
      { to: '/admin/calendar', label: 'التقويم', icon: Calendar },
    ],
  },
  {
    title: 'المبيعات والعمليات',
    items: [
      { to: '/admin/bookings', label: 'الحجوزات', icon: CalendarCheck2 },
      { to: '/admin/orders', label: 'الطلبات', icon: ShoppingBag },
      { to: '/admin/clients', label: 'العميلات', icon: Users },
      { to: '/admin/holidays', label: 'أيام الإجازة الرسمية', icon: CalendarOff },
    ],
  },
  {
    title: 'الخدمات والفروع',
    items: [
      { to: '/admin/services', label: 'الخدمات والباقات', icon: Sparkles },
      { to: '/admin/staff', label: 'مزودات الخدمة', icon: UserCog },
      { to: '/admin/cities', label: 'المدن والفروع', icon: MapPin },
      { to: '/admin/reviews', label: 'آراء العميلات', icon: Star },
    ],
  },
  {
    title: 'التسويق والموقع',
    items: [
      { to: '/admin/marketing', label: 'التسويق والولاء', icon: Megaphone },
      { to: '/admin/whatsapp', label: 'حملات وربط واتساب', icon: MessageCircle },
      { to: '/admin/sequences', label: 'سلاسل الرسائل التلقائية', icon: Workflow },
      { to: '/admin/cms', label: 'الموقع والصفحات', icon: LayoutGrid },
      { to: '/admin/blog', label: 'المدونة', icon: BookOpen },
    ],
  },
  {
    title: 'التقارير والنظام',
    items: [
      { to: '/admin/reports', label: 'التحليلات والتقارير', icon: BarChart3 },
      { to: '/admin/help', label: 'مركز المساعدة', icon: LifeBuoy },
      { to: '/admin/tickets', label: 'التذاكر والدعم', icon: Headphones },
      { to: '/admin/notifications', label: 'إدارة الإشعارات', icon: Bell },
      { to: '/admin/pixels', label: 'أكواد التتبع Pixels', icon: Activity },
      { to: '/admin/mobile-app', label: 'تطبيق الجوال', icon: Smartphone },
      { to: '/admin/billing', label: 'الفوترة والاشتراك', icon: CreditCard },
      { to: '/admin/changelog', label: 'آخر التحديثات', icon: History },
      { to: '/admin/roles', label: 'الأدوار والصلاحيات', icon: ShieldCheck },
      { to: '/admin/settings', label: 'الإعدادات', icon: Settings },
    ],
  },
  {
    title: 'الإضافات والمنظومة',
    items: [
      { to: '/admin/addons', label: 'سوق الإضافات', icon: Store, badge: '+38' },
      { to: '/admin/pos', label: 'POS الكاشير السحابي', icon: Laptop },
      { to: '/admin/inventory', label: 'إدارة المخزون', icon: Package },
      { to: '/admin/purchases', label: 'المشتريات والموردين', icon: ClipboardList },
      { to: '/admin/expenses', label: 'متتبع المصاريف', icon: Receipt },
      { to: '/admin/courier', label: 'مراسل الطلب', icon: Truck },
      { to: '/admin/warranty', label: 'الضمان', icon: Shield },
      { to: '/admin/smart-locks', label: 'الأقفال الذكية', icon: Lock },
      { to: '/admin/commissions', label: 'العمولات المتقدمة', icon: Percent },
      { to: '/admin/ai-studio', label: 'استوديو الذكاء الاصطناعي', icon: Wand2 },
    ],
  },
];

/** Batch A: in Real API mode only pages backed by the real API are listed (mock mode: every item, unchanged). */
export function visibleAdminNavGroups(realApi: boolean = USE_REAL_API): NavGroup[] {
  const groups = ADMIN_NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.map((item) => {
        const labelled = realApi && REAL_LABELS[item.to] ? { ...item, label: REAL_LABELS[item.to]! } : item;
        // Demo badges ("3", "83%") are not real numbers: a simulated page shows "تجريبي" instead.
        return isAdminPageSimulated(item.to, realApi) ? { ...labelled, simulated: true, badge: undefined } : labelled;
      }),
    }))
    .filter((group) => group.items.length > 0);
  return realApi ? [...groups, ...REAL_ONLY_NAV_GROUPS] : groups;
}

/** F3: real mode offers less than the mock page for these items, so their label says what is actually there. */
const REAL_LABELS: Record<string, string> = { '/admin/marketing': 'الكوبونات والعروض والولاء' };

/** Batch B: pages that exist only in Real API mode (no mock counterpart). */
const REAL_ONLY_NAV_GROUPS: NavGroup[] = [
  { title: 'الرقابة', items: [{ to: '/admin/audit-log', label: 'سجل التدقيق', icon: ScrollText }] },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);

  return (
    <aside
      className={cn(
        'h-full bg-[#2B151F] text-white flex flex-col border-e border-white/10 transition-all duration-200 select-none',
        collapsed ? 'w-[76px]' : 'w-[256px]'
      )}
    >
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <NavLink
          to="/admin"
          onClick={onNavigate}
          className="flex items-center gap-2.5 min-w-0"
        >
          <span className="w-9 h-9 rounded-[10px] bg-[#CF3A69] flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(207,58,105,0.3)]">
            <Crown className="w-5 h-5 text-white" strokeWidth={1.75} />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[16px] font-bold tracking-tight text-white truncate">
                ليتس ريلاكس
              </div>
              <div className="text-[11px] text-[#B5A0A8] truncate">لوحة إدارة السبا</div>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          aria-label={collapsed ? 'توسيع القائمة' : 'طي القائمة'}
          onClick={toggleSidebar}
          className="hidden lg:flex w-7 h-7 rounded-[7px] items-center justify-center text-[#B5A0A8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ChevronRight className={cn('w-4 h-4 transition-transform', collapsed && 'rotate-180')} />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="القائمة الرئيسية" className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-5">
        {visibleAdminNavGroups().map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[11px] font-medium text-[#B5A0A8]/80">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between gap-2.5 px-3 py-2 rounded-[9px] text-[13.5px] font-medium transition-all duration-150',
                        isActive
                          ? 'bg-[#CF3A69] text-white shadow-[0_4px_12px_rgba(207,58,105,0.28)]'
                          : 'text-[#B5A0A8] hover:text-white hover:bg-[#CF3A69]/15'
                      )
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4.5 h-4.5 shrink-0" strokeWidth={1.65} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && item.simulated && (
                      <span title={SIMULATED_LABEL} className="px-1.5 py-0.5 rounded-[5px] bg-[#E5B567]/20 text-[10px] font-bold text-[#F3C77A]">
                        تجريبي
                      </span>
                    )}
                    {!collapsed && item.badge && (
                      <span className="px-1.5 py-0.5 rounded-[5px] bg-white/12 text-[11px] text-white tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Portal Switcher */}
      <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
        <NavLink
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-[13px] font-medium text-[#B5A0A8] hover:text-white hover:bg-white/10 transition-colors"
        >
          <Globe className="w-4 h-4 shrink-0" strokeWidth={1.65} />
          {!collapsed && <span className="truncate">عرض المتجر الإلكتروني</span>}
        </NavLink>
        <NavLink
          to="/staff"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-[13px] font-medium text-[#B5A0A8] hover:text-white hover:bg-white/10 transition-colors"
        >
          <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.65} />
          {!collapsed && <span className="truncate">بوابة الأخصائية</span>}
        </NavLink>
      </div>
    </aside>
  );
}
