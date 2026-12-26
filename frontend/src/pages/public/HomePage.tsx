import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  FileText,
  Lock,
  ShieldCheck,
  Stethoscope,
  Video,
  ArrowRight,
  CheckCircle2,
  Activity,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { ApiResponse, HealthDto } from '@/types';

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: 'Verified Doctor Directory',
    description:
      'Every doctor submits registration numbers and supporting credentials privately. Profiles appear publicly only after administrative review.',
  },
  {
    icon: Video,
    title: 'Built-In Video Consultations',
    description:
      'Real browser camera and microphone consultations powered by WebRTC with authenticated signaling, device selection, and no default recording.',
  },
  {
    icon: CalendarCheck,
    title: 'Concurrency-Safe Scheduling',
    description:
      'Time-zone-aware slot availability backed by PostgreSQL exclusion constraints so double bookings are prevented at the database level.',
  },
  {
    icon: FileText,
    title: 'Medical Records & Prescriptions',
    description:
      'AES-256-GCM encrypted private document vault, structured digital prescriptions, printable PDF exports, and follow-up tracking.',
  },
  {
    icon: Lock,
    title: 'Zero-Trust Access Control',
    description:
      'Role-based and record-level authorization ensures patients and treating doctors only access records required for legitimate care.',
  },
  {
    icon: Stethoscope,
    title: 'Rural & Underserved Reach',
    description:
      'Lightweight, mobile-first workflows and real email + in-app notifications designed for dependable care across distance.',
  },
];

export function HomePage() {
  const { data: health, isError } = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<HealthDto>>('/health');
      return res.data.data;
    },
    retry: false,
    refetchInterval: 30000,
  });

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#DCE4E0] bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(232,241,236,0.9),_transparent_58%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE4E0] bg-[#E8F1EC]/80 px-3.5 py-1.5 text-xs font-semibold text-[#165251]">
              <Activity className="h-3.5 w-3.5" />
              Telemedicine Platform · Care Without Distance
            </div>
            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-[#17211F] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Clinical care that reaches <span className="text-[#1F6E6C]">every community</span>, securely.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#52635F] sm:text-lg">
              MediBridge connects patients with verified medical professionals for real-time video
              consultations, structured appointment scheduling, digital prescriptions, and encrypted
              health records — built on PostgreSQL, Spring Security, and WebRTC.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/doctors" className="mb-btn-primary px-6 py-3">
                Find a Verified Doctor
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/register" className="mb-btn-secondary px-6 py-3">
                Create Patient Account
              </Link>
              <Link to="/register?role=DOCTOR" className="text-sm font-semibold text-[#1F6E6C] hover:underline px-2 py-2">
                Register as a Doctor →
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#52635F]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#1F6E6C]" /> No fabricated doctor listings
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#1F6E6C]" /> Encrypted private records
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#1F6E6C]" /> Audit-logged access
              </span>
            </div>
          </div>

          {/* Live Platform Status Card (real backend check, zero fake stats) */}
          <div className="mt-12 lg:col-span-5 lg:mt-0">
            <div className="mb-card p-6 sm:p-7">
              <div className="flex items-center justify-between border-b border-[#DCE4E0] pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#52635F]">
                    Live System Status
                  </p>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-[#17211F]">
                    Platform Readiness
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    health?.status === 'UP'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : isError
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      health?.status === 'UP'
                        ? 'bg-emerald-500'
                        : isError
                          ? 'bg-amber-500'
                          : 'bg-slate-400 animate-pulse'
                    }`}
                  />
                  {health?.status === 'UP' ? 'API Connected' : isError ? 'Backend Offline' : 'Checking'}
                </span>
              </div>

              <dl className="mt-5 space-y-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-[#52635F]">PostgreSQL Database</dt>
                  <dd className="font-semibold text-[#17211F]">
                    {health?.database || (isError ? 'Awaiting backend' : '—')}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#52635F]">Video Consultation Engine</dt>
                  <dd className="font-semibold text-[#17211F]">
                    {health?.videoMode || 'WebRTC (DTLS-SRTP)'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#52635F]">SMTP Email Delivery</dt>
                  <dd className="font-semibold text-[#17211F]">
                    {health ? (health.emailConfigured ? 'Configured' : 'Disabled in .env') : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#52635F]">Default Call Recording</dt>
                  <dd className="font-semibold text-emerald-700">Disabled</dd>
                </div>
              </dl>

              {isError && (
                <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-900">
                  Start the Spring Boot backend with your PostgreSQL 18 credentials in <code>.env</code>{' '}
                  to enable live authentication, database persistence, and video signaling. No fake
                  data is displayed while offline.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1F6E6C]">
            Built for Real Care Delivery
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#17211F]">
            End-to-end clinical workflow, engineered cleanly
          </h2>
          <p className="mt-3 text-base text-[#52635F]">
            Every workflow connects directly to PostgreSQL through Spring Boot REST APIs, real-time
            WebSockets, and strict role-based security.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="mb-card p-6 transition hover:border-[#BFD0C7]">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F1EC] text-[#1F6E6C]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-[#17211F]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52635F]">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Care Workflow */}
      <section className="border-t border-[#DCE4E0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#1F6E6C] p-8 text-white sm:flex-row sm:items-center sm:p-10">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold sm:text-3xl">
                Are you a licensed healthcare professional?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">
                Submit your medical council registration and credentials privately for verification.
                Once approved by our administrators, patients can book consultations directly with
                your verified profile.
              </p>
            </div>
            <Link
              to="/register?role=DOCTOR"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#165251] transition hover:bg-[#E8F1EC]"
            >
              Start Verification
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
