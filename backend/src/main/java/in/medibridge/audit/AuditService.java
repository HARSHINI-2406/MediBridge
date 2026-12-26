package in.medibridge.audit;

import in.medibridge.entity.AuditLog;
import in.medibridge.repository.AuditLogRepository;
import in.medibridge.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

@Service
public class AuditService {
    private final AuditLogRepository repo;

    public AuditService(AuditLogRepository repo) {
        this.repo = repo;
    }

    public void log(UserPrincipal actor, String action, String entityType, UUID entityId, HttpServletRequest req, Map<String, Object> metadata) {
        AuditLog entry = new AuditLog();
        if (actor != null) {
            entry.setActorId(actor.getId());
            entry.setActorEmail(actor.getEmail());
            entry.setActorRole(String.join(",", actor.getRoleNames()));
        }
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        if (req != null) {
            String fwd = req.getHeader("X-Forwarded-For");
            entry.setIpAddress(fwd != null && !fwd.isBlank() ? fwd.split(",")[0].trim() : req.getRemoteAddr());
            entry.setUserAgent(truncate(req.getHeader("User-Agent"), 250));
        }
        entry.setMetadata(metadata);
        repo.save(entry);
    }

    public void logAnonymous(String email, String action, String entityType, UUID entityId, HttpServletRequest req, Map<String, Object> metadata) {
        AuditLog entry = new AuditLog();
        entry.setActorEmail(email);
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        if (req != null) {
            String fwd = req.getHeader("X-Forwarded-For");
            entry.setIpAddress(fwd != null && !fwd.isBlank() ? fwd.split(",")[0].trim() : req.getRemoteAddr());
            entry.setUserAgent(truncate(req.getHeader("User-Agent"), 250));
        }
        entry.setMetadata(metadata);
        repo.save(entry);
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
