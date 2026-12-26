package in.medibridge.doctor;

import in.medibridge.dto.ApiResponse;
import in.medibridge.entity.Appointment;
import in.medibridge.entity.DoctorAvailability;
import in.medibridge.entity.DoctorProfile;
import in.medibridge.exception.ApiException;
import in.medibridge.repository.AppointmentRepository;
import in.medibridge.repository.DoctorAvailabilityRepository;
import in.medibridge.repository.DoctorProfileRepository;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/public/doctors")
public class PublicDoctorController {
    private final DoctorProfileRepository doctorRepo;
    private final DoctorAvailabilityRepository availRepo;
    private final AppointmentRepository apptRepo;

    public PublicDoctorController(
            DoctorProfileRepository doctorRepo,
            DoctorAvailabilityRepository availRepo,
            AppointmentRepository apptRepo
    ) {
        this.doctorRepo = doctorRepo;
        this.availRepo = availRepo;
        this.apptRepo = apptRepo;
    }

    public static Map<String, Object> toPublicDto(DoctorProfile d) {
        List<String> langs = d.getLanguagesCsv() == null || d.getLanguagesCsv().isBlank()
                ? List.of()
                : Arrays.stream(d.getLanguagesCsv().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("userId", d.getUser().getId());
        m.put("fullName", d.getUser().getFullName());
        m.put("specialization", d.getSpecialization());
        m.put("qualifications", d.getQualifications());
        m.put("registrationNumber", d.getRegistrationNumber());
        m.put("registrationAuthority", d.getRegistrationAuthority());
        m.put("experienceYears", d.getExperienceYears());
        m.put("languages", langs);
        m.put("consultationFee", d.getConsultationFee());
        m.put("currency", d.getCurrency());
        m.put("clinicAffiliation", d.getClinicAffiliation());
        m.put("location", d.getLocation());
        m.put("bio", d.getBio());
        m.put("verificationStatus", d.getVerificationStatus());
        m.put("verifiedAt", d.getVerifiedAt());
        m.put("hasPhoto", d.getPhotoObjectKey() != null && !d.getPhotoObjectKey().isBlank());
        m.put("acceptingAppointments", d.isAcceptingAppointments());
        return m;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String specialization,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) BigDecimal maxFee
    ) {
        List<Map<String, Object>> result = doctorRepo
                .searchApproved(q, specialization, language, location, maxFee)
                .stream().map(PublicDoctorController::toPublicDto).toList();
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @GetMapping("/{doctorId}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getById(@PathVariable UUID doctorId) {
        DoctorProfile d = doctorRepo.findById(doctorId)
                .orElseThrow(() -> ApiException.notFound("Doctor profile not found."));
        if (!"APPROVED".equals(d.getVerificationStatus()) || d.getUser().isSuspended()) {
            throw ApiException.notFound("Doctor profile is not publicly available.");
        }
        return ResponseEntity.ok(ApiResponse.ok(toPublicDto(d)));
    }

    @GetMapping("/{doctorId}/slots")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getSlots(
            @PathVariable UUID doctorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        DoctorProfile d = doctorRepo.findById(doctorId)
                .orElseThrow(() -> ApiException.notFound("Doctor not found."));
        if (!"APPROVED".equals(d.getVerificationStatus()) || !d.isAcceptingAppointments()) {
            return ResponseEntity.ok(ApiResponse.ok(List.of()));
        }

        List<DoctorAvailability> rules = availRepo.findByDoctorIdOrderByDayOfWeekAscStartTimeAsc(doctorId);
        int isoDow = date.getDayOfWeek().getValue();
        List<DoctorAvailability> matching = rules.stream()
                .filter(DoctorAvailability::isAvailable)
                .filter(r -> (r.getSpecificDate() != null && r.getSpecificDate().equals(date))
                        || (r.getSpecificDate() == null && r.getDayOfWeek() != null && r.getDayOfWeek() == isoDow))
                .toList();

        Instant dayStart = date.atStartOfDay(ZoneOffset.UTC).minusDays(1).toInstant();
        Instant dayEnd = date.plusDays(2).atStartOfDay(ZoneOffset.UTC).toInstant();
        List<Appointment> existing = apptRepo.findOverlappingForDoctor(doctorId, dayStart, dayEnd);
        Instant now = Instant.now();

        List<Map<String, Object>> slots = new ArrayList<>();
        for (DoctorAvailability r : matching) {
            ZoneId zone = ZoneId.of(r.getTimezone() != null ? r.getTimezone() : "Asia/Kolkata");
            LocalTime cur = r.getStartTime();
            while (!cur.plusMinutes(r.getSlotDurationMinutes()).isAfter(r.getEndTime())) {
                LocalTime slotEnd = cur.plusMinutes(r.getSlotDurationMinutes());
                Instant sInst = ZonedDateTime.of(date, cur, zone).toInstant();
                Instant eInst = ZonedDateTime.of(date, slotEnd, zone).toInstant();
                boolean booked = existing.stream().anyMatch(a -> a.getStartTime().isBefore(eInst) && a.getEndTime().isAfter(sInst));
                boolean isFuture = sInst.isAfter(now);
                Map<String, Object> slot = new LinkedHashMap<>();
                slot.put("startTime", sInst.toString());
                slot.put("endTime", eInst.toString());
                slot.put("timezone", zone.getId());
                slot.put("available", isFuture && !booked);
                slots.add(slot);
                cur = slotEnd;
            }
        }
        slots.sort(Comparator.comparing(m -> m.get("startTime").toString()));
        return ResponseEntity.ok(ApiResponse.ok(slots));
    }
}
