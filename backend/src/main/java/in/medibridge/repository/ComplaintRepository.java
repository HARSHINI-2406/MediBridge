package in.medibridge.repository;

import in.medibridge.entity.Complaint;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ComplaintRepository extends JpaRepository<Complaint, UUID> {
    List<Complaint> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
}
