package in.medibridge.repository;

import in.medibridge.entity.EncryptedMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EncryptedMessageRepository extends JpaRepository<EncryptedMessage, UUID> {
    List<EncryptedMessage> findByConsultationIdOrderByCreatedAtAsc(UUID consultationId);
}
