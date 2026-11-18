import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  FileText,
  Home,
  Loader2,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from '@/src/hooks/useDebounce';
import { api } from '@/src/lib/api';
import { cn } from '@/src/lib/utils';
import type { SearchResultGroup } from '@/src/types/api';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

const QUICK_LINKS = [
  { id: 'ql-home', label: 'الرئيسية', subtitle: 'نظرة عامة على اليوم والمبيعات', route: '/admin', icon: Home },
  { id: 'ql-bookings', label: 'الحجوزات', subtitle: 'إدارة المواعيد وتحديث الحالات', route: '/admin/bookings', icon: Calendar },
  { id: 'ql-orders', label: 'الطلبات', subtitle: 'سجل الطلبات والمدفوعات والفواتير', route: '/admin/orders', icon: ShoppingBag },
  { id: 'ql-clients', label: 'العميلات', subtitle: 'دليل العميلات ونقاط الولاء', route: '/admin/clients', icon: Users },
];

const FILTER_TABS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'CLIENT', label: 'العميلات' },
  { id: 'ORDER', label: 'الطلبات' },
  { id: 'BOOKING', label: 'الحجوزات' },
  { id: 'SERVICE', label: 'الخدمات' },
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<SearchResultGroup[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const debouncedQuery = useDebounce(query, 280);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIndex(0);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setGroups([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void api.globalSearch(debouncedQuery).then((res) => {
      if (active) {
        setGroups(res);
        setLoading(false);
        setSelectedIndex(0);
      }
    });
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  const filteredGroups =
    activeTab === 'ALL' ? groups : groups.filter((g) => g.type === activeTab);

  const flatItems = filteredGroups.flatMap((g) => g.items);

  const goTo = (route: string) => {
    navigate(route);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onNav = (e: KeyboardEvent) => {
      const listLen = query.trim() ? flatItems.length : QUICK_LINKS.length;
      if (listLen === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % listLen);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + listLen) % listLen);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (query.trim()) {
          const item = flatItems[selectedIndex];
          if (item) goTo(item.route);
        } else {
          const quick = QUICK_LINKS[selectedIndex];
          if (quick) goTo(quick.route);
        }
      }
    };
    window.addEventListener('keydown', onNav);
    return () => window.removeEventListener('keydown', onNav);
  });

  return (
    <AnimatePresence>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="البحث الشامل" className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#2B151F]/50 backdrop-blur-[4px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ duration: 0.2, ease: [0, 0, 0.2, 1] }}
            className="relative z-10 w-full max-w-[640px] bg-white border border-[#F3E8EC] rounded-[16px] shadow-[0_24px_48px_rgba(43,21,31,0.2)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#F3E8EC]">
              {loading ? (
                <Loader2 className="w-5 h-5 text-[#CF3A69] animate-spin shrink-0" />
              ) : (
                <Search className="w-5 h-5 text-[#8E717D] shrink-0" strokeWidth={1.75} />
              )}
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحثي عن عميلة، رقم طلب #2806، خدمة، أو قسم..."
                className="flex-1 text-[15px] text-[#2B151F] placeholder:text-[#B5A0A8] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  aria-label="مسح البحث"
                  onClick={() => setQuery('')}
                  className="text-[#8E717D] hover:text-[#2B151F] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd className="hidden sm:inline-flex px-2 py-0.5 text-[11px] font-medium text-[#8E717D] bg-[#FFF9FA] border border-[#F3E8EC] rounded-[6px]">
                ESC
              </kbd>
            </div>

            <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[#F3E8EC] bg-[#FEFCFD] overflow-x-auto">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-3 py-1 rounded-[7px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                    activeTab === tab.id
                      ? 'bg-[#CF3A69] text-white'
                      : 'text-[#5A3F4B] hover:bg-[#F3E8EC]/60'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="max-h-[400px] overflow-y-auto scrollbar-thin p-3">
              {!query.trim() ? (
                <div>
                  <div className="px-2 py-1.5 text-[12px] font-bold text-[#8E717D]">انتقال سريع</div>
                  <div className="mt-1 space-y-1">
                    {QUICK_LINKS.map((link, idx) => {
                      const Icon = link.icon;
                      const active = idx === selectedIndex;
                      return (
                        <button
                          key={link.id}
                          type="button"
                          onClick={() => goTo(link.route)}
                          className={cn(
                            'w-full px-3 py-2.5 rounded-[10px] flex items-center justify-between gap-3 text-start transition-colors cursor-pointer',
                            active ? 'bg-[#FFF9FA] text-[#CF3A69]' : 'hover:bg-[#FFF9FA] text-[#2B151F]'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-[8px] bg-[#F4D4DE]/45 text-[#CF3A69] flex items-center justify-center">
                              <Icon className="w-4 h-4" strokeWidth={1.75} />
                            </span>
                            <div>
                              <div className="text-[14px] font-bold">{link.label}</div>
                              <div className="text-[12px] text-[#8E717D]">{link.subtitle}</div>
                            </div>
                          </div>
                          <ArrowLeft className="w-4 h-4 text-[#8E717D]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : loading ? (
                <div className="py-10 text-center text-[13px] text-[#8E717D]">جاري البحث في السجلات...</div>
              ) : filteredGroups.length === 0 ? (
                <div className="py-10 text-center">
                  <Sparkles className="w-8 h-8 text-[#F4D4DE] mx-auto mb-2" />
                  <div className="text-[15px] font-bold text-[#2B151F]">لم نجد نتائج لـ «{query}»</div>
                  <p className="text-[13px] text-[#8E717D] mt-1">جرّبي البحث باسم العميلة، رقم الجوال، أو رقم الطلب</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredGroups.map((group) => (
                    <div key={group.type}>
                      <div className="px-2 py-1 text-[12px] font-bold text-[#8E717D]">{group.label}</div>
                      <div className="space-y-1 mt-1">
                        {group.items.map((item) => {
                          const globalIdx = flatItems.findIndex((f) => f.id === item.id);
                          const active = globalIdx === selectedIndex;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => goTo(item.route)}
                              className={cn(
                                'w-full px-3 py-2.5 rounded-[10px] flex items-center justify-between gap-3 text-start transition-colors cursor-pointer',
                                active ? 'bg-[#FFF9FA] ring-1 ring-[#CF3A69]/25' : 'hover:bg-[#FFF9FA]'
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-8 h-8 rounded-[8px] bg-[#F3E8EC] text-[#5A3F4B] flex items-center justify-center shrink-0">
                                  <FileText className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[14px] font-bold text-[#2B151F] truncate">{item.title}</div>
                                  <div className="text-[12px] text-[#8E717D] truncate tabular-nums">{item.subtitle}</div>
                                </div>
                              </div>
                              <ArrowLeft className="w-4 h-4 text-[#8E717D] shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
