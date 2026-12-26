import { Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  FileText,
  Pill,
  Users,
  UserCircle,
  Bell,
  Clock,
  ShieldCheck,
  ScrollText,
} from 'lucide-react';
import { PublicLayout } from '@/layouts/PublicLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { HomePage } from '@/pages/public/HomePage';
import { FindDoctorsPage } from '@/pages/public/FindDoctorsPage';
import { DoctorDetailPage } from '@/pages/public/DoctorDetailPage';
import {
  AboutPage,
  HowItWorksPage,
  ServicesPage,
  ContactPage,
  PrivacyPage,
  TermsPage,
} from '@/pages/public/StaticPages';
import {
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from '@/pages/auth/AuthPages';
import {
  PatientOverviewPage,
  PatientAppointmentsPage,
  PatientProfilePage,
  PatientFamilyPage,
  PatientRecordsPage,
  PatientPrescriptionsPage,
  NotificationsPage,
} from '@/pages/patient/PatientPages';
import {
  DoctorOverviewPage,
  DoctorAppointmentsPage,
  DoctorAvailabilityPage,
  DoctorCredentialsPage,
} from '@/pages/doctor/DoctorPages';
import { VideoConsultationPage } from '@/pages/consultation/VideoConsultationPage';
import {
  AdminOverviewPage,
  AdminDoctorVerificationPage,
  AdminUsersPage,
  AdminAuditLogsPage,
} from '@/pages/admin/AdminPages';

const patientNav = [
  { to: '/patient', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/patient/appointments', label: 'Appointments', icon: <CalendarCheck className="h-4 w-4" /> },
  { to: '/patient/records', label: 'Medical Records', icon: <FileText className="h-4 w-4" /> },
  { to: '/patient/prescriptions', label: 'Prescriptions', icon: <Pill className="h-4 w-4" /> },
  { to: '/patient/family', label: 'Family Members', icon: <Users className="h-4 w-4" /> },
  { to: '/patient/profile', label: 'Profile', icon: <UserCircle className="h-4 w-4" /> },
  { to: '/patient/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
];

const doctorNav = [
  { to: '/doctor', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/doctor/appointments', label: 'Appointments', icon: <CalendarCheck className="h-4 w-4" /> },
  { to: '/doctor/availability', label: 'Availability', icon: <Clock className="h-4 w-4" /> },
  { to: '/doctor/credentials', label: 'Profile & Verification', icon: <ShieldCheck className="h-4 w-4" /> },
  { to: '/doctor/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
];

const adminNav = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/admin/verification', label: 'Doctor Verification', icon: <ShieldCheck className="h-4 w-4" /> },
  { to: '/admin/users', label: 'User Management', icon: <Users className="h-4 w-4" /> },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: <ScrollText className="h-4 w-4" /> },
];

export default function App() {
  return (
    <Routes>
      {/* Public Website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/doctors" element={<FindDoctorsPage />} />
        <Route path="/doctors/:doctorId" element={<DoctorDetailPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Video Consultation Room (Patient or Doctor of that appointment) */}
      <Route
        path="/consultation/:roomId"
        element={
          <ProtectedRoute allowedRoles={['PATIENT', 'DOCTOR']}>
            <VideoConsultationPage />
          </ProtectedRoute>
        }
      />

      {/* Patient Portal */}
      <Route
        path="/patient"
        element={
          <ProtectedRoute allowedRoles={['PATIENT']}>
            <DashboardLayout title="Patient Portal" navItems={patientNav} />
          </ProtectedRoute>
        }
      >
        <Route index element={<PatientOverviewPage />} />
        <Route path="appointments" element={<PatientAppointmentsPage />} />
        <Route path="records" element={<PatientRecordsPage />} />
        <Route path="prescriptions" element={<PatientPrescriptionsPage />} />
        <Route path="family" element={<PatientFamilyPage />} />
        <Route path="profile" element={<PatientProfilePage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      {/* Doctor Portal */}
      <Route
        path="/doctor"
        element={
          <ProtectedRoute allowedRoles={['DOCTOR']}>
            <DashboardLayout title="Doctor Portal" navItems={doctorNav} />
          </ProtectedRoute>
        }
      >
        <Route index element={<DoctorOverviewPage />} />
        <Route path="appointments" element={<DoctorAppointmentsPage />} />
        <Route path="availability" element={<DoctorAvailabilityPage />} />
        <Route path="credentials" element={<DoctorCredentialsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      {/* Admin Portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <DashboardLayout title="Admin Console" navItems={adminNav} />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="verification" element={<AdminDoctorVerificationPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
