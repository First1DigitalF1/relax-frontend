import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/hooks/useAuth';
import type { UserRole } from '@/src/types/domain';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  redirectTo: string;
  /** Append ?next=<current path + query> so the login page can return here (e.g. a payment link). Off by default. */
  keepNext?: boolean;
  children: ReactNode;
}

/** The login URL with the page the visitor asked for as ?next= (the login page only accepts same-site paths). */
export function loginRedirect(redirectTo: string, location: { pathname: string; search: string }, keepNext: boolean): string {
  if (!keepNext) return redirectTo;
  return `${redirectTo}?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
}

export function RoleGuard({ allowedRoles, redirectTo, keepNext = false, children }: RoleGuardProps) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to={loginRedirect(redirectTo, location, keepNext)} replace />;
  }

  return <>{children}</>;
}
