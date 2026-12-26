import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Clock, ShieldCheck, Upload, Video, Check, X, Plus, Trash2 } from 'lucide-react';
import { api, extractApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import type { ApiResponse, AppointmentDto, DoctorAvailabilityDto, DoctorPublicDto } from '@/types';
import { EmptyState, LoadingSpinner, StatusBadge } from '@/components/shared/UiPrimitives';
import { formatDateTime } from '@/utils/cn';

export function DoctorOverviewPage() {
  const { user } = useAuth();
  const { data: profile } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => (await api.get<ApiResponse<DoctorPublicDto>>('/doctors/me/profile')).data.data,
    retry: false,
  });
  const { data: appointments } = useQuery({
    queryKey: ['doctor-appointments'],
    queryFn: async () => (await api.get<ApiResponse<AppointmentDto[]>>('/appointments/me')).data.data,
    retry: false,
  });

  const pending = (appointments ?? []).filter((a) => a.status === 'PENDING');
  const confirmed = (appointments ?? []).filter((a) => ['CONFIRMED', 'IN_PROGRESS'].includes(a.status));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Doctor Portal — {user?.fullName}</h1>
          <p className="mt-1 text-sm text-[#52635F]">Manage your verification status, availability, appointment requests, and consultations.</p>
        </div>
        {profile && <StatusBadge status={profile.verificationStatus} />}
      </div>

      {profile && profile.verificationStatus !== 'APPROVED' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Verification status: {profile.verificationStatus.replace(/_/g, ' ')}.</strong>{' '}
          Upload your registration certificate and degree documents under <em>Profile & Credentials</em>.
          Your profile will appear in public search only after administrator approval.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="mb-card p-5">
          <div className="text-xs font-semibold text-[#52635F]">Pending Requests</div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{pending.length}</p>
        </div>
        <div className="mb-card p-5">
          <div className="text-xs font-semibold text-[#52635F]">Confirmed Upcoming</div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{confirmed.length}</p>
        </div>
        <div className="mb-card p-5">
          <div className="text-xs font-semibold text-[#52635F]">Verification Status</div>
          <p className="mt-2 font-display text-lg font-bold text-[#1F6E6C]">{profile?.verificationStatus?.replace(/_/g, ' ') || '—'}</p>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold">Next Confirmed Consultations</h2>
        {confirmed.length === 0 ? (
          <EmptyState icon={<CalendarCheck className="h-6 w-6" />} title="No confirmed consultations" description="Accept incoming appointment requests or configure your availability calendar." />
        ) : (
          confirmed.map((a) => (
            <div key={a.id} className="mb-card flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="font-display text-sm font-bold">{a.patientName}</p>
                <p className="text-xs text-[#52635F]">{formatDateTime(a.startTime)} · {a.appointmentType}</p>
              </div>
              <Link to={`/consultation/${a.consultationRoomId}`} className="mb-btn-primary px-4 py-2 text-xs">
                <Video className="h-3.5 w-3.5" /> Start Consultation
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function DoctorAppointmentsPage() {
  const qc = useQueryClient();
  const { data: appointments, isLoading } = useQuery({
    queryKey: ['doctor-appointments'],
    queryFn: async () => (await api.get<ApiResponse<AppointmentDto[]>>('/appointments/me')).data.data,
    retry: false,
  });

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'confirm' | 'reject' | 'complete' }) =>
      api.post(`/appointments/${id}/${action}`, action === 'reject' ? { reason: 'Doctor unavailable at selected time' } : {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['doctor-appointments'] }),
  });

  if (isLoading) return <LoadingSpinner />;
  const list = appointments ?? [];

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Appointments & Requests</h1>
      {list.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="h-6 w-6" />} title="No appointments yet" description="Appointment requests from patients will appear here once your profile is approved." />
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <div key={a.id} className="mb-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold">{a.patientName}</span>
                  <StatusBadge status={a.status} />
                </div>
                <p className="mt-1 text-xs text-[#52635F]">{formatDateTime(a.startTime)} · {a.appointmentType}</p>
                {a.reason && <p className="mt-1 text-xs text-[#17211F]">Reason: {a.reason}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {a.status === 'PENDING' && (
                  <>
                    <button onClick={() => actionMutation.mutate({ id: a.id, action: 'confirm' })} className="mb-btn-primary px-3 py-1.5 text-xs"><Check className="h-3.5 w-3.5" /> Accept</button>
                    <button onClick={() => actionMutation.mutate({ id: a.id, action: 'reject' })} className="mb-btn-secondary px-3 py-1.5 text-xs text-rose-700"><X className="h-3.5 w-3.5" /> Reject</button>
                  </>
                )}
                {['CONFIRMED', 'IN_PROGRESS'].includes(a.status) && (
                  <>
                    <Link to={`/consultation/${a.consultationRoomId}`} className="mb-btn-primary px-3 py-1.5 text-xs"><Video className="h-3.5 w-3.5" /> Video Room</Link>
                    <button onClick={() => actionMutation.mutate({ id: a.id, action: 'complete' })} className="mb-btn-secondary px-3 py-1.5 text-xs">Mark Completed</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DoctorAvailabilityPage() {
  const qc = useQueryClient();
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('13:00');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(30);

  const { data: rules } = useQuery({
    queryKey: ['doctor-availability'],
    queryFn: async () => (await api.get<ApiResponse<DoctorAvailabilityDto[]>>('/doctors/me/availability')).data.data,
    retry: false,
  });

  const addRule = useMutation({
    mutationFn: async () => api.post('/doctors/me/availability', { dayOfWeek, startTime, endTime, slotDurationMinutes, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['doctor-availability'] }),
  });

  const deleteRule = useMutation({
    mutationFn: async (id: string) => api.delete(`/doctors/me/availability/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['doctor-availability'] }),
  });

  const days = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Availability Calendar</h1>
      <div className="mb-card p-5 grid gap-3 sm:grid-cols-5 items-end">
        <div>
          <label className="mb-1 block text-xs font-semibold">Day</label>
          <select className="mb-input" value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
            {days.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Start</label>
          <input type="time" className="mb-input" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">End</label>
          <input type="time" className="mb-input" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Slot (min)</label>
          <select className="mb-input" value={slotDurationMinutes} onChange={(e) => setSlotDurationMinutes(Number(e.target.value))}>
            <option value={15}>15 min</option>
            <option value={20}>20 min</option>
            <option value={30}>30 min</option>
            <option value={45}>45 min</option>
            <option value={60}>60 min</option>
          </select>
        </div>
        <button onClick={() => addRule.mutate()} className="mb-btn-primary"><Plus className="h-4 w-4" /> Add</button>
      </div>

      {(rules ?? []).length === 0 ? (
        <EmptyState icon={<Clock className="h-6 w-6" />} title="No working hours configured" description="Add weekly schedule rules so patients can see real bookable time slots." />
      ) : (
        <div className="space-y-2">
          {(rules ?? []).map((r) => (
            <div key={r.id} className="mb-card flex items-center justify-between p-4">
              <div>
                <p className="font-display text-sm font-bold">{r.specificDate || days[r.dayOfWeek || 1]}</p>
                <p className="text-xs text-[#52635F]">{r.startTime} – {r.endTime} ({r.slotDurationMinutes} min slots · {r.timezone})</p>
              </div>
              <button onClick={() => deleteRule.mutate(r.id)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DoctorCredentialsPage() {
  const [docType, setDocType] = useState('MEDICAL_REGISTRATION');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { data: profile, refetch } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => (await api.get<ApiResponse<DoctorPublicDto>>('/doctors/me/profile')).data.data,
    retry: false,
  });

  const upload = async () => {
    if (!file) return;
    setErr(null); setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('docType', docType);
      await api.post('/doctors/me/credentials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMsg('Credential uploaded privately and encrypted for administrator verification.');
      setFile(null);
      refetch();
    } catch (e) { setErr(extractApiError(e)); }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Profile & Credential Verification</h1>
      {profile && (
        <div className="mb-card p-6 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">{profile.fullName}</h2>
            <StatusBadge status={profile.verificationStatus} />
          </div>
          <p className="text-[#52635F]">{profile.specialization} · {profile.qualifications}</p>
          <p className="text-xs text-[#52635F]">Registration: {profile.registrationNumber} ({profile.registrationAuthority})</p>
        </div>
      )}

      <div className="mb-card p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-[#1F6E6C]" /> Upload Private Supporting Document</div>
        <p className="text-xs text-[#52635F]">Stored encrypted in the private vault — visible only to you and reviewing administrators.</p>
        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{err}</div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <select className="mb-input" value={docType} onChange={(e) => setDocType(e.target.value)}>
            <option value="MEDICAL_REGISTRATION">Medical Registration Certificate</option>
            <option value="DEGREE_CERTIFICATE">Medical Degree Certificate</option>
            <option value="GOVERNMENT_ID">Government ID Proof</option>
            <option value="OTHER">Other Supporting Document</option>
          </select>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="mb-input" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <button disabled={!file} onClick={upload} className="mb-btn-primary"><Upload className="h-4 w-4" /> Submit Document</button>
      </div>
    </div>
  );
}
