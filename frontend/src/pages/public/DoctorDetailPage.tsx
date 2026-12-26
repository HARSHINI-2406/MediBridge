import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Languages, MapPin, ShieldCheck, Building2, ArrowLeft, AlertCircle } from 'lucide-react';
import { api, extractApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import type { ApiResponse, DoctorPublicDto, TimeSlotDto } from '@/types';
import { Avatar, EmptyState, LoadingSpinner, StatusBadge } from '@/components/shared/UiPrimitives';
import { formatCurrency } from '@/utils/cn';

export function DoctorDetailPage() {
  const { doctorId } = useParams<{ doctorId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlotDto | null>(null);
  const [appointmentType, setAppointmentType] = useState<'VIDEO' | 'FOLLOW_UP' | 'IN_PERSON'>('VIDEO');
  const [reason, setReason] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);

  const { data: doctor, isLoading, isError, error } = useQuery({
    queryKey: ['doctor-public', doctorId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<DoctorPublicDto>>(`/public/doctors/${doctorId}`);
      return res.data.data;
    },
    enabled: Boolean(doctorId),
    retry: false,
  });

  const { data: slots, isLoading: slotsLoading } = useQuery({
    queryKey: ['doctor-slots', doctorId, date],
    queryFn: async () => {
      const res = await api.get<ApiResponse<TimeSlotDto[]>>(`/public/doctors/${doctorId}/slots`, {
        params: { date },
      });
      return res.data.data;
    },
    enabled: Boolean(doctorId && date),
    retry: false,
  });

  const bookMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSlot || !doctorId) throw new Error('Select a time slot first');
      const res = await api.post('/appointments', {
        doctorId,
        appointmentType,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        reason: reason.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doctor-slots', doctorId, date] });
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
      navigate('/patient/appointments');
    },
    onError: (err) => setBookingError(extractApiError(err)),
  });

  if (isLoading) return <LoadingSpinner label="Loading verified doctor profile..." />;
  if (isError || !doctor) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="Doctor profile unavailable"
          description={extractApiError(error, 'This profile may not exist or has not been verified yet.')}
          action={<Link to="/doctors" className="mb-btn-secondary">Back to Directory</Link>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/doctors" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52635F] hover:text-[#1F6E6C]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Verified Doctors
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="mb-card p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <Avatar name={doctor.fullName} size="xl" />
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#17211F]">{doctor.fullName}</h1>
                  <p className="text-sm font-semibold text-[#1F6E6C]">{doctor.specialization}</p>
                  <p className="mt-1 text-xs text-[#52635F]">{doctor.qualifications}</p>
                </div>
              </div>
              <StatusBadge status={doctor.verificationStatus} />
            </div>

            <div className="mt-6 grid gap-3 border-t border-[#DCE4E0] pt-5 text-sm text-[#52635F] sm:grid-cols-2">
              <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#1F6E6C]" /> Reg: {doctor.registrationNumber}</div>
              <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-[#1F6E6C]" /> {doctor.registrationAuthority}</div>
              <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-[#1F6E6C]" /> {doctor.experienceYears} years experience</div>
              <div className="flex items-center gap-2"><Languages className="h-4 w-4 text-[#1F6E6C]" /> {doctor.languages.join(', ')}</div>
              {doctor.clinicAffiliation && <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-[#1F6E6C]" /> {doctor.clinicAffiliation}</div>}
              {doctor.location && <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#1F6E6C]" /> {doctor.location}</div>}
            </div>

            {doctor.bio && (
              <div className="mt-6 border-t border-[#DCE4E0] pt-5">
                <h2 className="font-display text-sm font-bold text-[#17211F]">Professional Summary</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#52635F]">{doctor.bio}</p>
              </div>
            )}
          </div>
        </div>

        {/* Booking Panel */}
        <div className="lg:col-span-5">
          <div className="mb-card p-6 sticky top-24">
            <div className="flex items-center justify-between border-b border-[#DCE4E0] pb-4">
              <span className="text-sm font-semibold text-[#52635F]">Consultation Fee</span>
              <span className="font-display text-xl font-bold text-[#17211F] tabular-nums">
                {formatCurrency(doctor.consultationFee, doctor.currency)}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
                  <Calendar className="h-3.5 w-3.5 text-[#1F6E6C]" /> Select date
                </label>
                <input
                  type="date"
                  min={today}
                  value={date}
                  onChange={(e) => { setDate(e.target.value); setSelectedSlot(null); }}
                  className="mb-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Appointment type</label>
                <select className="mb-input" value={appointmentType} onChange={(e) => setAppointmentType(e.target.value as 'VIDEO' | 'FOLLOW_UP' | 'IN_PERSON')}>
                  <option value="VIDEO">Video Consultation</option>
                  <option value="FOLLOW_UP">Follow-up Consultation</option>
                  <option value="IN_PERSON">In-person Visit</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold">Available time slots</label>
                {slotsLoading ? (
                  <p className="text-xs text-[#52635F]">Loading real availability...</p>
                ) : !slots || slots.filter((s) => s.available).length === 0 ? (
                  <p className="rounded-xl border border-[#DCE4E0] bg-[#F8FAF9] p-3 text-xs text-[#52635F]">
                    No open slots on this date. Try another date.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {slots.filter((s) => s.available).map((slot) => {
                      const label = new Intl.DateTimeFormat('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      }).format(new Date(slot.startTime));
                      const active = selectedSlot?.startTime === slot.startTime;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold tabular-nums transition ${
                            active
                              ? 'border-[#1F6E6C] bg-[#1F6E6C] text-white'
                              : 'border-[#DCE4E0] bg-white text-[#17211F] hover:border-[#1F6E6C]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Reason for visit (optional)</label>
                <textarea rows={2} className="mb-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief symptom or follow-up summary" />
              </div>

              {bookingError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {bookingError}
                </div>
              )}

              {!user ? (
                <Link to="/login" className="mb-btn-primary w-full">Sign in to Book Appointment</Link>
              ) : !user.roles.includes('PATIENT') ? (
                <p className="text-center text-xs text-[#52635F]">Switch to a Patient account to book consultations.</p>
              ) : (
                <button
                  type="button"
                  disabled={!selectedSlot || bookMutation.isPending}
                  onClick={() => { setBookingError(null); bookMutation.mutate(); }}
                  className="mb-btn-primary w-full"
                >
                  {bookMutation.isPending ? 'Booking...' : 'Confirm Booking'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
