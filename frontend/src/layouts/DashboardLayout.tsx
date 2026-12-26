import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Bell, Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Avatar } from '@/components/shared/UiPrimitives';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/api/client';
import type { ApiResponse, NotificationDto } from '@/types';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

export function DashboardLayout({ title, navItems }: { title: string; navItems: NavItem[] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: unreadCount } = useQuery({
    queryKey: ['unread-notifications'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<NotificationDto[]>>('/notifications');
      return (res.data.data || []).filter((n) => !n.read).length;
    },
    enabled: Boolean(user),
    retry: false,
    refetchInterval: 30000,
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const notifPath = user?.roles.includes('ADMIN')
    ? '/admin'
    : user?.roles.includes('DOCTOR')
      ? '/doctor/notifications'
      : '/patient/notifications';

  return (
    <div className="flex min-h-screen bg-[#F8FAF9]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#DCE4E0] bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#DCE4E0] px-5">
          <BrandLogo />
          <button type="button" className="lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#52635F]">
            {title}
          </p>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#E8F1EC] text-[#165251]'
                    : 'text-[#52635F] hover:bg-[#F8FAF9] hover:text-[#17211F]'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[#DCE4E0] p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user?.fullName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#17211F]">{user?.fullName}</p>
              <p className="truncate text-[11px] text-[#52635F]">{user?.roles?.join(', ')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCE4E0] py-2 text-xs font-semibold text-[#52635F] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/25 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#DCE4E0] bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label="Open sidebar"
            className="rounded-lg p-2 hover:bg-[#E8F1EC] lg:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm font-semibold text-[#17211F] lg:block">{title}</div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(notifPath)}
              className="relative rounded-xl border border-[#DCE4E0] p-2 text-[#52635F] hover:bg-[#E8F1EC] hover:text-[#165251]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {Boolean(unreadCount && unreadCount > 0) && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1F6E6C] px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
