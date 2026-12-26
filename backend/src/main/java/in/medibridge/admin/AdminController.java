package in.medibridge.admin;

import in.medibridge.audit.AuditService;
import in.medibridge.doctor.PublicDoctorController;
import in.medibridge.dto.ApiResponse;
import in.medibridge.email.EmailService;
import in.medibridge.entity.*;
import in.medibridge.exception.ApiException;
import in.medibridge.notification.NotificationService;
import in.medibridge.repository.*;
import in.medibridge.security.UserPrincipal;
import in.medibridge.service.PrivateStorageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {
    private final UserRepository userRepo;
    private final DoctorProfileRepository doctorRepo;
    private final DoctorCredentialRepository credRepo;
    private final AppointmentRepository apptRepo;
    private final ComplaintRepository complaintRepo;
    private final EmailLogRepository emailLogRepo;
    private final AuditLogRepository auditRepo;
    private final PrivateStorageService storage;
    private final EmailService emailService;
    private final NotificationService notifications;
    private final AuditService audit;

    public AdminController(
            UserRepository userRepo,
            DoctorProfileRepository doctorRepo,
            DoctorCredentialRepository credRepo,
            AppointmentRepository apptRepo,
            ComplaintRepository complaintRepo,
            EmailLogRepository emailLogRepo,
            AuditLogRepository auditRepo,
            PrivateStorageService storage,
            EmailService emailService,
            NotificationService notifications,
            AuditService audit
    ) {
        this.userRepo = userRepo;
        this.doctorRepo = doctorRepo;
        this.credRepo = credRepo;
        this.apptRepo = apptRepo;
        this.complaintRepo = complaintRepo;
        this.emailLogRepo = emailLogRepo;
        this.auditRepo = auditRepo;
        this.storage = storage;
        this.emailService = emailService;
        this.notifications = notifications;
        this.audit = audit;
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<Map<String, Object>>> overview() {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (Object[] row : apptRepo.countGroupedByStatus()) {
            byStatus.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("totalUsers", userRepo.count());
        m.put("totalPatients", userRepo.countUsersByRole("PATIENT"));
        m.put("totalDoctors", doctorRepo.count());
        m.put("approvedDoctors", doctorRepo.countByVerificationStatus("APPROVED"));
        m.put("pendingDoctors", doctorRepo.countByVerificationStatus("PENDING_VERIFICATION") + doctorRepo.countByVerificationStatus("UNDER_REVIEW"));
        m.put("totalAppointments", apptRepo.count());
        m.put("openComplaints", complaintRepo.countByStatus("OPEN"));
        m.put("emailFailedCount", emailLogRepo.countByStatus("FAILED"));
        m.put("appointmentsByStatus", byStatus);
        m.put("emailEnabled", emailService.isEnabled());
        return ResponseEntity.ok(ApiResponse.ok(m));
    }

    @GetMapping("/doctors")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listDoctors() {
        var list = doctorRepo.findAllByOrderByCreatedAtDesc().stream().map(PublicDoctorController::toPublicDto).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @GetMapping("/doctors/{doctorId}/credentials")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listDoctorCredentials(@PathVariable UUID doctorId) {
        var list = credRepo.findByDoctorIdOrderByCreatedAtDesc(doctorId).stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("docType", c.getDocType());
            m.put("originalFilename", c.getOriginalFilename());
            m.put("mimeType", c.getMimeType());
            m.put("sizeBytes", c.getSizeBytes());
            m.put("status", c.getStatus());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @GetMapping("/credentials/{credentialId}/download")
    public ResponseEntity<byte[]> downloadCredential(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID credentialId, HttpServletRequest req) {
        DoctorCredential c = credRepo.findById(credentialId).orElseThrow(() -> ApiException.notFound("Credential not found."));
        byte[] bytes = storage.loadDecrypted(c.getObjectKey());
        audit.log(p, "ADMIN_CREDENTIAL_VIEWED", "DOCTOR_CREDENTIAL", c.getId(), req, null);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(c.getMimeType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + c.getOriginalFilename() + "\"")
                .body(bytes);
    }

    public record VerifyReq(String status, String reason) {}

    @PostMapping("/doctors/{doctorId}/verify")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> verifyDoctor(
            @AuthenticationPrincipal UserPrincipal p,
            @PathVariable UUID doctorId,
            @RequestBody VerifyReq req,
            HttpServletRequest httpReq
    ) {
        DoctorProfile d = doctorRepo.findById(doctorId).orElseThrow(() -> ApiException.notFound("Doctor not found."));
        if (!List.of("APPROVED", "REJECTED", "SUSPENDED").contains(req.status())) {
            throw ApiException.badRequest("Invalid verification decision.");
        }
        d.setVerificationStatus(req.status());
        d.setRejectionReason(req.reason());
        if ("APPROVED".equals(req.status())) {
            d.setVerifiedAt(Instant.now());
            d.setVerifiedBy(p.getId());
        }
        doctorRepo.save(d);
        notifications.notify(d.getUser(), "VERIFICATION_UPDATE",
                "Verification status: " + req.status(),
                "Your doctor profile verification status was updated by an administrator.", "/doctor");
        audit.log(p, "DOCTOR_VERIFICATION_" + req.status(), "DOCTOR_PROFILE", d.getId(), httpReq, Map.of("reason", req.reason() != null ? req.reason() : ""));
        return ResponseEntity.ok(ApiResponse.ok("Verification updated.", null));
    }

    @GetMapping("/users")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listUsers() {
        var list = userRepo.findAll().stream().map(u -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId());
            m.put("fullName", u.getFullName());
            m.put("email", u.getEmail());
            m.put("roles", u.getRoles().stream().map(Role::getName).toList());
            m.put("suspended", u.isSuspended());
            m.put("emailVerified", u.isEmailVerified());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    public record SuspendReq(boolean suspended, String reason) {}

    @PostMapping("/users/{userId}/suspend")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> suspendUser(
            @AuthenticationPrincipal UserPrincipal p,
            @PathVariable UUID userId,
            @RequestBody SuspendReq req,
            HttpServletRequest httpReq
    ) {
        User u = userRepo.findById(userId).orElseThrow(() -> ApiException.notFound("User not found."));
        u.setSuspended(req.suspended());
        u.setSuspensionReason(req.reason());
        userRepo.save(u);
        audit.log(p, req.suspended() ? "USER_SUSPENDED" : "USER_RESTORED", "USER", u.getId(), httpReq, null);
        return ResponseEntity.ok(ApiResponse.ok("Account updated.", null));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> auditLogs() {
        var page = auditRepo.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 100));
        var list = page.getContent().stream().map(l -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", l.getId());
            m.put("actorEmail", l.getActorEmail());
            m.put("action", l.getAction());
            m.put("entityType", l.getEntityType());
            m.put("ipAddress", l.getIpAddress());
            m.put("createdAt", l.getCreatedAt());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }
}
