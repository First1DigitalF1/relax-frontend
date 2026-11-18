import { Drawer } from '@/src/components/ui/Drawer';
import { Sidebar } from '@/src/components/layout/Sidebar';
import { useUiStore } from '@/src/stores/uiStore';

export function MobileNav() {
  const open = useUiStore((s) => s.mobileNavOpen);
  const setOpen = useUiStore((s) => s.setMobileNavOpen);

  return (
    <Drawer
      open={open}
      onClose={() => setOpen(false)}
      side="start"
      size="sm"
      title="القائمة"
    >
      <div className="-m-6 h-[calc(100%+48px)]">
        <Sidebar onNavigate={() => setOpen(false)} />
      </div>
    </Drawer>
  );
}
