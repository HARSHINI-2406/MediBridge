import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  FileText,
  Pill,
  Users,
  Video,
  Upload,
  Download,
  Bell,
  Plus,
  Trash2,
} from 'lucide-react';
import { api, extractApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import type {
  ApiResponse,
  AppointmentDto,
  FamilyMemberDto,
  MedicalRecordDto,
  NotificationDto,
  PatientProfileDto,
  PrescriptionDto,
} from '@/types';
import { EmptyState, LoadingSpinner, StatusBadge } from '@/components/shared/UiPrimitives';
import { formatDate, formatDateTime } from '@/utils/cn';

export function PatientOverviewPage() {
  const { user } = useAuth();
  const { data: appointments } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: async () => (await api.get<ApiResponse<AppointmentDto[]>>('/appointments/me')).data.data,
    retry: false,
  });
  const { data: prescriptions } = useQuery({
    queryKey: ['my-prescriptions'],
    queryFn: async () => (await api.get<ApiResponse<PrescriptionDto[]>>('/patients/me/prescriptions')).data.data,
    retry: false,
  });
  const { data: records } = useQuery({
    queryKey: ['my-records'],
    queryFn: async () => (await api.get<ApiResponse<MedicalRecordDto[]>>('/patients/me/records')).data.data,
    retry: false,
  });

  const upcoming = (appointments ?? []).filter((a) => ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(a.status));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#17211F]">Welcome back, {user?.fullName}</h1>
          <p className="mt-1 text-sm text-[#52635F]">Manage your appointments, encrypted medical records, prescriptions, and follow-up care.</p>
        </div>
        <Link to="/doctors" className="mb-btn-primary">Find a Verified Doctor</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="mb-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#52635F]"><CalendarCheck className="h-4 w-4 text-[#1F6E6C]" /> Upcoming Appointments</div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#17211F]">{upcoming.length}</p>
        </div>
        <div className="mb-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#52635F]"><FileText className="h-4 w-4 text-[#1F6E6C]" /> Medical Records</div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#17211F]">{(records ?? []).length}</p>
        </div>
        <div className="mb-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#52635F]"><Pill className="h-4 w-4 text-[#1F6E6C]" /> Prescriptions</div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#17211F]">{(prescriptions ?? []).length}</p>
        </div>
      </div>

      <div>
        <h2 className="font-display text-lg font-bold text-[#17211F]">Upcoming Consultations</h2>
        <div className="mt-3">
          {upcoming.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-6 w-6" />}
              title="No upcoming appointments"
              description="Book a consultation with an administratively verified doctor to get started."
              action={<Link to="/doctors" className="mb-btn-secondary">Browse Verified Doctors</Link>}
            />
          ) : (
            <div className="space-y-3">
              {upcoming.map((a) => (
                <div key={a.id} className="mb-card flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-[#17211F]">{a.doctorName}</h3>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-[#52635F]">{a.doctorSpecialization} · {formatDateTime(a.startTime)}</p>
                  </div>
                  {['CONFIRMED', 'IN_PROGRESS'].includes(a.status) && a.appointmentType !== 'IN_PERSON' && (
                    <Link to={`/consultation/${a.consultationRoomId}`} className="mb-btn-primary px-4 py-2 text-xs">
                      <Video className="h-3.5 w-3.5" /> Enter Waiting Room
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PatientAppointmentsPage() {
  const qc = useQueryClient();
  const [cancelReason, setCancelReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: async () => (await api.get<ApiResponse<AppointmentDto[]>>('/appointments/me')).data.data,
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/appointments/${id}/cancel`, { reason: cancelReason || 'Cancelled by patient' }),
    onSuccess: () => { setCancelReason(''); qc.invalidateQueries({ queryKey: ['my-appointments'] }); },
    onError: (e) => setErrorMsg(extractApiError(e)),
  });

  if (isLoading) return <LoadingSpinner />;
  const list = appointments ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">My Appointments</h1>
        <Link to="/doctors" className="mb-btn-primary">Book New Appointment</Link>
      </div>
      {errorMsg && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{errorMsg}</div>}
      {list.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="h-6 w-6" />} title="No appointments yet" description="Your booked consultations and past history will appear here." />
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <div key={a.id} className="mb-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold">{a.doctorName}</span>
                  <StatusBadge status={a.status} />
                  <span className="text-[11px] font-medium text-[#52635F]">{a.appointmentType}</span>
                </div>
                <p className="mt-1 text-xs text-[#52635F]">{a.doctorSpecialization} · {formatDateTime(a.startTime)}</p>
                {a.reason && <p className="mt-1 text-xs text-[#17211F]">Reason: {a.reason}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {['CONFIRMED', 'IN_PROGRESS'].includes(a.status) && a.appointmentType !== 'IN_PERSON' && (
                  <Link to={`/consultation/${a.consultationRoomId}`} className="mb-btn-primary px-3 py-1.5 text-xs">
                    <Video className="h-3.5 w-3.5" /> Join Video Call
                  </Link>
                )}
                {['PENDING', 'CONFIRMED'].includes(a.status) && (
                  <button
                    type="button"
                    onClick={() => cancelMutation.mutate(a.id)}
                    className="mb-btn-secondary px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientProfilePage() {
  const qc = useQueryClient();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const { data: profile, isLoading } = useQuery({
    queryKey: ['patient-profile'],
    queryFn: async () => (await api.get<ApiResponse<PatientProfileDto>>('/patients/me/profile')).data.data,
    retry: false,
  });

  const [form, setForm] = useState<Partial<PatientProfileDto>>({});
  const current = { ...profile, ...form };

  const saveMutation = useMutation({
    mutationFn: async () => api.put('/patients/me/profile', current),
    onSuccess: () => { setSavedMsg('Profile saved to PostgreSQL.'); qc.invalidateQueries({ queryKey: ['patient-profile'] }); },
  });

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Patient Profile & Health Summary</h1>
      {savedMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{savedMsg}</div>}
      <div className="mb-card p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Date of birth</label>
            <input type="date" className="mb-input" value={current.dateOfBirth || ''} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Blood group</label>
            <input className="mb-input" placeholder="e.g. O+" value={current.bloodGroup || ''} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Location</label>
            <input className="mb-input" value={current.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Emergency contact name</label>
            <input className="mb-input" value={current.emergencyContactName || ''} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Emergency contact phone</label>
            <input className="mb-input" value={current.emergencyContactPhone || ''} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Allergies</label>
          <textarea rows={2} className="mb-input" value={current.allergies || ''} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Existing medications</label>
          <textarea rows={2} className="mb-input" value={current.existingMedications || ''} onChange={(e) => setForm({ ...form, existingMedications: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Medical history</label>
          <textarea rows={3} className="mb-input" value={current.medicalHistory || ''} onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })} />
        </div>
        <button type="button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="mb-btn-primary">
          {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}

export function PatientFamilyPage() {
  const qc = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  const { data: members } = useQuery({
    queryKey: ['family-members'],
    queryFn: async () => (await api.get<ApiResponse<FamilyMemberDto[]>>('/patients/me/family')).data.data,
    retry: false,
  });

  const addMutation = useMutation({
    mutationFn: async () => api.post('/patients/me/family', { fullName, relationship, dateOfBirth: dateOfBirth || null, authorizedForCare: true }),
    onSuccess: () => { setFullName(''); setRelationship(''); setDateOfBirth(''); qc.invalidateQueries({ queryKey: ['family-members'] }); },
  });

  const delMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/patients/me/family/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['family-members'] }),
  });

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Family Members</h1>
      <div className="mb-card p-5 grid gap-3 sm:grid-cols-4 items-end">
        <div>
          <label className="mb-1 block text-xs font-semibold">Full name</label>
          <input className="mb-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Relationship</label>
          <input className="mb-input" placeholder="e.g. Parent / Child" value={relationship} onChange={(e) => setRelationship(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Date of birth</label>
          <input type="date" className="mb-input" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
        </div>
        <button type="button" onClick={() => addMutation.mutate()} disabled={!fullName || !relationship} className="mb-btn-primary">
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>
      {(members ?? []).length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="No family members added" description="Add authorized dependents to book consultations on their behalf." />
      ) : (
        <div className="space-y-2">
          {(members ?? []).map((m) => (
            <div key={m.id} className="mb-card flex items-center justify-between p-4">
              <div>
                <p className="font-display text-sm font-bold">{m.fullName}</p>
                <p className="text-xs text-[#52635F]">{m.relationship} {m.dateOfBirth ? `· DOB ${m.dateOfBirth}` : ''}</p>
              </div>
              <button type="button" onClick={() => delMutation.mutate(m.id)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientRecordsPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [recordType, setRecordType] = useState('LAB_REPORT');
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { data: records, isLoading } = useQuery({
    queryKey: ['my-records'],
    queryFn: async () => (await api.get<ApiResponse<MedicalRecordDto[]>>('/patients/me/records')).data.data,
    retry: false,
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file || !title) throw new Error('Title and file are required');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', title);
      fd.append('recordType', recordType);
      return api.post('/patients/me/records', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => { setTitle(''); setFile(null); setErr(null); qc.invalidateQueries({ queryKey: ['my-records'] }); },
    onError: (e) => setErr(extractApiError(e)),
  });

  const downloadFile = async (rec: MedicalRecordDto) => {
    const res = await api.get(`/records/${rec.id}/download`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = rec.originalFilename;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="font-display text-2xl font-bold">Encrypted Medical Records</h1>
      <div className="mb-card p-5 space-y-3">
        <h2 className="font-display text-sm font-bold">Upload New Report (PDF / PNG / JPEG, max 10 MB)</h2>
        {err && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{err}</div>}
        <div className="grid gap-3 sm:grid-cols-3">
          <input className="mb-input" placeholder="Report title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="mb-input" value={recordType} onChange={(e) => setRecordType(e.target.value)}>
            <option value="LAB_REPORT">Lab Report</option>
            <option value="IMAGING">Imaging / Scan</option>
            <option value="PRESCRIPTION_DOC">Prescription Document</option>
            <option value="DISCHARGE_SUMMARY">Discharge Summary</option>
            <option value="OTHER">Other</option>
          </select>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="mb-input" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <button type="button" disabled={!file || !title || uploadMutation.isPending} onClick={() => uploadMutation.mutate()} className="mb-btn-primary">
          <Upload className="h-4 w-4" /> {uploadMutation.isPending ? 'Encrypting & Uploading...' : 'Upload Encrypted Record'}
        </button>
      </div>

      {(records ?? []).length === 0 ? (
        <EmptyState icon={<FileText className="h-6 w-6" />} title="No medical records uploaded" description="Uploaded files are encrypted at rest with AES-256-GCM inside a private vault." />
      ) : (
        <div className="space-y-2.5">
          {(records ?? []).map((r) => (
            <div key={r.id} className="mb-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-display text-sm font-bold">{r.title}</p>
                <p className="text-xs text-[#52635F]">{r.recordType.replace(/_/g, ' ')} · {r.originalFilename} · {(r.sizeBytes / 1024).toFixed(1)} KB · {formatDate(r.createdAt)}</p>
              </div>
              <button type="button" onClick={() => downloadFile(r)} className="mb-btn-secondary px-3 py-1.5 text-xs">
                <Download className="h-3.5 w-3.5" /> Download
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientPrescriptionsPage() {
  const { data: prescriptions, isLoading } = useQuery({
    queryKey: ['my-prescriptions'],
    queryFn: async () => (await api.get<ApiResponse<PrescriptionDto[]>>('/patients/me/prescriptions')).data.data,
    retry: false,
  });

  const downloadPdf = async (p: PrescriptionDto) => {
    const res = await api.get(`/prescriptions/${p.id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prescription-${p.id}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingSpinner />;
  const list = prescriptions ?? [];

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Digital Prescriptions</h1>
      {list.length === 0 ? (
        <EmptyState icon={<Pill className="h-6 w-6" />} title="No prescriptions yet" description="Digital prescriptions issued by verified doctors during consultations will appear here." />
      ) : (
        <div className="space-y-4">
          {list.map((p) => (
            <div key={p.id} className="mb-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE4E0] pb-4">
                <div>
                  <h3 className="font-display text-base font-bold">{p.doctorName} ({p.doctorSpecialization})</h3>
                  <p className="text-xs text-[#52635F]">Reg: {p.doctorRegistrationNumber} · Prescribed {formatDate(p.prescribedDate)}</p>
                </div>
                <button type="button" onClick={() => downloadPdf(p)} className="mb-btn-secondary px-3 py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
              {p.diagnosis && <p className="mt-3 text-sm"><strong>Diagnosis:</strong> {p.diagnosis}</p>}
              <ul className="mt-3 space-y-1.5 text-sm">
                {(p.medications || []).map((m, idx) => (
                  <li key={idx} className="rounded-lg bg-[#F8FAF9] px-3 py-2 text-xs">
                    <strong>{m.name}</strong> — {m.dosage}, {m.frequency}, {m.duration}
                  </li>
                ))}
              </ul>
              {p.instructions && <p className="mt-3 text-xs text-[#52635F]">Instructions: {p.instructions}</p>}
              {p.followUpDate && <p className="mt-2 text-xs font-semibold text-[#1F6E6C]">Follow-up Date: {p.followUpDate}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const { data: items, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get<ApiResponse<NotificationDto[]>>('/notifications')).data.data,
    retry: false,
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['unread-notifications'] }); },
  });

  if (isLoading) return <LoadingSpinner />;
  const list = items ?? [];

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Notifications</h1>
      {list.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="All caught up" description="Real-time appointment confirmations, reminders, and verification updates will appear here." />
      ) : (
        <div className="space-y-2.5">
          {list.map((n) => (
            <div key={n.id} className={`mb-card flex items-start justify-between gap-4 p-4 ${n.read ? 'opacity-70' : 'border-[#1F6E6C]/40'}`}>
              <div>
                <p className="font-display text-sm font-bold">{n.title}</p>
                <p className="mt-0.5 text-xs text-[#52635F]">{n.message}</p>
                <p className="mt-1 text-[11px] text-[#52635F]">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.read && (
                <button type="button" onClick={() => markRead.mutate(n.id)} className="mb-btn-secondary px-3 py-1 text-xs">
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
