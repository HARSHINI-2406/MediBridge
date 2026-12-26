package in.medibridge.service;

import in.medibridge.audit.AuditService;
import in.medibridge.dto.AuthDtos.*;
import in.medibridge.email.EmailService;
import in.medibridge.entity.*;
import in.medibridge.exception.ApiException;
import in.medibridge.repository.*;
import in.medibridge.security.JwtService;
import in.medibridge.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AuthService {
    private static final String REFRESH_COOKIE = "mb_refresh";

    private final UserRepository userRepo;
    private final RoleRepository roleRepo;
    private final PatientProfileRepository patientRepo;
    private final DoctorProfileRepository doctorRepo;
    private final RefreshTokenRepository refreshRepo;
    private final EmailVerificationTokenRepository emailTokenRepo;
    private final PasswordResetTokenRepository resetTokenRepo;
    private final ConsentRecordRepository consentRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final AuditService auditService;
    private final String frontendBaseUrl;
    private final boolean cookieSecure;
    private final String cookieSameSite;

    public AuthService(
            UserRepository userRepo,
            RoleRepository roleRepo,
            PatientProfileRepository patientRepo,
            DoctorProfileRepository doctorRepo,
            RefreshTokenRepository refreshRepo,
            EmailVerificationTokenRepository emailTokenRepo,
            PasswordResetTokenRepository resetTokenRepo,
            ConsentRecordRepository consentRepo,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            AuditService auditService,
            @Value("${medibridge.frontend-base-url:http://localhost:5173}") String frontendBaseUrl,
            @Value("${medibridge.security.cookie-secure:false}") boolean cookieSecure,
            @Value("${medibridge.security.cookie-same-site:Lax}") String cookieSameSite
    ) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.patientRepo = patientRepo;
        this.doctorRepo = doctorRepo;
        this.refreshRepo = refreshRepo;
        this.emailTokenRepo = emailTokenRepo;
        this.resetTokenRepo = resetTokenRepo;
        this.consentRepo = consentRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.auditService = auditService;
        this.frontendBaseUrl = frontendBaseUrl;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
    }

    @Transactional
    public String register(RegisterRequest req, HttpServletRequest httpReq) {
        if (!req.termsAccepted()) {
            throw ApiException.badRequest("You must accept the Terms & Conditions and Privacy Policy.");
        }
        if (!req.password().equals(req.confirmPassword())) {
            throw ApiException.badRequest("Passwords do not match.");
        }
        String roleName = req.role().trim().toUpperCase();
        if (!roleName.equals("PATIENT") && !roleName.equals("DOCTOR")) {
            throw ApiException.forbidden("Public registration allows PATIENT or DOCTOR accounts only.");
        }
        String email = req.email().trim().toLowerCase();
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email address already exists.");
        }
        if (roleName.equals("DOCTOR")) {
            if (isBlank(req.registrationNumber()) || isBlank(req.registrationAuthority())
                    || isBlank(req.specialization()) || isBlank(req.qualifications())) {
                throw ApiException.badRequest("Doctor registration requires medical registration number, council authority, specialization, and qualifications.");
            }
            if (doctorRepo.existsByRegistrationNumberIgnoreCase(req.registrationNumber().trim())) {
                throw ApiException.conflict("This medical registration number is already registered.");
            }
        }

        Role role = roleRepo.findByName(roleName).orElseThrow(() -> ApiException.badRequest("Role configuration missing."));
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName().trim());
        user.setMobileNumber(req.mobileNumber().trim());
        user.setTimezone(isBlank(req.timezone()) ? "Asia/Kolkata" : req.timezone().trim());
        user.setEmailVerified(false);
        user.setEnabled(true);
        user.setRoles(Set.of(role));
        user = userRepo.save(user);

        // Consent record
        ConsentRecord consent = new ConsentRecord();
        consent.setUser(user);
        consent.setConsentType("TERMS_AND_PRIVACY");
        consent.setVersion("1.0");
        consent.setAccepted(true);
        consent.setIpAddress(clientIp(httpReq));
        consent.setUserAgent(truncate(httpReq.getHeader("User-Agent"), 250));
        consentRepo.save(consent);

        if (roleName.equals("PATIENT")) {
            PatientProfile p = new PatientProfile();
            p.setUser(user);
            p.setDateOfBirth(req.dateOfBirth());
            p.setGender(req.gender());
            p.setLocation(req.location());
            patientRepo.save(p);
        } else {
            DoctorProfile d = new DoctorProfile();
            d.setUser(user);
            d.setRegistrationNumber(req.registrationNumber().trim());
            d.setRegistrationAuthority(req.registrationAuthority().trim());
            d.setSpecialization(req.specialization().trim());
            d.setQualifications(req.qualifications().trim());
            d.setExperienceYears(req.experienceYears() != null ? Math.max(0, req.experienceYears()) : 0);
            d.setLanguagesCsv(req.languages() != null && !req.languages().isEmpty()
                    ? String.join(", ", req.languages()) : "English");
            d.setConsultationFee(req.consultationFee() != null ? req.consultationFee() : BigDecimal.ZERO);
            d.setClinicAffiliation(req.clinicAffiliation());
            d.setLocation(req.location());
            d.setVerificationStatus("PENDING_VERIFICATION");
            doctorRepo.save(d);
        }

        // Single-use expiring verification token (24h)
        String rawToken = jwtService.generateOpaqueToken();
        EmailVerificationToken evt = new EmailVerificationToken();
        evt.setUser(user);
        evt.setTokenHash(jwtService.hashToken(rawToken));
        evt.setExpiresAt(Instant.now().plus(Duration.ofHours(24)));
        emailTokenRepo.save(evt);

        String verifyUrl = frontendBaseUrl + "/verify-email?token=" + rawToken;
        emailService.sendTemplateEmail(
                user.getEmail(),
                "Verify your MediBridge email address",
                "notification",
                Map.of(
                        "heading", "Welcome to MediBridge, " + user.getFullName(),
                        "body", "Please verify your email address using the secure single-use link below. This link expires in 24 hours.",
                        "actionUrl", verifyUrl,
                        "actionLabel", "Verify Email"
                )
        );

        auditService.logAnonymous(email, "USER_REGISTERED", "USER", user.getId(), httpReq, Map.of("role", roleName));

        if (!emailService.isEnabled()) {
            return "Account created successfully in PostgreSQL. SMTP is currently disabled in .env — enable SMTP_ENABLED=true with valid credentials to send real verification emails (or verify via administrator review).";
        }
        return roleName.equals("DOCTOR")
                ? "Doctor application submitted. Please verify your email and upload credentials for administrator review."
                : "Account created! Please check your email for a verification link before signing in.";
    }

    @Transactional
    public void verifyEmail(String rawToken, HttpServletRequest req) {
        String hash = jwtService.hashToken(rawToken);
        EmailVerificationToken tok = emailTokenRepo.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.badRequest("Invalid or expired verification link."));
        if (tok.getUsedAt() != null || tok.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("This verification link has already been used or has expired.");
        }
        tok.setUsedAt(Instant.now());
        User user = tok.getUser();
        user.setEmailVerified(true);
        userRepo.save(user);
        emailTokenRepo.save(tok);
        auditService.logAnonymous(user.getEmail(), "EMAIL_VERIFIED", "USER", user.getId(), req, null);
    }

    @Transactional
    public AuthResponse login(LoginRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        String email = req.email().trim().toLowerCase();
        User user = userRepo.findByEmailIgnoreCase(email)
                .orElseThrow(() -> ApiException.unauthorized("Invalid email or password."));

        if (user.isSuspended() || !user.isEnabled()) {
            throw ApiException.forbidden("This account has been suspended or disabled.");
        }
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(Instant.now())) {
            throw ApiException.tooManyRequests("Too many failed attempts. Please try again later.");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= 5) {
                user.setLockedUntil(Instant.now().plus(Duration.ofMinutes(15)));
            }
            userRepo.save(user);
            auditService.logAnonymous(email, "LOGIN_FAILED", "USER", user.getId(), httpReq, Map.of("attempts", attempts));
            throw ApiException.unauthorized("Invalid email or password.");
        }
        if (!user.isEmailVerified() && emailService.isEnabled()) {
            throw ApiException.forbidden("Please verify your email address before signing in.");
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(Instant.now());
        userRepo.save(user);

        UserPrincipal principal = new UserPrincipal(user);
        String accessToken = jwtService.generateAccessToken(principal);
        issueRefreshCookie(user, UUID.randomUUID(), httpReq, httpRes);
        auditService.log(principal, "LOGIN_SUCCESS", "USER", user.getId(), httpReq, null);
        return new AuthResponse(accessToken, jwtService.getAccessExpirationSeconds(), toAuthUserDto(user));
    }

    @Transactional
    public AuthResponse refresh(String rawRefreshToken, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw ApiException.unauthorized("No active session.");
        }
        String hash = jwtService.hashToken(rawRefreshToken);
        RefreshToken existing = refreshRepo.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh session."));

        if (existing.getRevokedAt() != null) {
            // Reuse detection: revoke entire token family.
            refreshRepo.revokeFamily(existing.getFamilyId(), Instant.now());
            throw ApiException.unauthorized("Session compromised. Please sign in again.");
        }
        if (existing.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        User user = existing.getUser();
        if (user.isSuspended() || !user.isEnabled()) {
            throw ApiException.forbidden("Account suspended.");
        }

        existing.setRevokedAt(Instant.now());
        RefreshToken next = issueRefreshCookie(user, existing.getFamilyId(), httpReq, httpRes);
        existing.setReplacedById(next.getId());
        refreshRepo.save(existing);

        UserPrincipal principal = new UserPrincipal(user);
        String accessToken = jwtService.generateAccessToken(principal);
        return new AuthResponse(accessToken, jwtService.getAccessExpirationSeconds(), toAuthUserDto(user));
    }

    @Transactional
    public void logout(String rawRefreshToken, UserPrincipal actor, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            refreshRepo.findByTokenHash(jwtService.hashToken(rawRefreshToken)).ifPresent(rt -> {
                refreshRepo.revokeFamily(rt.getFamilyId(), Instant.now());
            });
        }
        clearRefreshCookie(httpRes);
        if (actor != null) auditService.log(actor, "LOGOUT", "USER", actor.getId(), httpReq, null);
    }

    @Transactional
    public void forgotPassword(String email, HttpServletRequest httpReq) {
        userRepo.findByEmailIgnoreCase(email.trim()).ifPresent(user -> {
            String raw = jwtService.generateOpaqueToken();
            PasswordResetToken prt = new PasswordResetToken();
            prt.setUser(user);
            prt.setTokenHash(jwtService.hashToken(raw));
            prt.setExpiresAt(Instant.now().plus(Duration.ofMinutes(30)));
            resetTokenRepo.save(prt);

            String url = frontendBaseUrl + "/reset-password?token=" + raw;
            emailService.sendTemplateEmail(
                    user.getEmail(),
                    "Reset your MediBridge password",
                    "notification",
                    Map.of(
                            "heading", "Password Reset Request",
                            "body", "Use the single-use link below to reset your password. This link expires in 30 minutes. If you did not request this, ignore this message.",
                            "actionUrl", url,
                            "actionLabel", "Reset Password"
                    )
            );
            auditService.logAnonymous(user.getEmail(), "PASSWORD_RESET_REQUESTED", "USER", user.getId(), httpReq, null);
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req, HttpServletRequest httpReq) {
        PasswordResetToken tok = resetTokenRepo.findByTokenHash(jwtService.hashToken(req.token()))
                .orElseThrow(() -> ApiException.badRequest("Invalid or expired reset link."));
        if (tok.getUsedAt() != null || tok.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("Reset link already used or expired.");
        }
        tok.setUsedAt(Instant.now());
        User user = tok.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        userRepo.save(user);
        resetTokenRepo.save(tok);
        refreshRepo.revokeAllForUser(user.getId(), Instant.now());
        auditService.logAnonymous(user.getEmail(), "PASSWORD_RESET_COMPLETED", "USER", user.getId(), httpReq, null);
    }

    public AuthUserDto toAuthUserDto(User user) {
        UUID patientId = patientRepo.findByUserId(user.getId()).map(PatientProfile::getId).orElse(null);
        Optional<DoctorProfile> doc = doctorRepo.findByUserId(user.getId());
        Set<String> roles = user.getRoles().stream().map(Role::getName).collect(Collectors.toSet());
        return new AuthUserDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getMobileNumber(),
                user.isEmailVerified(),
                user.isSuspended(),
                user.getTimezone(),
                roles,
                patientId,
                doc.map(DoctorProfile::getId).orElse(null),
                doc.map(DoctorProfile::getVerificationStatus).orElse(null)
        );
    }

    private RefreshToken issueRefreshCookie(User user, UUID familyId, HttpServletRequest req, HttpServletResponse res) {
        String raw = jwtService.generateOpaqueToken();
        RefreshToken rt = new RefreshToken();
        rt.setUser(user);
        rt.setTokenHash(jwtService.hashToken(raw));
        rt.setFamilyId(familyId);
        rt.setExpiresAt(Instant.now().plusSeconds(jwtService.getRefreshExpirationSeconds()));
        rt.setUserAgent(truncate(req.getHeader("User-Agent"), 250));
        rt.setIpAddress(clientIp(req));
        rt = refreshRepo.save(rt);

        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, raw)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/api/auth")
                .maxAge(jwtService.getRefreshExpirationSeconds())
                .build();
        res.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return rt;
    }

    private void clearRefreshCookie(HttpServletResponse res) {
        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/api/auth")
                .maxAge(0)
                .build();
        res.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private boolean isBlank(String s) { return s == null || s.isBlank(); }
    private String truncate(String s, int max) { return s == null ? null : (s.length() <= max ? s : s.substring(0, max)); }
    private String clientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        return fwd != null && !fwd.isBlank() ? fwd.split(",")[0].trim() : req.getRemoteAddr();
    }
}
