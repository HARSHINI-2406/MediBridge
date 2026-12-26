import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ShieldCheck, MapPin, Languages, Clock, Stethoscope } from 'lucide-react';
import { api, extractApiError } from '@/api/client';
import type { ApiResponse, DoctorPublicDto } from '@/types';
import { Avatar, EmptyState, LoadingSpinner, StatusBadge } from '@/components/shared/UiPrimitives';
import { formatCurrency } from '@/utils/cn';

export function FindDoctorsPage() {
  const [search, setSearch] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [language, setLanguage] = useState('');
  const [location, setLocation] = useState('');
  const [maxFee, setMaxFee] = useState('');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['public-doctors', search, specialization, language, location, maxFee],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search.trim()) params.q = search.trim();
      if (specialization.trim()) params.specialization = specialization.trim();
      if (language.trim()) params.language = language.trim();
      if (location.trim()) params.location = location.trim();
      if (maxFee.trim()) params.maxFee = maxFee.trim();
      const res = await api.get<ApiResponse<DoctorPublicDto[]>>('/public/doctors', { params });
      return res.data.data;
    },
    retry: false,
  });

  const doctors = data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F1EC] px-3 py-1 text-xs font-semibold text-[#165251]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Administratively Verified Directory
        </div>
        <h1 className="mt-3 font-display text-3xl font-bold text-[#17211F]">Find a Verified Doctor</h1>
        <p className="mt-2 text-sm text-[#52635F]">
          Only licensed professionals whose medical council registration and supporting credentials
          have been reviewed and approved by a MediBridge administrator appear here.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-card mt-8 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#52635F]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Doctor name or keyword"
              className="mb-input pl-9"
            />
          </div>
          <input
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            placeholder="Specialization"
            className="mb-input"
          />
          <input
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            placeholder="Language (e.g. English)"
            className="mb-input"
          />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location / City"
            className="mb-input"
          />
          <input
            type="number"
            min="0"
            value={maxFee}
            onChange={(e) => setMaxFee(e.target.value)}
            placeholder="Max fee (INR)"
            className="mb-input"
          />
        </div>
      </div>

      {/* Results */}
      <div className="mt-8">
        {isLoading ? (
          <LoadingSpinner label="Querying verified doctors from PostgreSQL..." />
        ) : isError ? (
          <EmptyState
            icon={<Stethoscope className="h-6 w-6" />}
            title="Unable to load doctor directory"
            description={extractApiError(error)}
          />
        ) : doctors.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No verified doctors match your criteria yet"
            description="MediBridge never displays fabricated doctor profiles, AI-generated faces, or placeholder listings. Licensed doctors can register and submit credentials for administrator verification to appear here."
            action={
              <Link to="/register?role=DOCTOR" className="mb-btn-primary">
                Register & Submit Credentials
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <div key={doc.id} className="mb-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={doc.fullName} size="lg" />
                      <div>
                        <h3 className="font-display text-base font-bold text-[#17211F]">{doc.fullName}</h3>
                        <p className="text-xs font-medium text-[#1F6E6C]">{doc.specialization}</p>
                      </div>
                    </div>
                    <StatusBadge status={doc.verificationStatus} />
                  </div>
                  <p className="mt-4 text-xs text-[#52635F]">{doc.qualifications}</p>
                  <p className="mt-1 text-[11px] font-medium text-[#52635F]">
                    Reg. No: <span className="tabular-nums text-[#17211F]">{doc.registrationNumber}</span> ({doc.registrationAuthority})
                  </p>
                  <div className="mt-4 space-y-1.5 text-xs text-[#52635F]">
                    <div className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-[#1F6E6C]" /> {doc.experienceYears} years experience</div>
                    <div className="flex items-center gap-2"><Languages className="h-3.5 w-3.5 text-[#1F6E6C]" /> {doc.languages.join(', ')}</div>
                    {doc.location && <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-[#1F6E6C]" /> {doc.location}</div>}
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[#DCE4E0] pt-4">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#52635F]">Consultation Fee</span>
                    <span className="font-display text-base font-bold text-[#17211F] tabular-nums">
                      {formatCurrency(doc.consultationFee, doc.currency)}
                    </span>
                  </div>
                  <Link to={`/doctors/${doc.id}`} className="mb-btn-primary px-4 py-2 text-xs">
                    View & Book
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
