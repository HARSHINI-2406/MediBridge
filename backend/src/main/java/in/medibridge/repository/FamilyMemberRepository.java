package in.medibridge.repository;

import in.medibridge.entity.FamilyMember;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FamilyMemberRepository extends JpaRepository<FamilyMember, UUID> {
    List<FamilyMember> findByPatientIdOrderByCreatedAtDesc(UUID patientId);
    Optional<FamilyMember> findByIdAndPatientId(UUID id, UUID patientId);
}
