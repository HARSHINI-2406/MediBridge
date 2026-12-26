package in.medibridge.repository;

import in.medibridge.entity.DoctorProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DoctorProfileRepository extends JpaRepository<DoctorProfile, UUID> {
    Optional<DoctorProfile> findByUserId(UUID userId);
    boolean existsByRegistrationNumberIgnoreCase(String registrationNumber);
    long countByVerificationStatus(String status);
    List<DoctorProfile> findAllByOrderByCreatedAtDesc();

    @Query("""
            SELECT d FROM DoctorProfile d
            JOIN d.user u
            WHERE d.verificationStatus = 'APPROVED'
              AND u.suspended = false
              AND u.enabled = true
              AND (:q IS NULL OR :q = '' OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :q, '%')) OR LOWER(d.specialization) LIKE LOWER(CONCAT('%', :q, '%')))
              AND (:specialization IS NULL OR :specialization = '' OR LOWER(d.specialization) LIKE LOWER(CONCAT('%', :specialization, '%')))
              AND (:language IS NULL OR :language = '' OR LOWER(d.languagesCsv) LIKE LOWER(CONCAT('%', :language, '%')))
              AND (:location IS NULL OR :location = '' OR LOWER(COALESCE(d.location, '')) LIKE LOWER(CONCAT('%', :location, '%')))
              AND (:maxFee IS NULL OR d.consultationFee <= :maxFee)
            ORDER BY u.fullName ASC
            """)
    List<DoctorProfile> searchApproved(
            @Param("q") String q,
            @Param("specialization") String specialization,
            @Param("language") String language,
            @Param("location") String location,
            @Param("maxFee") BigDecimal maxFee
    );
}
