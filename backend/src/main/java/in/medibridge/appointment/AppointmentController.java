package in.medibridge.appointment;

import in.medibridge.audit.AuditService;
import in.medibridge.dto.ApiResponse;
import in.medibridge.email.EmailService;
import in.medibridge.entity.*;
import in.medibridge.exception.ApiException;
import in.medibridge.notification.NotificationService;
import in.medibridge.repository.*;
import in.medibridge.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {
    private final AppointmentRepository apptRepo;
    private final ConsultationRepository consultRepo;
    private final PatientProfileRepository patientRepo;
    private final DoctorProfileRepository doctorRepo;
    private final FamilyMemberRepository familyRepo;
    private final NotificationService notifications;
    private final EmailService emailService;
    private final AuditService audit;

    public AppointmentController(
            AppointmentRepository apptRepo,
            ConsultationRepository consultRepo,
            PatientProfileRepository patientRepo,
            DoctorProfileRepository doctorRepo,
            FamilyMemberRepository familyRepo,
            NotificationService notifications,
            EmailService emailService,
            AuditService audit
    ) {
        this.apptRepo = apptRepo;
        this.consultRepo = consultRepo;
        this.patientRepo = patientRepo;
        this.doctorRepo = doctorRepo;
        this.familyRepo = familyRepo;
        this.notifications = notifications;
        this.emailService = emailService;
        this.audit = audit;
    }

    public record BookReq(UUID doctorId, UUID familyMemberId, String appointmentType, Instant startTime, Instant endTime, String reason) {}
    public record ReasonReq(String reason) {}

    @PostMapping
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> book(
            @AuthenticationPrincipal UserPrincipal p,
            @RequestBody BookReq req,
            HttpServletRequest httpReq
    ) {
        if (!p.hasRole("PATIENT")) throw ApiException.forbidden("Only patients can book appointments.");
        PatientProfile patient = patientRepo.findByUserId(p.getId()).orElseThrow(() -> ApiException.notFound("Patient profile missing."));
        DoctorProfile doctor = doctorRepo.findById(req.doctorId()).orElseThrow(() -> ApiException.notFound("Doctor not found."));
        if (!"APPROVED".equals(doctor.getVerificationStatus())) {
            throw ApiException.badRequest("Appointments can only be booked with administratively verified doctors.");
        }
        if (req.startTime() == null || req.endTime() == null || !req.endTime().isAfter(req.startTime())) {
            throw ApiException.badRequest("Invalid appointment time range.");
        }
        if (req.startTime().isBefore(Instant.now())) {
            throw ApiException.badRequest("Appointment time must be in the future.");
        }
        if (!apptRepo.findOverlappingForDoctor(doctor.getId(), req.startTime(), req.endTime()).isEmpty()) {
            throw ApiException.conflict("This slot has already been booked. Please select another time.");
        }

        Appointment a = new Appointment();
        a.setPatient(patient);
        a.setDoctor(doctor);
        if (req.familyMemberId() != null) {
            a.setFamilyMember(familyRepo.findByIdAndPatientId(req.familyMemberId(), patient.getId())
                    .orElseThrow(() -> ApiException.badRequest("Family member not found.")));
        }
        a.setAppointmentType(req.appointmentType() != null ? req.appointmentType() : "VIDEO");
        a.setStartTime(req.startTime());
        a.setEndTime(req.endTime());
        a.setStatus("PENDING");
        a.setReason(req.reason());
        a.setConsultationRoomId("mb-" + UUID.randomUUID().toString().replace("-", ""));
        a = apptRepo.save(a);

        Consultation c = new Consultation();
        c.setAppointment(a);
        c.setRoomId(a.getConsultationRoomId());
        c.setProviderType("WEBRTC");
        c.setRecordingEnabled(false);
        consultRepo.save(c);

        notifications.notify(doctor.getUser(), "APPOINTMENT_REQUEST", "New appointment request",
                patient.getUser().getFullName() + " requested an appointment.", "/doctor/appointments");
        emailService.sendTemplateEmail(patient.getUser().getEmail(), "MediBridge Appointment Request Received",
                "notification", Map.of("heading", "Appointment Request Submitted",
                        "body", "Your request with " + doctor.getUser().getFullName() + " has been submitted and is awaiting confirmation."));
        audit.log(p, "APPOINTMENT_BOOKED", "APPOINTMENT", a.getId(), httpReq, Map.of("doctorId", doctor.getId().toString()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Appointment booked.", toDto(a)));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> myAppointments(@AuthenticationPrincipal UserPrincipal p) {
        List<Appointment> list;
        if (p.hasRole("DOCTOR")) {
            DoctorProfile d = doctorRepo.findByUserId(p.getId()).orElseThrow();
            list = apptRepo.findByDoctorIdOrderByStartTimeDesc(d.getId());
        } else {
            PatientProfile pt = patientRepo.findByUserId(p.getId()).orElseThrow();
            list = apptRepo.findByPatientIdOrderByStartTimeDesc(pt.getId());
        }
        return ResponseEntity.ok(ApiResponse.ok(list.stream().map(this::toDto).toList()));
    }

    @PostMapping("/{id}/confirm")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> confirm(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id, HttpServletRequest req) {
        Appointment a = requireDoctorAppointment(p, id);
        a.setStatus("CONFIRMED");
        apptRepo.save(a);
        notifications.notify(a.getPatient().getUser(), "APPOINTMENT_CONFIRMED", "Appointment confirmed",
                a.getDoctor().getUser().getFullName() + " confirmed your appointment.", "/patient/appointments");
        audit.log(p, "APPOINTMENT_CONFIRMED", "APPOINTMENT", a.getId(), req, null);
        return ResponseEntity.ok(ApiResponse.ok(toDto(a)));
    }

    @PostMapping("/{id}/reject")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> reject(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id, @RequestBody(required = false) ReasonReq body, HttpServletRequest req) {
        Appointment a = requireDoctorAppointment(p, id);
        a.setStatus("REJECTED");
        a.setCancellationReason(body != null ? body.reason() : "Rejected by doctor");
        a.setCancelledBy(p.getId());
        apptRepo.save(a);
        notifications.notify(a.getPatient().getUser(), "APPOINTMENT_REJECTED", "Appointment declined",
                "Please choose another available time slot.", "/patient/appointments");
        audit.log(p, "APPOINTMENT_REJECTED", "APPOINTMENT", a.getId(), req, null);
        return ResponseEntity.ok(ApiResponse.ok(toDto(a)));
    }

    @PostMapping("/{id}/cancel")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> cancel(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id, @RequestBody(required = false) ReasonReq body, HttpServletRequest req) {
        Appointment a = apptRepo.findById(id).orElseThrow(() -> ApiException.notFound("Appointment not found."));
        boolean isPatient = a.getPatient().getUser().getId().equals(p.getId());
        boolean isDoctor = a.getDoctor().getUser().getId().equals(p.getId());
        if (!isPatient && !isDoctor && !p.hasRole("ADMIN")) throw ApiException.forbidden("Not authorized.");
        a.setStatus("CANCELLED");
        a.setCancellationReason(body != null ? body.reason() : "Cancelled");
        a.setCancelledBy(p.getId());
        apptRepo.save(a);
        User other = isPatient ? a.getDoctor().getUser() : a.getPatient().getUser();
        notifications.notify(other, "APPOINTMENT_CANCELLED", "Appointment cancelled", "An upcoming appointment was cancelled.", null);
        audit.log(p, "APPOINTMENT_CANCELLED", "APPOINTMENT", a.getId(), req, null);
        return ResponseEntity.ok(ApiResponse.ok(toDto(a)));
    }

    @PostMapping("/{id}/complete")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> complete(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id, HttpServletRequest req) {
        Appointment a = requireDoctorAppointment(p, id);
        a.setStatus("COMPLETED");
        apptRepo.save(a);
        audit.log(p, "APPOINTMENT_COMPLETED", "APPOINTMENT", a.getId(), req, null);
        return ResponseEntity.ok(ApiResponse.ok(toDto(a)));
    }

    private Appointment requireDoctorAppointment(UserPrincipal p, UUID id) {
        Appointment a = apptRepo.findById(id).orElseThrow(() -> ApiException.notFound("Appointment not found."));
        if (!a.getDoctor().getUser().getId().equals(p.getId()) && !p.hasRole("ADMIN")) {
            throw ApiException.forbidden("Only the assigned doctor can manage this appointment.");
        }
        return a;
    }

    private Map<String, Object> toDto(Appointment a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("patientId", a.getPatient().getId());
        m.put("patientName", a.getPatient().getUser().getFullName());
        m.put("doctorId", a.getDoctor().getId());
        m.put("doctorName", a.getDoctor().getUser().getFullName());
        m.put("doctorSpecialization", a.getDoctor().getSpecialization());
        m.put("familyMemberId", a.getFamilyMember() != null ? a.getFamilyMember().getId() : null);
        m.put("familyMemberName", a.getFamilyMember() != null ? a.getFamilyMember().getFullName() : null);
        m.put("appointmentType", a.getAppointmentType());
        m.put("startTime", a.getStartTime());
        m.put("endTime", a.getEndTime());
        m.put("status", a.getStatus());
        m.put("reason", a.getReason());
        m.put("cancellationReason", a.getCancellationReason());
        m.put("consultationRoomId", a.getConsultationRoomId());
        m.put("createdAt", a.getCreatedAt());
        return m;
    }
}
