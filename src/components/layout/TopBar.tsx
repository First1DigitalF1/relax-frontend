import {
  Bell,
  CalendarOff,
  ExternalLink,
  LogOut,
  Menu,
  Plus,
  Search,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '@/src/components/ui/Avatar';
import { Button } from '@/src/components/ui/Button';
import { Dropdown } from '@/src/components/ui/Dropdown';
import { Popover } from '@/src/components/ui/Popover';
import { useAuth } from '@/src/hooks/useAuth';
import { USE_REAL_API } from '@/src/lib/http';
import { cn } from '@/src/lib/utils';
import { isAdminPageAvailable } from '@/src/router/adminBetaPages';
import { useNotificationStore } from '@/src/stores/notificationStore';
import { useUiStore } from '@/src/stores/uiStore';

/**
 * Batch A follow-up: top-bar features backed only by mock data are hidden in Real API mode (demo search, demo
 * notifications, mock blocked-time creation, links to pages that are not available in Beta). Mock mode: all shown.
 */
export function topBarFeatures(realApi: boolean = USE_REAL_API) {
  return {
    search: !realApi,
    notifications: !realApi,
    blockedTime: !realApi,
    profile: isAdminPageAvailable('/admin/profile', realApi),
    settings: true, // real mode: a simulated page (demo data, banner, no real writes)
  };
}

export function TopBar() {
  const features = topBarFeatures();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setNewOrderModalOpen = useUiStore((s) => s.setNewOrderModalOpen);
  const setBlockedTimeModalOpen = useUiStore((s) => s.setBlockedTimeModalOpen);
  const soundMuted = useUiStore((s) => s.soundMuted);
  const toggleSoundMuted = useUiStore((s) => s.toggleSoundMuted);

  const notifications = useNotificationStore((s) => s.notifications);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const markRead = useNotificationStore((s) => s.markRead);
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <header className="h-16 px-4 lg:px-6 bg-white border-b border-[#F3E8EC] flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
      {/* Start: Mobile Menu + Global Search */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          type="button"
          aria-label="فتح القائمة"
          onClick={() => setMobileNavOpen(true)}
          className="lg:hidden w-9 h-9 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#2B151F] hover:bg-[#FFF9FA] cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {features.search && (
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex-1 max-w-md h-10 px-3.5 rounded-[10px] border border-[#F3E8EC] bg-[#FFF9FA]/70 hover:border-[#E8D5DD] hover:bg-white flex items-center justify-between gap-2 text-[13px] text-[#8E717D] transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-4 h-4 text-[#8E717D] shrink-0" strokeWidth={1.5} />
            <span className="truncate">ابحثي عن عميلة، حجز، رقم طلب...</span>
          </span>
          <kbd dir="ltr" className="hidden sm:inline-flex px-2 py-0.5 text-[11px] font-medium text-[#5A3F4B] bg-white border border-[#F3E8EC] rounded-[6px]">
            Ctrl + K
          </kbd>
        </button>
        )}
      </div>

      {/* End: Actions & Account */}
      <div className="flex items-center gap-2.5 shrink-0">
        <Dropdown
          align="end"
          trigger={
            <Button variant="primary" size="sm" iconStart={<Plus className="w-4 h-4" />}>
              إنشاء
            </Button>
          }
          items={[
            {
              id: 'create-order',
              label: 'طلب جديد',
              icon: <ShoppingBag className="w-4 h-4 text-[#CF3A69]" />,
              onClick: () => setNewOrderModalOpen(true),
            },
            ...(features.blockedTime ? [{
              id: 'create-block',
              label: 'فترة غير متاحة',
              icon: <CalendarOff className="w-4 h-4 text-[#5A3F4B]" />,
              onClick: () => setBlockedTimeModalOpen(true),
            }] : []),
          ]}
        />

        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:inline-flex h-9 px-3 rounded-[8px] border border-[#F3E8EC] text-[13px] font-medium text-[#5A3F4B] hover:border-[#E8D5DD] hover:text-[#2B151F] items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span>المتجر</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        <button
          type="button"
          aria-label={soundMuted ? 'تفعيل صوت التنبيهات' : 'كتم صوت التنبيهات'}
          onClick={toggleSoundMuted}
          className="w-9 h-9 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
        >
          {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {/* Notifications Bell */}
        {features.notifications && (
        <Popover
          align="end"
          trigger={
            <button
              type="button"
              aria-label="الإشعارات"
              className="relative w-9 h-9 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
            >
              <Bell className="w-4 h-4" strokeWidth={1.65} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -start-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#CF3A69] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          }
        >
          {(close) => (
            <div className="w-80">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#F3E8EC]">
                <span className="text-[14px] font-bold text-[#2B151F]">الإشعارات</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-[12px] text-[#CF3A69] font-medium hover:underline cursor-pointer"
                  >
                    تحديد الكل كمقروء
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#F3E8EC] mt-1">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markRead(n.id);
                      if (n.route) navigate(n.route);
                      close();
                    }}
                    className={cn(
                      'w-full py-3 px-2 text-start rounded-[8px] transition-colors cursor-pointer hover:bg-[#FFF9FA]',
                      n.unread && 'bg-[#FFF9FA]/80'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[#2B151F]">{n.title}</span>
                      <span className="text-[11px] text-[#8E717D]">{n.time}</span>
                    </div>
                    <p className="text-[12px] text-[#5A3F4B] mt-0.5 line-clamp-2">{n.body}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Popover>
        )}

        {/* User Menu */}
        <Dropdown
          align="end"
          trigger={
            <button
              type="button"
              className="flex items-center gap-2 p-1 pe-2 rounded-[10px] border border-[#F3E8EC] hover:border-[#E8D5DD] bg-white transition-colors cursor-pointer"
            >
              <Avatar name={user?.name ?? 'ليان السديري'} size="sm" />
              <span className="hidden md:block text-[13px] font-bold text-[#2B151F] max-w-[120px] truncate">
                {user?.name ?? 'ليان السديري'}
              </span>
            </button>
          }
          items={[
            ...(features.profile ? [{
              id: 'my-profile',
              label: 'ملفي الشخصي',
              icon: <User className="w-4 h-4" />,
              onClick: () => navigate('/admin/profile'),
            }] : []),
            ...(features.settings ? [{
              id: 'settings',
              label: 'إعدادات المتجر',
              icon: <ShoppingBag className="w-4 h-4" />,
              onClick: () => navigate('/admin/settings'),
            }] : []),
            {
              id: 'logout',
              label: 'تسجيل الخروج',
              icon: <LogOut className="w-4 h-4" />,
              danger: true,
              onClick: () => {
                logout();
                navigate('/');
              },
            },
          ]}
        />
      </div>
    </header>
  );
}
