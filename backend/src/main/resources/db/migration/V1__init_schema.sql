-- ============================================================
-- MediBridge – Care Without Distance
-- V1__init_schema.sql : Core normalized PostgreSQL schema
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ---------------- ROLES & USERS ----------------
CREATE TABLE roles (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(32) NOT NULL UNIQUE,
    description VARCHAR(255),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email                 VARCHAR(255) NOT NULL,
    password_hash         VARCHAR(255) NOT NULL,
    full_name             VARCHAR(150) NOT NULL,
    mobile_number         VARCHAR(30),
    email_verified        BOOLEAN NOT NULL DEFAULT FALSE,
    enabled               BOOLEAN NOT NULL DEFAULT TRUE,
    suspended             BOOLEAN NOT NULL DEFAULT FALSE,
    suspension_reason     TEXT,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until          TIMESTAMPTZ,
    timezone              VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    last_login_at         TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_email UNIQUE (email)
);
CREATE UNIQUE INDEX idx_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_suspended ON users (suspended);

CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    PRIMARY KEY (user_id, role_id)
);

-- ---------------- TOKENS ----------------
CREATE TABLE refresh_tokens (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash     VARCHAR(128) NOT NULL UNIQUE,
    family_id      UUID NOT NULL,
    expires_at     TIMESTAMPTZ NOT NULL,
    revoked_at     TIMESTAMPTZ,
    replaced_by_id UUID REFERENCES refresh_tokens(id) ON DELETE SET NULL,
    user_agent     VARCHAR(255),
    ip_address     VARCHAR(64),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (family_id);

CREATE TABLE email_verification_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_email_ver_user ON email_verification_tokens (user_id);

CREATE TABLE password_reset_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pwd_reset_user ON password_reset_tokens (user_id);

-- ---------------- CONSENT ----------------
CREATE TABLE consent_records (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    consent_type VARCHAR(64) NOT NULL,
    version      VARCHAR(32) NOT NULL,
    accepted     BOOLEAN NOT NULL,
    ip_address   VARCHAR(64),
    user_agent   VARCHAR(255),
    accepted_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_consent_user ON consent_records (user_id);

-- ---------------- PATIENT PROFILES & FAMILY ----------------
CREATE TABLE patient_profiles (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    date_of_birth         DATE,
    gender                VARCHAR(32),
    blood_group           VARCHAR(12),
    location              VARCHAR(200),
    allergies             TEXT,
    existing_medications  TEXT,
    medical_history       TEXT,
    emergency_contact_name  VARCHAR(150),
    emergency_contact_phone VARCHAR(30),
    photo_object_key      VARCHAR(255),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE family_members (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id          UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
    full_name           VARCHAR(150) NOT NULL,
    relationship        VARCHAR(64) NOT NULL,
    date_of_birth       DATE,
    gender              VARCHAR(32),
    blood_group         VARCHAR(12),
    allergies           TEXT,
    authorized_for_care BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_family_members_patient ON family_members (patient_id);

-- ---------------- DOCTOR PROFILES, CREDENTIALS & AVAILABILITY ----------------
CREATE TABLE doctor_profiles (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    registration_number    VARCHAR(100) NOT NULL UNIQUE,
    registration_authority VARCHAR(200) NOT NULL,
    specialization         VARCHAR(120) NOT NULL,
    qualifications         TEXT NOT NULL,
    experience_years       INT NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    languages_csv          VARCHAR(300) NOT NULL,
    consultation_fee       NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (consultation_fee >= 0),
    currency               VARCHAR(8) NOT NULL DEFAULT 'INR',
    clinic_affiliation     VARCHAR(250),
    location               VARCHAR(200),
    bio                    TEXT,
    verification_status    VARCHAR(32) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    rejection_reason       TEXT,
    verified_at            TIMESTAMPTZ,
    verified_by            UUID REFERENCES users(id) ON DELETE SET NULL,
    photo_object_key       VARCHAR(255),
    accepting_appointments BOOLEAN NOT NULL DEFAULT TRUE,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_doctor_verification_status CHECK (
        verification_status IN ('PENDING_VERIFICATION', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED')
    )
);
CREATE INDEX idx_doctor_verification_status ON doctor_profiles (verification_status);
CREATE INDEX idx_doctor_specialization ON doctor_profiles (LOWER(specialization));
CREATE INDEX idx_doctor_location ON doctor_profiles (LOWER(location));

CREATE TABLE doctor_credentials (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id         UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    doc_type          VARCHAR(64) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    object_key        VARCHAR(255) NOT NULL UNIQUE,
    mime_type         VARCHAR(100) NOT NULL,
    size_bytes        BIGINT NOT NULL CHECK (size_bytes > 0),
    sha256_checksum   VARCHAR(64) NOT NULL,
    encrypted         BOOLEAN NOT NULL DEFAULT TRUE,
    status            VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
    reviewer_note     TEXT,
    reviewed_by       UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_credential_status CHECK (status IN ('SUBMITTED', 'APPROVED', 'REJECTED'))
);
CREATE INDEX idx_doctor_credentials_doctor ON doctor_credentials (doctor_id);

CREATE TABLE doctor_availabilities (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id             UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    day_of_week           SMALLINT CHECK (day_of_week BETWEEN 1 AND 7),
    specific_date         DATE,
    start_time            TIME NOT NULL,
    end_time              TIME NOT NULL,
    slot_duration_minutes INT NOT NULL DEFAULT 30 CHECK (slot_duration_minutes BETWEEN 10 AND 120),
    timezone              VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    is_available          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_avail_time CHECK (end_time > start_time),
    CONSTRAINT chk_avail_day_or_date CHECK (day_of_week IS NOT NULL OR specific_date IS NOT NULL)
);
CREATE INDEX idx_doctor_avail_doctor ON doctor_availabilities (doctor_id);

-- ---------------- APPOINTMENTS ----------------
CREATE TABLE appointments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id           UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
    doctor_id            UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    family_member_id     UUID REFERENCES family_members(id) ON DELETE SET NULL,
    appointment_type     VARCHAR(32) NOT NULL DEFAULT 'VIDEO',
    start_time           TIMESTAMPTZ NOT NULL,
    end_time             TIMESTAMPTZ NOT NULL,
    status               VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    reason               TEXT,
    cancellation_reason  TEXT,
    cancelled_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    consultation_room_id VARCHAR(128) NOT NULL UNIQUE,
    rescheduled_from_id  UUID REFERENCES appointments(id) ON DELETE SET NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_appt_time CHECK (end_time > start_time),
    CONSTRAINT chk_appt_type CHECK (appointment_type IN ('VIDEO', 'FOLLOW_UP', 'IN_PERSON')),
    CONSTRAINT chk_appt_status CHECK (
        status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW')
    ),
    CONSTRAINT excl_doctor_no_double_booking EXCLUDE USING gist (
        doctor_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    ) WHERE (status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS'))
);
CREATE INDEX idx_appointments_patient ON appointments (patient_id, start_time DESC);
CREATE INDEX idx_appointments_doctor ON appointments (doctor_id, start_time DESC);
CREATE INDEX idx_appointments_status ON appointments (status);

-- ---------------- CONSULTATIONS & PRESCRIPTIONS ----------------
CREATE TABLE consultations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    room_id         VARCHAR(128) NOT NULL UNIQUE,
    provider_type   VARCHAR(32) NOT NULL DEFAULT 'WEBRTC',
    started_at      TIMESTAMPTZ,
    ended_at        TIMESTAMPTZ,
    clinical_notes  TEXT,
    diagnosis       TEXT,
    recommendations TEXT,
    follow_up_date  DATE,
    reminder_sent   BOOLEAN NOT NULL DEFAULT FALSE,
    recording_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE prescriptions (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id  UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
    patient_id       UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
    doctor_id        UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    diagnosis        TEXT,
    medications_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    instructions     TEXT,
    prescribed_date  DATE NOT NULL DEFAULT CURRENT_DATE,
    follow_up_date   DATE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_prescriptions_patient ON prescriptions (patient_id, prescribed_date DESC);
CREATE INDEX idx_prescriptions_doctor ON prescriptions (doctor_id, prescribed_date DESC);

-- ---------------- E2EE CONSULTATION CHAT (CIPHERTEXT ONLY) ----------------
CREATE TABLE e2ee_public_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    public_key_jwk  TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_e2ee_key_consult_user UNIQUE (consultation_id, user_id)
);

CREATE TABLE encrypted_messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
    sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ciphertext_b64  TEXT NOT NULL,
    iv_b64          VARCHAR(64) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_enc_msg_consultation ON encrypted_messages (consultation_id, created_at ASC);

-- ---------------- MEDICAL RECORDS ----------------
CREATE TABLE medical_records (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id        UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
    consultation_id   UUID REFERENCES consultations(id) ON DELETE SET NULL,
    uploaded_by       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    record_type       VARCHAR(48) NOT NULL,
    title             VARCHAR(200) NOT NULL,
    description       TEXT,
    original_filename VARCHAR(255) NOT NULL,
    object_key        VARCHAR(255) NOT NULL UNIQUE,
    mime_type         VARCHAR(100) NOT NULL,
    size_bytes        BIGINT NOT NULL CHECK (size_bytes > 0),
    sha256_checksum   VARCHAR(64) NOT NULL,
    encrypted         BOOLEAN NOT NULL DEFAULT TRUE,
    scan_status       VARCHAR(32) NOT NULL DEFAULT 'PENDING_SCAN',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_record_type CHECK (
        record_type IN ('LAB_REPORT', 'PRESCRIPTION_DOC', 'IMAGING', 'DISCHARGE_SUMMARY', 'CLINICAL_NOTE', 'OTHER')
    )
);
CREATE INDEX idx_medical_records_patient ON medical_records (patient_id, created_at DESC);

-- ---------------- PAYMENTS ----------------
CREATE TABLE payments (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE RESTRICT,
    patient_id     UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
    doctor_id      UUID NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    amount         NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    currency       VARCHAR(8) NOT NULL DEFAULT 'INR',
    status         VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    provider       VARCHAR(48),
    provider_ref   VARCHAR(150),
    paid_at        TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_payment_status CHECK (status IN ('PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'REFUNDED', 'WAIVED'))
);

-- ---------------- NOTIFICATIONS & EMAIL LOGS ----------------
CREATE TABLE notifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(64) NOT NULL,
    title      VARCHAR(180) NOT NULL,
    message    TEXT NOT NULL,
    link       VARCHAR(255),
    is_read    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_read ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE email_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_email VARCHAR(255) NOT NULL,
    template_name   VARCHAR(80) NOT NULL,
    subject         VARCHAR(255) NOT NULL,
    status          VARCHAR(32) NOT NULL,
    attempts        INT NOT NULL DEFAULT 0,
    max_attempts    INT NOT NULL DEFAULT 3,
    last_error      TEXT,
    context_json    JSONB,
    sent_at         TIMESTAMPTZ,
    next_retry_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_email_status CHECK (status IN ('PENDING', 'SENT', 'RETRY_SCHEDULED', 'FAILED', 'SKIPPED_DISABLED'))
);
CREATE INDEX idx_email_logs_status ON email_logs (status, next_retry_at);

-- ---------------- COMPLAINTS & PLATFORM SETTINGS ----------------
CREATE TABLE complaints (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filed_by        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    against_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    appointment_id  UUID REFERENCES appointments(id) ON DELETE SET NULL,
    subject         VARCHAR(200) NOT NULL,
    description     TEXT NOT NULL,
    status          VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    resolution_note TEXT,
    resolved_by     UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_complaint_status CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'))
);
CREATE INDEX idx_complaints_status ON complaints (status, created_at DESC);

CREATE TABLE platform_settings (
    setting_key   VARCHAR(100) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    description   VARCHAR(255),
    updated_by    UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------- AUDIT LOGS ----------------
CREATE TABLE audit_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email   VARCHAR(255),
    actor_role    VARCHAR(64),
    action        VARCHAR(100) NOT NULL,
    entity_type   VARCHAR(80),
    entity_id     UUID,
    ip_address    VARCHAR(64),
    user_agent    VARCHAR(255),
    metadata_json JSONB,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_created ON audit_logs (created_at DESC);
CREATE INDEX idx_audit_logs_actor ON audit_logs (actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs (action);
