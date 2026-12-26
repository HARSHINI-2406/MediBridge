package in.medibridge.repository;

import in.medibridge.entity.E2eePublicKey;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface E2eePublicKeyRepository extends JpaRepository<E2eePublicKey, UUID> {
    List<E2eePublicKey> findByConsultationId(UUID consultationId);
    Optional<E2eePublicKey> findByConsultationIdAndUserId(UUID consultationId, UUID userId);
}
