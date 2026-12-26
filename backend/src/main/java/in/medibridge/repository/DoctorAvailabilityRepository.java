package in.medibridge.repository;

import in.medibridge.entity.DoctorAvailability;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DoctorAvailabilityRepository extends JpaRepository<DoctorAvailability, UUID> {
    List<DoctorAvailability> findByDoctorIdOrderByDayOfWeekAscStartTimeAsc(UUID doctorId);
    Optional<DoctorAvailability> findByIdAndDoctorId(UUID id, UUID doctorId);
}
