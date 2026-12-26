package in.medibridge.patient;

import in.medibridge.audit.AuditService;
import in.medibridge.dto.ApiResponse;
import in.medibridge.entity.*;
import in.medibridge.exception.ApiException;
import in.medibridge.repository.*;
import in.medibridge.security.UserPrincipal;
import in.medibridge.service.PrivateStorageService;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfWriter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.util.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class PatientController {
    private final PatientProfileRepository patientRepo;
    private final DoctorProfileRepository doctorRepo;
    private final AppointmentRepository apptRepo;
    private final FamilyMemberRepository familyRepo;
    private final MedicalRecordRepository recordRepo;
    private final PrescriptionRepository prescriptionRepo;
    private final UserRepository userRepo;
    private final PrivateStorageService storage;
    private final AuditService audit;

    public PatientController(
            PatientProfileRepository patientRepo,
            DoctorProfileRepository doctorRepo,
            AppointmentRepository apptRepo,
            FamilyMemberRepository familyRepo,
            MedicalRecordRepository recordRepo,
            PrescriptionRepository prescriptionRepo,
            UserRepository userRepo,
            PrivateStorageService storage,
            AuditService audit
    ) {
        this.patientRepo = patientRepo;
        this.doctorRepo = doctorRepo;
        this.apptRepo = apptRepo;
        this.familyRepo = familyRepo;
        this.recordRepo = recordRepo;
        this.prescriptionRepo = prescriptionRepo;
        this.userRepo = userRepo;
        this.storage = storage;
        this.audit = audit;
    }

    private PatientProfile requirePatient(UserPrincipal p) {
        return patientRepo.findByUserId(p.getId()).orElseThrow(() -> ApiException.notFound("Patient profile not found."));
    }

    @GetMapping("/patients/me/profile")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getProfile(@AuthenticationPrincipal UserPrincipal p) {
        PatientProfile pp = requirePatient(p);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", pp.getId());
        m.put("userId", pp.getUser().getId());
        m.put("fullName", pp.getUser().getFullName());
        m.put("email", pp.getUser().getEmail());
        m.put("mobileNumber", pp.getUser().getMobileNumber());
        m.put("timezone", pp.getUser().getTimezone());
        m.put("dateOfBirth", pp.getDateOfBirth());
        m.put("gender", pp.getGender());
        m.put("bloodGroup", pp.getBloodGroup());
        m.put("location", pp.getLocation());
        m.put("allergies", pp.getAllergies());
        m.put("existingMedications", pp.getExistingMedications());
        m.put("medicalHistory", pp.getMedicalHistory());
        m.put("emergencyContactName", pp.getEmergencyContactName());
        m.put("emergencyContactPhone", pp.getEmergencyContactPhone());
        return ResponseEntity.ok(ApiResponse.ok(m));
    }

    public record UpdateProfileReq(LocalDate dateOfBirth, String gender, String bloodGroup, String location,
                                   String allergies, String existingMedications, String medicalHistory,
                                   String emergencyContactName, String emergencyContactPhone) {}

    @PutMapping("/patients/me/profile")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> updateProfile(@AuthenticationPrincipal UserPrincipal p, @RequestBody UpdateProfileReq req) {
        PatientProfile pp = requirePatient(p);
        pp.setDateOfBirth(req.dateOfBirth());
        pp.setGender(req.gender());
        pp.setBloodGroup(req.bloodGroup());
        pp.setLocation(req.location());
        pp.setAllergies(req.allergies());
        pp.setExistingMedications(req.existingMedications());
        pp.setMedicalHistory(req.medicalHistory());
        pp.setEmergencyContactName(req.emergencyContactName());
        pp.setEmergencyContactPhone(req.emergencyContactPhone());
        patientRepo.save(pp);
        return ResponseEntity.ok(ApiResponse.ok("Profile updated.", null));
    }

    @GetMapping("/patients/me/family")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listFamily(@AuthenticationPrincipal UserPrincipal p) {
        PatientProfile pp = requirePatient(p);
        var list = familyRepo.findByPatientIdOrderByCreatedAtDesc(pp.getId()).stream().map(fm -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", fm.getId());
            m.put("fullName", fm.getFullName());
            m.put("relationship", fm.getRelationship());
            m.put("dateOfBirth", fm.getDateOfBirth());
            m.put("gender", fm.getGender());
            m.put("bloodGroup", fm.getBloodGroup());
            m.put("allergies", fm.getAllergies());
            m.put("authorizedForCare", fm.isAuthorizedForCare());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    public record FamilyReq(String fullName, String relationship, LocalDate dateOfBirth, String gender, String bloodGroup, String allergies, Boolean authorizedForCare) {}

    @PostMapping("/patients/me/family")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> addFamily(@AuthenticationPrincipal UserPrincipal p, @RequestBody FamilyReq req) {
        PatientProfile pp = requirePatient(p);
        FamilyMember fm = new FamilyMember();
        fm.setPatient(pp);
        fm.setFullName(req.fullName());
        fm.setRelationship(req.relationship());
        fm.setDateOfBirth(req.dateOfBirth());
        fm.setGender(req.gender());
        fm.setBloodGroup(req.bloodGroup());
        fm.setAllergies(req.allergies());
        fm.setAuthorizedForCare(req.authorizedForCare() == null || req.authorizedForCare());
        fm = familyRepo.save(fm);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", fm.getId())));
    }

    @DeleteMapping("/patients/me/family/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> deleteFamily(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id) {
        PatientProfile pp = requirePatient(p);
        FamilyMember fm = familyRepo.findByIdAndPatientId(id, pp.getId()).orElseThrow(() -> ApiException.notFound("Family member not found."));
        familyRepo.delete(fm);
        return ResponseEntity.ok(ApiResponse.ok("Removed.", null));
    }

    @GetMapping("/patients/me/records")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listRecords(@AuthenticationPrincipal UserPrincipal p) {
        PatientProfile pp = requirePatient(p);
        var list = recordRepo.findByPatientIdOrderByCreatedAtDesc(pp.getId()).stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("patientId", pp.getId());
            m.put("consultationId", r.getConsultation() != null ? r.getConsultation().getId() : null);
            m.put("uploadedByName", r.getUploadedBy().getFullName());
            m.put("recordType", r.getRecordType());
            m.put("title", r.getTitle());
            m.put("description", r.getDescription());
            m.put("originalFilename", r.getOriginalFilename());
            m.put("mimeType", r.getMimeType());
            m.put("sizeBytes", r.getSizeBytes());
            m.put("encrypted", r.isEncrypted());
            m.put("scanStatus", r.getScanStatus());
            m.put("createdAt", r.getCreatedAt());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @PostMapping("/patients/me/records")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> uploadRecord(
            @AuthenticationPrincipal UserPrincipal p,
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam("recordType") String recordType,
            @RequestParam(value = "description", required = false) String description,
            HttpServletRequest req
    ) {
        PatientProfile pp = requirePatient(p);
        User uploader = userRepo.findById(p.getId()).orElseThrow();
        PrivateStorageService.StoredFile stored = storage.storeEncrypted(file, "records/" + pp.getId());
        MedicalRecord r = new MedicalRecord();
        r.setPatient(pp);
        r.setUploadedBy(uploader);
        r.setTitle(title);
        r.setRecordType(recordType);
        r.setDescription(description);
        r.setOriginalFilename(stored.originalFilename());
        r.setObjectKey(stored.objectKey());
        r.setMimeType(stored.mimeType());
        r.setSizeBytes(stored.sizeBytes());
        r.setSha256Checksum(stored.sha256Checksum());
        r.setEncrypted(true);
        r.setScanStatus("PENDING_SCAN");
        r = recordRepo.save(r);
        audit.log(p, "MEDICAL_RECORD_UPLOADED", "MEDICAL_RECORD", r.getId(), req, Map.of("recordType", recordType));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", r.getId())));
    }

    @GetMapping("/records/{recordId}/download")
    public ResponseEntity<byte[]> downloadRecord(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID recordId, HttpServletRequest req) {
        MedicalRecord r = recordRepo.findById(recordId).orElseThrow(() -> ApiException.notFound("Record not found."));
        boolean authorized = r.getPatient().getUser().getId().equals(p.getId()) || p.hasRole("ADMIN");
        if (!authorized && p.hasRole("DOCTOR")) {
            authorized = doctorRepo.findByUserId(p.getId())
                    .map(d -> apptRepo.existsByPatientIdAndDoctorId(r.getPatient().getId(), d.getId()))
                    .orElse(false);
        }
        if (!authorized) throw ApiException.forbidden("Not authorized to access this medical record.");
        byte[] bytes = storage.loadDecrypted(r.getObjectKey());
        audit.log(p, "MEDICAL_RECORD_DOWNLOADED", "MEDICAL_RECORD", r.getId(), req, null);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(r.getMimeType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + r.getOriginalFilename() + "\"")
                .body(bytes);
    }

    @GetMapping("/patients/me/prescriptions")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listPrescriptions(@AuthenticationPrincipal UserPrincipal p) {
        PatientProfile pp = requirePatient(p);
        var list = prescriptionRepo.findByPatientIdOrderByPrescribedDateDesc(pp.getId()).stream().map(rx -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rx.getId());
            m.put("consultationId", rx.getConsultation().getId());
            m.put("patientId", pp.getId());
            m.put("patientName", pp.getUser().getFullName());
            m.put("doctorId", rx.getDoctor().getId());
            m.put("doctorName", rx.getDoctor().getUser().getFullName());
            m.put("doctorRegistrationNumber", rx.getDoctor().getRegistrationNumber());
            m.put("doctorSpecialization", rx.getDoctor().getSpecialization());
            m.put("diagnosis", rx.getDiagnosis());
            m.put("medications", rx.getMedications());
            m.put("instructions", rx.getInstructions());
            m.put("prescribedDate", rx.getPrescribedDate());
            m.put("followUpDate", rx.getFollowUpDate());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @GetMapping("/prescriptions/{prescriptionId}/pdf")
    public ResponseEntity<byte[]> prescriptionPdf(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID prescriptionId) {
        Prescription rx = prescriptionRepo.findById(prescriptionId).orElseThrow(() -> ApiException.notFound("Prescription not found."));
        boolean authorized = rx.getPatient().getUser().getId().equals(p.getId())
                || rx.getDoctor().getUser().getId().equals(p.getId())
                || p.hasRole("ADMIN");
        if (!authorized) throw ApiException.forbidden("Not authorized to access this prescription.");

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document();
            PdfWriter.getInstance(doc, out);
            doc.open();
            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18);
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 11);
            doc.add(new Paragraph("MediBridge — Digital Prescription", titleFont));
            doc.add(new Paragraph("Care Without Distance", bodyFont));
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Doctor: " + rx.getDoctor().getUser().getFullName() + " (" + rx.getDoctor().getSpecialization() + ")", bodyFont));
            doc.add(new Paragraph("Registration No: " + rx.getDoctor().getRegistrationNumber(), bodyFont));
            doc.add(new Paragraph("Patient: " + rx.getPatient().getUser().getFullName(), bodyFont));
            doc.add(new Paragraph("Date: " + rx.getPrescribedDate(), bodyFont));
            if (rx.getDiagnosis() != null) doc.add(new Paragraph("Diagnosis: " + rx.getDiagnosis(), bodyFont));
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Medications:", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12)));
            for (Map<String, Object> med : rx.getMedications()) {
                doc.add(new Paragraph("- " + med.get("name") + " | " + med.get("dosage") + " | " + med.get("frequency") + " | " + med.get("duration"), bodyFont));
            }
            if (rx.getInstructions() != null) {
                doc.add(new Paragraph(" "));
                doc.add(new Paragraph("Instructions: " + rx.getInstructions(), bodyFont));
            }
            if (rx.getFollowUpDate() != null) {
                doc.add(new Paragraph("Follow-up Date: " + rx.getFollowUpDate(), bodyFont));
            }
            doc.close();
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"prescription-" + rx.getId() + ".pdf\"")
                    .body(out.toByteArray());
        } catch (Exception e) {
            throw ApiException.conflict("Unable to render prescription PDF.");
        }
    }
}
