package in.medibridge.notification;

import in.medibridge.dto.ApiResponse;
import in.medibridge.exception.ApiException;
import in.medibridge.repository.NotificationRepository;
import in.medibridge.security.UserPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationRepository repo;

    public NotificationController(NotificationRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> list(@AuthenticationPrincipal UserPrincipal p) {
        var list = repo.findTop50ByUserIdOrderByCreatedAtDesc(p.getId()).stream().map(n -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", n.getId());
            m.put("type", n.getType());
            m.put("title", n.getTitle());
            m.put("message", n.getMessage());
            m.put("link", n.getLink());
            m.put("read", n.isRead());
            m.put("createdAt", n.getCreatedAt());
            return m;
        }).toList();
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @PostMapping("/{id}/read")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> markRead(@AuthenticationPrincipal UserPrincipal p, @PathVariable UUID id) {
        var n = repo.findByIdAndUserId(id, p.getId()).orElseThrow(() -> ApiException.notFound("Notification not found."));
        n.setRead(true);
        repo.save(n);
        return ResponseEntity.ok(ApiResponse.ok("Marked read.", null));
    }
}
