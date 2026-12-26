package in.medibridge.email;

import in.medibridge.entity.EmailLog;
import in.medibridge.repository.EmailLogRepository;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final TemplateEngine templateEngine;
    private final EmailLogRepository emailLogRepo;
    private final boolean enabled;
    private final String fromAddress;
    private final String fromName;

    public EmailService(
            JavaMailSender mailSender,
            TemplateEngine templateEngine,
            EmailLogRepository emailLogRepo,
            @Value("${medibridge.email.enabled:false}") boolean enabled,
            @Value("${medibridge.email.from-address:no-reply@medibridge.example}") String fromAddress,
            @Value("${medibridge.email.from-name:MediBridge}") String fromName
    ) {
        this.mailSender = mailSender;
        this.templateEngine = templateEngine;
        this.emailLogRepo = emailLogRepo;
        this.enabled = enabled;
        this.fromAddress = fromAddress;
        this.fromName = fromName;
    }

    public boolean isEnabled() {
        return enabled;
    }

    @Async
    public void sendTemplateEmail(String recipient, String subject, String templateName, Map<String, Object> variables) {
        EmailLog logEntry = new EmailLog();
        logEntry.setRecipientEmail(recipient);
        logEntry.setSubject(subject);
        logEntry.setTemplateName(templateName);
        logEntry.setContext(variables);
        logEntry.setStatus(enabled ? "PENDING" : "SKIPPED_DISABLED");
        logEntry = emailLogRepo.save(logEntry);

        if (!enabled) {
            log.info("SMTP disabled (SMTP_ENABLED=false). Email '{}' to {} logged as SKIPPED_DISABLED.", subject, recipient);
            return;
        }
        attemptSend(logEntry);
    }

    private void attemptSend(EmailLog entry) {
        entry.setAttempts(entry.getAttempts() + 1);
        try {
            Context ctx = new Context();
            if (entry.getContext() != null) entry.getContext().forEach(ctx::setVariable);
            ctx.setVariable("subject", entry.getSubject());
            String html = templateEngine.process("email/" + entry.getTemplateName(), ctx);

            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, "UTF-8");
            helper.setFrom(fromAddress, fromName);
            helper.setTo(entry.getRecipientEmail());
            helper.setSubject(entry.getSubject());
            helper.setText(html, true);

            mailSender.send(mime);
            entry.setStatus("SENT");
            entry.setSentAt(Instant.now());
            entry.setLastError(null);
            entry.setNextRetryAt(null);
        } catch (Exception e) {
            log.warn("Email send attempt {} failed for {}: {}", entry.getAttempts(), entry.getRecipientEmail(), e.getMessage());
            entry.setLastError(e.getMessage());
            if (entry.getAttempts() >= entry.getMaxAttempts()) {
                entry.setStatus("FAILED");
                entry.setNextRetryAt(null);
            } else {
                entry.setStatus("RETRY_SCHEDULED");
                entry.setNextRetryAt(Instant.now().plusSeconds(60L * entry.getAttempts()));
            }
        }
        emailLogRepo.save(entry);
    }

    @Scheduled(fixedDelay = 60_000)
    public void processRetries() {
        if (!enabled) return;
        List<EmailLog> due = emailLogRepo.findByStatusAndNextRetryAtBeforeOrderByCreatedAtAsc("RETRY_SCHEDULED", Instant.now());
        for (EmailLog entry : due) {
            attemptSend(entry);
        }
    }
}
