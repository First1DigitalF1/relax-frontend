import { Toaster } from 'sonner';

export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      dir="rtl"
      closeButton
      toastOptions={{
        style: {
          fontFamily: '"Tajawal", system-ui, sans-serif',
          borderRadius: '12px',
          border: '1px solid #F3E8EC',
          boxShadow: '0 12px 32px rgba(43, 21, 31, 0.12)',
          color: '#2B151F',
        },
      }}
    />
  );
}
