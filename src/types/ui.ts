import type { ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonVisualState = 'default' | 'hover' | 'active' | 'focus' | 'disabled' | 'loading';

export type BadgeVariant = 'neutral' | 'rose' | 'success' | 'warning' | 'danger' | 'info';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

export interface TableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'start' | 'center' | 'end';
  width?: string;
  hiddenByDefault?: boolean;
  render: (row: T) => ReactNode;
}

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: ReactNode;
}

export interface BreadcrumbItem {
  label: string;
  to?: string;
}
