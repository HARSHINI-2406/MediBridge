-- Seed ONLY system roles and non-sensitive default platform settings.
-- No fake doctors, no fake patients, no hardcoded admin passwords.

INSERT INTO roles (name, description) VALUES
    ('PATIENT', 'Registered patient seeking healthcare consultations'),
    ('DOCTOR', 'Medical professional subject to administrative credential verification'),
    ('ADMIN', 'Platform administrator managing verification, security, and operations')
ON CONFLICT (name) DO NOTHING;

INSERT INTO platform_settings (setting_key, setting_value, description) VALUES
    ('default_slot_duration_minutes', '30', 'Default appointment slot length in minutes'),
    ('require_email_verification_for_login', 'true', 'Require verified email before standard login'),
    ('allow_doctor_public_registration', 'true', 'Allow doctors to submit applications for verification'),
    ('video_recording_enabled', 'false', 'Global policy: never record consultations by default'),
    ('max_upload_size_mb', '10', 'Maximum size of uploaded medical records and credentials')
ON CONFLICT (setting_key) DO NOTHING;
