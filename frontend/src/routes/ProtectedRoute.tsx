import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import type { RoleName } from '@/types';
import { LoadingSpinner } from '@/components/shared/UiPrimitives';

export function ProtectedRoute({ allowedRoles, children }: { allowedRoles?: RoleName[]; children?: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="flex min-h-screen items-center justify-center"><LoadingSpinner label="Checking session..." /></div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (allowedRoles && !allowedRoles.some((r) => user.roles.includes(r))) {
    const fallback = user.roles.includes('ADMIN') ? '/admin' : user.roles.includes('DOCTOR') ? '/doctor' : '/patient';
    return <Navigate to={fallback} replace />;
  }
  return children ? <>{children}</> : <Outlet />;
}
