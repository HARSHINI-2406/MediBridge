package in.medibridge.consultation;

import in.medibridge.audit.AuditService;
import in.medibridge.dto.ApiResponse;
import in.medibridge.entity.*;
import in.medibridge.exception.ApiException;
import in.medibridge.repository.*;
import in.medibridge.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/consultations")
public class ConsultationController {
    private final ConsultationRepository consultRepo;
    private final AppointmentRepository apptRepo;
    private final PrescriptionRepository rxRepo;
    private final E2eePublicKeyRepository e2eeKeyRepo;
    private final EncryptedMessageRepository encMsgRepo;
    private final UserRepository userRepo;
    private final AuditService audit;
    private final SimpMessagingTemplate messaging;
    private final String stunUrls;
    private final String turnUrl;
    private final String turnUser;
    private final String turnCred;
    private final String jitsiDomain;

    public ConsultationController(
            ConsultationRepository consultRepo,
            AppointmentRepository apptRepo,
            PrescriptionRepository rxRepo,
            E2eePublicKeyRepository e2eeKeyRepo,
            EncryptedMessageRepository encMsgRepo,
            UserRepository userRepo,
            AuditService audit,
            SimpMessagingTemplate messaging,
            @Value("${medibridge.video.stun-urls:stun:stun.l.google.com:19302}") String stunUrls,
            @Value("${medibridge.video.turn-url:}") String turnUrl,
            @Value("${medibridge.video.turn-username:}") String turnUser,
            @Value("${medibridge.video.turn-credential:}") String turnCred,
            @Value("${medibridge.video.jitsi-domain:}") String jitsiDomain
    ) {
        this.consultRepo = consultRepo;
        this.apptRepo = apptRepo;
        this.rxRepo = rxRepo;
        this.e2eeKeyRepo = e2eeKeyRepo;
        this.encMsgRepo = encMsgRepo;
        this.userRepo = userRepo;
        this.audit = audit;
        this.messaging = messaging;
        this.stunUrls = stunUrls;
        this.turnUrl = turnUrl;
        this.turnUser = turnUser;
        this.turnCred = turnCred;
        this.jitsiDomain = jitsiDomain;
    }

    private Consultation authorizeParticipant(UserPrincipal p, Consultation c) {
        Appointment a = c.getAppointment();
        boolean isPatient = a.getPatient().getUser().getId().equals(p.getId());
        boolean isDoctor = a.getDoctor().getUser().getId().equals(p.getId());
        if (!isPatient && !isDoctor) {
            throw ApiException.forbidden("Only the assigned patient and doctor may access this consultation room.");
        }
        return c;
    }

    @GetMapping("/room/{roomId}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getRoomAccess(@AuthenticationPrincipal UserPrincipal p, @PathVariable String roomId) {
        Consultation c = consultRepo.findByRoomId(roomId).orElseThrow(() -> ApiException.notFound("Consultation room not found."));
        authorizeParticipant(p, c);
        Appointment a = c.getAppointment();
        boolean isDoctor = a.getDoctor().getUser().getId().equals(p.getId());

        List<Map<String, Object>> ice = new ArrayList<>();
        for (String url : stunUrls.split(",")) {
            if (!url.isBlank()) ice.add(Map.of("urls", url.trim()));
        }
        if (turnUrl != null && !turnUrl.isBlank()) {
            Map<String, Object> turn = new LinkedHashMap<>();
            turn.put("urls", turnUrl.trim());
            turn.put("username", turnUser);
            turn.put("credential", turnCred);
            ice.add(turn);
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("consultationId", c.getId());
        m.put("appointmentId", a.getId());
        m.put("roomId", c.getRoomId());
        m.put("providerType", jitsiDomain != null && !jitsiDomain.isBlank() ? "JITSI" : "WEBRTC");
        m.put("jitsiDomain", jitsiDomain);
        m.put("iceServers", ice);
        m.put("participantRole", isDoctor ? "DOCTOR" : "PATIENT");
        m.put("patientName", a.getPatient().getUser().getFullName());
        m.put("doctorName", a.getDoctor().getUser().getFullName());
        m.put("doctorSpecialization", a.getDoctor().getSpecialization());
        m.put("appointmentStatus", a.getStatus());
        m.put("startTime", a.getStartTime());
        m.put("endTime", a.getEndTime());
        m.put("startedAt", c.getStartedAt());
        m.put("endedAt", c.getEndedAt());
        m.put("clinicalNotes", c.getClinicalNotes());
        m.put("diagnosis", c.getDiagnosis());
        m.put("recommendations", c.getRecommendations());
        m.put("followUpDate", c.getFollowUpDate());
        m.put("recordingEnabled", false);
        m.put("encryptionNotice", "WebRTC DTLS-SRTP encrypted media transport. Optional chat uses browser-side ECDH + AES-GCM.");
        return ResponseEntity.ok(ApiResponse.ok(m));
    }

    @PostMapping("/{consultationId}/start")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> start(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID consultationId, HttpServletRequest req) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        if (c.getStartedAt() == null) c.setStartedAt(Instant.now());
        Appointment a = c.getAppointment();
        if ("CONFIRMED".equals(a.getStatus())) {
            a.setStatus("IN_PROGRESS");
            apptRepo.save(a);
        }
        consultRepo.save(c);
        audit.log(p, "CONSULTATION_STARTED", "CONSULTATION", c.getId(), req, null);
        return ResponseEntity.ok(ApiResponse.ok("Started.", null));
    }

    @PostMapping("/{consultationId}/end")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> end(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID consultationId, HttpServletRequest req) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        c.setEndedAt(Instant.now());
        Appointment a = c.getAppointment();
        a.setStatus("COMPLETED");
        apptRepo.save(a);
        consultRepo.save(c);
        audit.log(p, "CONSULTATION_ENDED", "CONSULTATION", c.getId(), req, null);
        return ResponseEntity.ok(ApiResponse.ok("Ended.", null));
    }

    public record NotesReq(String clinicalNotes, String diagnosis, String recommendations, LocalDate followUpDate) {}

    @PutMapping("/{consultationId}/notes")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> saveNotes(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID consultationId, @RequestBody NotesReq req) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        if (!c.getAppointment().getDoctor().getUser().getId().equals(p.getId())) {
            throw ApiException.forbidden("Only the treating doctor can update clinical notes.");
        }
        c.setClinicalNotes(req.clinicalNotes());
        c.setDiagnosis(req.diagnosis());
        c.setRecommendations(req.recommendations());
        c.setFollowUpDate(req.followUpDate());
        consultRepo.save(c);
        return ResponseEntity.ok(ApiResponse.ok("Notes saved.", null));
    }

    public record PrescriptionReq(String diagnosis, List<Map<String, Object>> medications, String instructions, LocalDate followUpDate) {}

    @PostMapping("/{consultationId}/prescriptions")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> issuePrescription(
            @AuthenticationPrincipal UserPrincipal p,
            @PathVariable UUID consultationId,
            @RequestBody PrescriptionReq req,
            HttpServletRequest httpReq
    ) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        Appointment a = c.getAppointment();
        if (!a.getDoctor().getUser().getId().equals(p.getId())) {
            throw ApiException.forbidden("Only the treating doctor can issue prescriptions.");
        }
        Prescription rx = new Prescription();
        rx.setConsultation(c);
        rx.setPatient(a.getPatient());
        rx.setDoctor(a.getDoctor());
        rx.setDiagnosis(req.diagnosis());
        rx.setMedications(req.medications() != null ? req.medications() : List.of());
        rx.setInstructions(req.instructions());
        rx.setPrescribedDate(LocalDate.now());
        rx.setFollowUpDate(req.followUpDate());
        rx = rxRepo.save(rx);
        audit.log(p, "PRESCRIPTION_ISSUED", "PRESCRIPTION", rx.getId(), httpReq, null);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", rx.getId())));
    }

    public record E2eeKeyReq(String publicKeyJwk) {}
    public record EncMsgReq(String ciphertextB64, String ivB64) {}

    @PostMapping("/{consultationId}/e2ee-key")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> publishE2eeKey(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID consultationId, @RequestBody E2eeKeyReq req) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        User u = userRepo.findById(p.getId()).orElseThrow();
        E2eePublicKey key = e2eeKeyRepo.findByConsultationIdAndUserId(c.getId(), u.getId()).orElseGet(E2eePublicKey::new);
        key.setConsultation(c);
        key.setUser(u);
        key.setPublicKeyJwk(req.publicKeyJwk());
        e2eeKeyRepo.save(key);
        return ResponseEntity.ok(ApiResponse.ok("Public key stored.", null));
    }

    @GetMapping("/{consultationId}/e2ee-keys")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getE2eeKeys(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID consultationId) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        var keys = e2eeKeyRepo.findByConsultationId(c.getId()).stream()
                .filter(k -> !k.getUser().getId().equals(p.getId()))
                .map(k -> Map.<String, Object>of("userId", k.getUser().getId(), "publicKeyJwk", k.getPublicKeyJwk()))
                .toList();
        return ResponseEntity.ok(ApiResponse.ok(keys));
    }

    @PostMapping("/{consultationId}/messages")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> postEncryptedMessage(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID consultationId, @RequestBody EncMsgReq req) {
        Consultation c = authorizeParticipant(p, consultRepo.findById(consultationId).orElseThrow(() -> ApiException.notFound("Not found.")));
        User u = userRepo.findById(p.getId()).orElseThrow();
        EncryptedMessage em = new EncryptedMessage();
        em.setConsultation(c);
        em.setSender(u);
        em.setCiphertextB64(req.ciphertextB64());
        em.setIvB64(req.ivB64());
        em = encMsgRepo.save(em);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", em.getId())));
    }

    // Authenticated WebRTC Signaling Relay (never relays to unauthorized users)
    @MessageMapping("/consultation/{roomId}/signal")
    public void relaySignal(@DestinationVariable String roomId, Map<String, Object> payload, Principal principal) {
        if (!(principal instanceof Authentication auth) || !(auth.getPrincipal() instanceof UserPrincipal up)) {
            return;
        }
        consultRepo.findByRoomId(roomId).ifPresent(c -> {
            Appointment a = c.getAppointment();
            boolean allowed = a.getPatient().getUser().getId().equals(up.getId())
                    || a.getDoctor().getUser().getId().equals(up.getId());
            if (!allowed) return;
            Map<String, Object> enriched = new LinkedHashMap<>(payload);
            enriched.put("senderId", up.getId().toString());
            messaging.convertAndSend("/topic/consultation/" + roomId, enriched);
        });
    }
}
