package in.medibridge.repository;

import in.medibridge.entity.EmailLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface EmailLogRepository extends JpaRepository<EmailLog, UUID> {
    List<EmailLog> findByStatusAndNextRetryAtBeforeOrderByCreatedAtAsc(String status, Instant before);
    long countByStatus(String status);
}
