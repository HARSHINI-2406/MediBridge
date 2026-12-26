export type RoleName = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string>;
  timestamp: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  mobileNumber?: string | null;
  emailVerified: boolean;
  suspended: boolean;
  timezone: string;
  roles: RoleName[];
  patientProfileId?: string | null;
  doctorProfileId?: string | null;
  doctorVerificationStatus?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: AuthUser;
}

export interface DoctorPublicDto {
  id: string;
  userId: string;
  fullName: string;
  specialization: string;
  qualifications: string;
  registrationNumber: string;
  registrationAuthority: string;
  experienceYears: number;
  languages: string[];
  consultationFee: number;
  currency: string;
  clinicAffiliation?: string | null;
  location?: string | null;
  bio?: string | null;
  verificationStatus: string;
  verifiedAt?: string | null;
  hasPhoto: boolean;
  acceptingAppointments: boolean;
}

export interface DoctorAvailabilityDto {
  id: string;
  doctorId: string;
  dayOfWeek?: number | null;
  specificDate?: string | null;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  timezone: string;
  available: boolean;
}

export interface TimeSlotDto {
  startTime: string;
  endTime: string;
  timezone: string;
  available: boolean;
}

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'NO_SHOW';

export interface AppointmentDto {
  id: string;
  patientId: string;
  patientName: string;
  patientEmail?: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialization: string;
  familyMemberId?: string | null;
  familyMemberName?: string | null;
  appointmentType: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason?: string | null;
  cancellationReason?: string | null;
  consultationRoomId: string;
  consultationId?: string | null;
  createdAt: string;
}

export interface PatientProfileDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  mobileNumber?: string | null;
  timezone: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  location?: string | null;
  allergies?: string | null;
  existingMedications?: string | null;
  medicalHistory?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}

export interface FamilyMemberDto {
  id: string;
  fullName: string;
  relationship: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  allergies?: string | null;
  authorizedForCare: boolean;
}

export interface MedicalRecordDto {
  id: string;
  patientId: string;
  consultationId?: string | null;
  uploadedByName: string;
  recordType: string;
  title: string;
  description?: string | null;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  encrypted: boolean;
  scanStatus: string;
  createdAt: string;
}

export interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  notes?: string;
}

export interface PrescriptionDto {
  id: string;
  consultationId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  doctorRegistrationNumber: string;
  doctorSpecialization: string;
  diagnosis?: string | null;
  medications: MedicationItem[];
  instructions?: string | null;
  prescribedDate: string;
  followUpDate?: string | null;
}

export interface ConsultationAccessDto {
  consultationId: string;
  appointmentId: string;
  roomId: string;
  providerType: 'WEBRTC' | 'JITSI';
  jitsiDomain?: string | null;
  iceServers: { urls: string | string[]; username?: string; credential?: string }[];
  participantRole: 'PATIENT' | 'DOCTOR';
  patientName: string;
  doctorName: string;
  doctorSpecialization: string;
  appointmentStatus: AppointmentStatus;
  startTime: string;
  endTime: string;
  startedAt?: string | null;
  endedAt?: string | null;
  clinicalNotes?: string | null;
  diagnosis?: string | null;
  recommendations?: string | null;
  followUpDate?: string | null;
  recordingEnabled: boolean;
  encryptionNotice: string;
}

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface AdminOverviewDto {
  totalUsers: number;
  totalPatients: number;
  totalDoctors: number;
  approvedDoctors: number;
  pendingDoctors: number;
  totalAppointments: number;
  openComplaints: number;
  emailFailedCount: number;
  appointmentsByStatus: Record<string, number>;
  emailEnabled: boolean;
}

export interface HealthDto {
  status: string;
  service: string;
  database: string;
  emailConfigured: boolean;
  videoMode: string;
  timestamp: string;
}
