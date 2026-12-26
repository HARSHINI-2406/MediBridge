package in.medibridge.repository;

import in.medibridge.entity.Prescription;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface PrescriptionRepository extends JpaRepository<Prescription, UUID> {
    List<Prescription> findByPatientIdOrderByPrescribedDateDesc(UUID patientId);
    List<Prescription> findByDoctorIdOrderByPrescribedDateDesc(UUID doctorId);
}
