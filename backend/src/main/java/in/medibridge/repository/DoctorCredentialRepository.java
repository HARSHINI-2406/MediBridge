package in.medibridge.repository;

import in.medibridge.entity.DoctorCredential;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface DoctorCredentialRepository extends JpaRepository<DoctorCredential, UUID> {
    List<DoctorCredential> findByDoctorIdOrderByCreatedAtDesc(UUID doctorId);
}
