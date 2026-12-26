package in.medibridge.notification;

import in.medibridge.entity.Notification;
import in.medibridge.entity.User;
import in.medibridge.repository.NotificationRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class NotificationService {
    private final NotificationRepository repo;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationService(NotificationRepository repo, SimpMessagingTemplate messagingTemplate) {
        this.repo = repo;
        this.messagingTemplate = messagingTemplate;
    }

    public Notification notify(User recipient, String type, String title, String message, String link) {
        Notification n = new Notification();
        n.setUser(recipient);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        n.setLink(link);
        n = repo.save(n);

        try {
            messagingTemplate.convertAndSendToUser(
                    recipient.getEmail(),
                    "/queue/notifications",
                    Map.of(
                            "id", n.getId().toString(),
                            "type", n.getType(),
                            "title", n.getTitle(),
                            "message", n.getMessage(),
                            "link", n.getLink() != null ? n.getLink() : "",
                            "createdAt", n.getCreatedAt().toString()
                    )
            );
        } catch (Exception ignored) {
            // Persisted in DB even if user has no active WebSocket session.
        }
        return n;
    }
}
