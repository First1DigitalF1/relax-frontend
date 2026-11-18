import { create } from 'zustand';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  route?: string;
}

interface NotificationState {
  notifications: AppNotification[];
  addNotification: (item: Omit<AppNotification, 'id' | 'unread' | 'time'>) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [
    {
      id: 'n-1',
      title: 'حجز جديد #2806',
      body: 'حجزت الجوهرة آل سعود جلسة الحمام المغربي الملكي مع مريم صالح.',
      time: 'منذ 5 دقائق',
      unread: true,
      route: '/admin/bookings',
    },
    {
      id: 'n-2',
      title: 'دفعة مؤكدة عبر Apple Pay',
      body: 'تم استلام مبلغ 284.00 ر.س للطلب #2805.',
      time: 'منذ 22 دقيقة',
      unread: true,
      route: '/admin/orders',
    },
    {
      id: 'n-3',
      title: 'رسالة جديدة في صندوق الوارد',
      body: 'أرسلت نورة القحطاني استفساراً عن موعد جلسة اليوم.',
      time: 'منذ ساعة',
      unread: false,
      route: '/admin/inbox',
    },
  ],

  addNotification(item) {
    set((s) => ({
      notifications: [
        {
          ...item,
          id: `n-${Date.now()}`,
          unread: true,
          time: 'الآن',
        },
        ...s.notifications,
      ],
    }));
  },

  markAllRead() {
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, unread: false })),
    }));
  },

  markRead(id) {
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    }));
  },
}));
