import { Outlet } from 'react-router-dom';
import { BlockedTimeModal } from '@/src/components/feature/calendar/BlockedTimeModal';
import { NewOrderModal } from '@/src/components/feature/orders/NewOrderModal';
import { MobileNav } from '@/src/components/layout/MobileNav';
import { Sidebar } from '@/src/components/layout/Sidebar';
import { TopBar, topBarFeatures } from '@/src/components/layout/TopBar';
import { CommandPalette } from '@/src/components/ui/CommandPalette';
import { useCommandPalette } from '@/src/hooks/useCommandPalette';
import { useUiStore } from '@/src/stores/uiStore';

export function AppShell() {
  const { open: cmdOpen, setOpen: setCmdOpen } = useCommandPalette();
  const newOrderModalOpen = useUiStore((s) => s.newOrderModalOpen);
  const setNewOrderModalOpen = useUiStore((s) => s.setNewOrderModalOpen);
  const blockedTimeModalOpen = useUiStore((s) => s.blockedTimeModalOpen);
  const setBlockedTimeModalOpen = useUiStore((s) => s.setBlockedTimeModalOpen);

  return (
    <div className="min-h-screen bg-[#FFF9FA] text-[#2B151F] flex">
      <div className="hidden lg:block sticky top-0 h-screen shrink-0">
        <Sidebar />
      </div>

      <MobileNav />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main id="main-content" className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Real API mode: the palette searches mock data only, so it (and its Ctrl+K shortcut) is not rendered. */}
      {topBarFeatures().search && <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />}
      <NewOrderModal open={newOrderModalOpen} onClose={() => setNewOrderModalOpen(false)} />
      <BlockedTimeModal open={blockedTimeModalOpen} onClose={() => setBlockedTimeModalOpen(false)} />
    </div>
  );
}
