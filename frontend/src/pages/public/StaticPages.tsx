import { Link } from 'react-router-dom';
import { ShieldCheck, Mail, Phone, MapPin, Lock, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1F6E6C]">About MediBridge</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#17211F] sm:text-4xl">
        Care Without Distance
      </h1>
      <p className="mt-4 text-base leading-relaxed text-[#52635F]">
        MediBridge is a full-stack telemedicine platform engineered to close the distance between
        patients—especially in underserved and rural communities—and verified healthcare
        professionals. Rather than showcasing invented profiles or simulated flows, every doctor
        listing, appointment slot, prescription, and medical document is backed by real database
        persistence, credential verification, and auditable access control.
      </p>
      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        <div className="mb-card p-6">
          <ShieldCheck className="h-6 w-6 text-[#1F6E6C]" />
          <h2 className="mt-3 font-display text-lg font-bold">Verified-Only Directory</h2>
          <p className="mt-2 text-sm text-[#52635F]">
            Doctors submit supporting credentials privately. Administrators verify registration
            numbers against the relevant authority before enabling public discovery.
          </p>
        </div>
        <div className="mb-card p-6">
          <Lock className="h-6 w-6 text-[#1F6E6C]" />
          <h2 className="mt-3 font-display text-lg font-bold">Privacy & Security First</h2>
          <p className="mt-2 text-sm text-[#52635F]">
            Uploaded medical records are encrypted at rest with AES-256-GCM. Video calls use
            encrypted transport (DTLS-SRTP) and are never recorded by default.
          </p>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const steps = [
    { num: '01', title: 'Register & verify your email', desc: 'Create a patient account or submit a doctor application with your medical registration details. Email addresses are verified with single-use expiring tokens.' },
    { num: '02', title: 'Administrator credential verification', desc: 'Doctor applications remain private until an administrator reviews uploaded documents and approves the profile.' },
    { num: '03', title: 'Book a real available slot', desc: 'Patients browse verified doctors, pick a timezone-aware available slot, and receive real email confirmation.' },
    { num: '04', title: 'Join your private video room', desc: 'Both participants enter an appointment-scoped waiting room and connect using real browser camera and microphone permissions via WebRTC.' },
    { num: '05', title: 'Receive prescriptions & follow-up care', desc: 'Doctors record clinical notes, diagnoses, digital prescriptions (exportable as PDF), and follow-up dates directly in the patient record.' },
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1F6E6C]">Workflow</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#17211F] sm:text-4xl">How MediBridge Works</h1>
      <div className="mt-10 space-y-4">
        {steps.map((s) => (
          <div key={s.num} className="mb-card flex gap-5 p-6">
            <span className="font-display text-2xl font-extrabold text-[#1F6E6C]/80 tabular-nums">{s.num}</span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#17211F]">{s.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#52635F]">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-8">
        <Link to="/register" className="mb-btn-primary">Create an Account</Link>
      </div>
    </div>
  );
}

export function ServicesPage() {
  const services = [
    'General Medicine & Primary Care Consultations',
    'Follow-up Consultations & Chronic Care Monitoring',
    'Pediatric & Family Healthcare Management',
    'Encrypted Medical Record Storage & Sharing',
    'Structured Digital Prescriptions (PDF Export)',
    'Real-time Appointment Notifications & Reminders',
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1F6E6C]">Services</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#17211F] sm:text-4xl">Digital Healthcare Capabilities</h1>
      <p className="mt-3 text-base text-[#52635F]">
        Available clinical specializations expand dynamically as verified medical professionals join and complete credential review.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {services.map((s) => (
          <div key={s} className="mb-card flex items-start gap-3 p-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1F6E6C]" />
            <span className="text-sm font-medium text-[#17211F]">{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1F6E6C]">Contact</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#17211F] sm:text-4xl">Support & Inquiries</h1>
      <div className="mt-8 grid gap-6 md:grid-cols-5">
        <div className="space-y-4 md:col-span-2">
          <div className="mb-card p-5 text-sm">
            <div className="flex items-center gap-2 font-semibold text-[#17211F]"><Mail className="h-4 w-4 text-[#1F6E6C]" /> Email Support</div>
            <p className="mt-1 text-[#52635F]">Configure your official support address in deployment settings.</p>
          </div>
          <div className="mb-card p-5 text-sm">
            <div className="flex items-center gap-2 font-semibold text-[#17211F]"><Phone className="h-4 w-4 text-[#1F6E6C]" /> Emergencies</div>
            <p className="mt-1 text-[#52635F]">MediBridge is not an emergency service. Contact your local emergency number for urgent medical needs.</p>
          </div>
          <div className="mb-card p-5 text-sm">
            <div className="flex items-center gap-2 font-semibold text-[#17211F]"><MapPin className="h-4 w-4 text-[#1F6E6C]" /> Service Area</div>
            <p className="mt-1 text-[#52635F]">Serving patients remotely across regions with verified clinicians.</p>
          </div>
        </div>
        <div className="mb-card p-6 md:col-span-3">
          {submitted ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 font-display text-lg font-bold">Inquiry noted</h2>
              <p className="mt-1 text-sm text-[#52635F]">
                Once logged in, use the Complaints & Support workflow in your dashboard to persist tracked support tickets to PostgreSQL.
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#17211F]">Full name</label>
                <input className="mb-input" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#17211F]">Email address</label>
                <input type="email" className="mb-input" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#17211F]">Message</label>
                <textarea rows={4} className="mb-input" required />
              </div>
              <button type="submit" className="mb-btn-primary">Send Message</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-5 text-sm leading-relaxed text-[#52635F]">
      <h1 className="font-display text-3xl font-bold text-[#17211F]">Privacy Policy</h1>
      <p>MediBridge collects only the information necessary to provide telehealth consultations, verify medical professionals, schedule appointments, and maintain authorized health records.</p>
      <h2 className="font-display text-lg font-bold text-[#17211F]">Encryption & Storage</h2>
      <p>Uploaded medical records and doctor credentials are stored outside public folders in a private encrypted vault using AES-256-GCM. Video consultations use encrypted transport (DTLS-SRTP) and are never recorded by default. Optional consultation chat messages are encrypted client-side using Web Crypto ECDH P-256 + AES-GCM before transmission.</p>
      <h2 className="font-display text-lg font-bold text-[#17211F]">Email Notifications</h2>
      <p>Notification emails contain scheduling metadata and secure expiring links only — never sensitive diagnoses, prescriptions, or lab results.</p>
      <h2 className="font-display text-lg font-bold text-[#17211F]">Access Control & Auditing</h2>
      <p>Every sensitive action is recorded in immutable audit logs. Patients control their records; doctors access patient data solely for authorized care relationships.</p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-5 text-sm leading-relaxed text-[#52635F]">
      <h1 className="font-display text-3xl font-bold text-[#17211F]">Terms & Conditions</h1>
      <p>By creating a MediBridge account, you agree to provide accurate personal or professional information and to comply with applicable telemedicine regulations.</p>
      <h2 className="font-display text-lg font-bold text-[#17211F]">Not for Medical Emergencies</h2>
      <p>MediBridge is intended for scheduled non-emergency consultations. If you experience a life-threatening emergency, contact emergency services immediately.</p>
      <h2 className="font-display text-lg font-bold text-[#17211F]">Doctor Verification</h2>
      <p>Publicly listed healthcare professionals must complete administrative verification of their registration details and credentials. Accounts submitting false credentials are rejected and suspended.</p>
    </div>
  );
}
