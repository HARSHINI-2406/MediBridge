import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { ShieldCheck, Users, Check, X, Download, FileText } from 'lucide-react';
import { api } from '@/api/client';
import type { AdminOverviewDto, ApiResponse, DoctorPublicDto } from '@/types';
import { EmptyState, LoadingSpinner, StatusBadge } from '@/components/shared/UiPrimitives';
import { formatDateTime } from '@/utils/cn';

export function AdminOverviewPage() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: async () => (await api.get<ApiResponse<AdminOverviewDto>>('/admin/overview')).data.data,
    retry: false,
  });

  if (isLoading) return <LoadingSpinner />;
  const chartData = Object.entries(overview?.appointmentsByStatus || {}).map(([name, count]) => ({ name, count }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Administrator Overview</h1>
        <p className="mt-1 text-sm text-[#52635F]">Live metrics queried directly from PostgreSQL.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="mb-card p-5"><p className="text-xs font-semibold text-[#52635F]">Total Users</p><p className="mt-2 font-display text-3xl font-bold tabular-nums">{overview?.totalUsers ?? 0}</p></div>
        <div className="mb-card p-5"><p className="text-xs font-semibold text-[#52635F]">Approved Doctors</p><p className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-700">{overview?.approvedDoctors ?? 0}</p></div>
        <div className="mb-card p-5"><p className="text-xs font-semibold text-[#52635F]">Pending Verifications</p><p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-700">{overview?.pendingDoctors ?? 0}</p></div>
        <div className="mb-card p-5"><p className="text-xs font-semibold text-[#52635F]">Total Appointments</p><p className="mt-2 font-display text-3xl font-bold tabular-nums">{overview?.totalAppointments ?? 0}</p></div>
      </div>

      <div className="mb-card p-6">
        <h2 className="font-display text-base font-bold">Appointments by Status</h2>
        {chartData.length === 0 ? (
          <p className="mt-4 text-sm text-[#52635F]">No appointment records in database yet.</p>
        ) : (
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1F6E6C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminDoctorVerificationPage() {
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const { data: doctors, isLoading } = useQuery({
    queryKey: ['admin-doctors'],
    queryFn: async () => (await api.get<ApiResponse<DoctorPublicDto[]>>('/admin/doctors')).data.data,
    retry: false,
  });

  const decide = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.post(`/admin/doctors/${id}/verify`, { status, reason: reason || undefined }),
    onSuccess: () => { setReason(''); qc.invalidateQueries({ queryKey: ['admin-doctors'] }); qc.invalidateQueries({ queryKey: ['admin-overview'] }); },
  });

  const downloadCreds = async (doctorId: string) => {
    const list = (await api.get<ApiResponse<{ id: string; originalFilename: string }[]>>(`/admin/doctors/${doctorId}/credentials`)).data.data;
    for (const c of list) {
      const blob = (await api.get(`/admin/credentials/${c.id}/download`, { responseType: 'blob' })).data;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = c.originalFilename; a.click();
      window.URL.revokeObjectURL(url);
    }
  };

  if (isLoading) return <LoadingSpinner />;
  const list = doctors ?? [];

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Doctor Verification Queue</h1>
      <input className="mb-input max-w-md" placeholder="Optional rejection / review note" value={reason} onChange={(e) => setReason(e.target.value)} />
      {list.length === 0 ? (
        <EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="No doctor applications submitted" description="Licensed doctors who register will appear here for credential review before going live." />
      ) : (
        <div className="space-y-3">
          {list.map((d) => (
            <div key={d.id} className="mb-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold">{d.fullName}</span>
                  <StatusBadge status={d.verificationStatus} />
                </div>
                <p className="text-xs text-[#52635F]">{d.specialization} · {d.qualifications} · Reg: {d.registrationNumber} ({d.registrationAuthority})</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => downloadCreds(d.id)} className="mb-btn-secondary px-3 py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Credentials</button>
                <button onClick={() => decide.mutate({ id: d.id, status: 'APPROVED' })} className="mb-btn-primary px-3 py-1.5 text-xs"><Check className="h-3.5 w-3.5" /> Approve</button>
                <button onClick={() => decide.mutate({ id: d.id, status: 'REJECTED' })} className="mb-btn-secondary px-3 py-1.5 text-xs text-rose-700"><X className="h-3.5 w-3.5" /> Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminUsersPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get<ApiResponse<{ id: string; fullName: string; email: string; roles: string[]; suspended: boolean; emailVerified: boolean }[]>>('/admin/users')).data.data,
    retry: false,
  });

  const toggleSuspend = useMutation({
    mutationFn: async ({ id, suspend }: { id: string; suspend: boolean }) => api.post(`/admin/users/${id}/suspend`, { suspended: suspend, reason: suspend ? 'Administrative review' : null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  if (isLoading) return <LoadingSpinner />;
  const users = data ?? [];

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">User Management</h1>
      {users.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="No users found" description="Registered accounts will appear here." />
      ) : (
        <div className="mb-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DCE4E0] bg-[#F8FAF9] text-xs uppercase text-[#52635F]">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4E0]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium">{u.fullName}</td>
                  <td className="px-4 py-3 text-xs text-[#52635F]">{u.email}</td>
                  <td className="px-4 py-3 text-xs">{u.roles.join(', ')}</td>
                  <td className="px-4 py-3"><StatusBadge status={u.suspended ? 'SUSPENDED' : u.emailVerified ? 'APPROVED' : 'PENDING'} /></td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleSuspend.mutate({ id: u.id, suspend: !u.suspended })} className="mb-btn-secondary px-3 py-1 text-xs">
                      {u.suspended ? 'Restore' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminAuditLogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: async () => (await api.get<ApiResponse<{ id: string; actorEmail: string; action: string; entityType: string; ipAddress: string; createdAt: string }[]>>('/admin/audit-logs')).data.data,
    retry: false,
  });

  if (isLoading) return <LoadingSpinner />;
  const logs = data ?? [];

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Immutable Audit Logs</h1>
      {logs.length === 0 ? (
        <EmptyState icon={<FileText className="h-6 w-6" />} title="No audit events yet" description="Security and administrative actions are logged here automatically." />
      ) : (
        <div className="mb-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DCE4E0] bg-[#F8FAF9] uppercase text-[#52635F]">
              <tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">IP</th></tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4E0]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 tabular-nums">{formatDateTime(l.createdAt)}</td>
                  <td className="px-4 py-2.5">{l.actorEmail || 'system'}</td>
                  <td className="px-4 py-2.5 font-semibold text-[#165251]">{l.action}</td>
                  <td className="px-4 py-2.5">{l.entityType || '—'}</td>
                  <td className="px-4 py-2.5 tabular-nums">{l.ipAddress || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
