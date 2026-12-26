package in.medibridge.repository;

import in.medibridge.entity.Consultation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface ConsultationRepository extends JpaRepository<Consultation, UUID> {
    Optional<Consultation> findByAppointmentId(UUID appointmentId);
    Optional<Consultation> findByRoomId(String roomId);
}
