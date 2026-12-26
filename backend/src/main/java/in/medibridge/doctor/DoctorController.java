package in.medibridge.doctor;

import in.medibridge.audit.AuditService;
import in.medibridge.dto.ApiResponse;
import in.medibridge.entity.DoctorAvailability;
import in.medibridge.entity.DoctorCredential;
import in.medibridge.entity.DoctorProfile;
import in.medibridge.exception.ApiException;
import in.medibridge.repository.DoctorAvailabilityRepository;
import in.medibridge.repository.DoctorCredentialRepository;
import in.medibridge.repository.DoctorProfileRepository;
import in.medibridge.security.UserPrincipal;
import in.medibridge.service.PrivateStorageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

@RestController
@RequestMapping("/api/doctors/me")
public class DoctorController {
    private final DoctorProfileRepository doctorRepo;
    private final DoctorCredentialRepository credRepo;
    private final DoctorAvailabilityRepository availRepo;
    private final PrivateStorageService storage;
    private final AuditService audit;

    public DoctorController(
            DoctorProfileRepository doctorRepo,
            DoctorCredentialRepository credRepo,
            DoctorAvailabilityRepository availRepo,
            PrivateStorageService storage,
            AuditService audit
    ) {
        this.doctorRepo = doctorRepo;
        this.credRepo = credRepo;
        this.availRepo = availRepo;
        this.storage = storage;
        this.audit = audit;
    }

    private DoctorProfile requireDoctor(UserPrincipal p) {
        return doctorRepo.findByUserId(p.getId()).orElseThrow(() -> ApiException.notFound("Doctor profile not found."));
    }

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<Map<String, Object>>> profile(@AuthenticationPrincipal UserPrincipal p) {
        return ResponseEntity.ok(ApiResponse.ok(PublicDoctorController.toPublicDto(requireDoctor(p))));
    }

    @PostMapping("/credentials")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> uploadCredential(
            @AuthenticationPrincipal UserPrincipal p,
            @RequestParam("file") MultipartFile file,
            @RequestParam("docType") String docType,
            HttpServletRequest req
    ) {
        DoctorProfile d = requireDoctor(p);
        PrivateStorageService.StoredFile stored = storage.storeEncrypted(file, "credentials/" + d.getId());
        DoctorCredential c = new DoctorCredential();
        c.setDoctor(d);
        c.setDocType(docType);
        c.setOriginalFilename(stored.originalFilename());
        c.setObjectKey(stored.objectKey());
        c.setMimeType(stored.mimeType());
        c.setSizeBytes(stored.sizeBytes());
        c.setSha256Checksum(stored.sha256Checksum());
        c.setEncrypted(true);
        c.setStatus("SUBMITTED");
        c = credRepo.save(c);

        if ("PENDING_VERIFICATION".equals(d.getVerificationStatus())) {
            d.setVerificationStatus("UNDER_REVIEW");
            doctorRepo.save(d);
        }
        audit.log(p, "DOCTOR_CREDENTIAL_UPLOADED", "DOCTOR_CREDENTIAL", c.getId(), req, Map.of("docType", docType));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Credential uploaded privately.", Map.of("id", c.getId(), "status", c.getStatus())));
    }

    @GetMapping("/availability")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listAvailability(@AuthenticationPrincipal UserPrincipal p) {
        DoctorProfile d = requireDoctor(p);
        List<Map<String, Object>> out = availRepo.findByDoctorIdOrderByDayOfWeekAscStartTimeAsc(d.getId()).stream().map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId());
            m.put("doctorId", d.getId());
            m.put("dayOfWeek", a.getDayOfWeek());
            m.put("specificDate", a.getSpecificDate());
            m.put("startTime", a.getStartTime().toString());
            m.put("endTime", a.getEndTime().toString());
            m.put("slotDurationMinutes", a.getSlotDurationMinutes());
            m.put("timezone", a.getTimezone());
            m.put("available", a.isAvailable());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(out));
    }

    public record AvailabilityRequest(Short dayOfWeek, LocalDate specificDate, LocalTime startTime, LocalTime endTime, Integer slotDurationMinutes, String timezone) {}

    @PostMapping("/availability")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> addAvailability(
            @AuthenticationPrincipal UserPrincipal p,
            @RequestBody AvailabilityRequest req
    ) {
        DoctorProfile d = requireDoctor(p);
        if (req.startTime() == null || req.endTime() == null || !req.endTime().isAfter(req.startTime())) {
            throw ApiException.badRequest("End time must be after start time.");
        }
        DoctorAvailability a = new DoctorAvailability();
        a.setDoctor(d);
        a.setDayOfWeek(req.dayOfWeek());
        a.setSpecificDate(req.specificDate());
        a.setStartTime(req.startTime());
        a.setEndTime(req.endTime());
        a.setSlotDurationMinutes(req.slotDurationMinutes() != null ? req.slotDurationMinutes() : 30);
        a.setTimezone(req.timezone() != null && !req.timezone().isBlank() ? req.timezone() : "Asia/Kolkata");
        a.setAvailable(true);
        a = availRepo.save(a);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", a.getId())));
    }

    @DeleteMapping("/availability/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> deleteAvailability(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id) {
        DoctorProfile d = requireDoctor(p);
        DoctorAvailability a = availRepo.findByIdAndDoctorId(id, d.getId())
                .orElseThrow(() -> ApiException.notFound("Availability rule not found."));
        availRepo.delete(a);
        return ResponseEntity.ok(ApiResponse.ok("Availability rule removed.", null));
    }
}
