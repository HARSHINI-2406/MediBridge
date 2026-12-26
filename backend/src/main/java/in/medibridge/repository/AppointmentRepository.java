package in.medibridge.repository;

import in.medibridge.entity.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppointmentRepository extends JpaRepository<Appointment, UUID> {
    List<Appointment> findByPatientIdOrderByStartTimeDesc(UUID patientId);
    List<Appointment> findByDoctorIdOrderByStartTimeDesc(UUID doctorId);
    Optional<Appointment> findByConsultationRoomId(String roomId);
    boolean existsByPatientIdAndDoctorId(UUID patientId, UUID doctorId);

    @Query("""
            SELECT a FROM Appointment a
            WHERE a.doctor.id = :doctorId
              AND a.status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS')
              AND a.startTime < :endTime
              AND a.endTime > :startTime
            """)
    List<Appointment> findOverlappingForDoctor(
            @Param("doctorId") UUID doctorId,
            @Param("startTime") Instant startTime,
            @Param("endTime") Instant endTime
    );

    @Query("SELECT a.status, COUNT(a) FROM Appointment a GROUP BY a.status")
    List<Object[]> countGroupedByStatus();
}
