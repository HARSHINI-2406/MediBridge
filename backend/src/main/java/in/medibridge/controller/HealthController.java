package in.medibridge.controller;

import in.medibridge.dto.ApiResponse;
import in.medibridge.email.EmailService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {
    private final JdbcTemplate jdbc;
    private final EmailService emailService;
    private final String jitsiDomain;

    public HealthController(
            JdbcTemplate jdbc,
            EmailService emailService,
            @Value("${medibridge.video.jitsi-domain:}") String jitsiDomain
    ) {
        this.jdbc = jdbc;
        this.emailService = emailService;
        this.jitsiDomain = jitsiDomain;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> health() {
        String dbStatus = "Unavailable";
        boolean up = false;
        try (var conn = jdbc.getDataSource() != null ? jdbc.getDataSource().getConnection() : null) {
            if (conn != null && conn.isValid(3)) {
                String product = conn.getMetaData().getDatabaseProductName();
                dbStatus = "H2".equalsIgnoreCase(product)
                        ? "H2 Local (PostgreSQL mode)"
                        : product + " Connected";
                up = true;
            }
        } catch (Exception ignored) {
            dbStatus = "Unavailable";
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("status", up ? "UP" : "DEGRADED");
        payload.put("service", "medibridge-backend");
        payload.put("database", dbStatus);
        payload.put("emailConfigured", emailService.isEnabled());
        payload.put("videoMode", jitsiDomain != null && !jitsiDomain.isBlank() ? "Jitsi + WebRTC" : "WebRTC (DTLS-SRTP)");
        payload.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(ApiResponse.ok(payload));
    }
}
