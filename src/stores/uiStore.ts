import { create } from 'zustand';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  commandPaletteOpen: boolean;
  newOrderModalOpen: boolean;
  blockedTimeModalOpen: boolean;
  soundMuted: boolean;
  locale: 'ar' | 'en';
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setNewOrderModalOpen: (open: boolean) => void;
  setBlockedTimeModalOpen: (open: boolean) => void;
  toggleSoundMuted: () => void;
  toggleLocale: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  commandPaletteOpen: false,
  newOrderModalOpen: false,
  blockedTimeModalOpen: false,
  soundMuted: false,
  locale: 'ar',

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setNewOrderModalOpen: (open) => set({ newOrderModalOpen: open }),
  setBlockedTimeModalOpen: (open) => set({ blockedTimeModalOpen: open }),
  toggleSoundMuted: () => set((s) => ({ soundMuted: !s.soundMuted })),
  toggleLocale: () => set((s) => ({ locale: s.locale === 'ar' ? 'en' : 'ar' })),
}));
