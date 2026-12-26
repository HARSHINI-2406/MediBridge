package in.medibridge.repository;

import in.medibridge.entity.ConsentRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ConsentRecordRepository extends JpaRepository<ConsentRecord, UUID> {
    List<ConsentRecord> findByUserIdOrderByAcceptedAtDesc(UUID userId);
}
