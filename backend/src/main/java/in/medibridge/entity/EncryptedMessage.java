package in.medibridge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "encrypted_messages")
public class EncryptedMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "consultation_id", nullable = false)
    private Consultation consultation;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "sender_id", nullable = false)
    private User sender;

    @Column(name = "ciphertext_b64", nullable = false)
    private String ciphertextB64;

    @Column(name = "iv_b64", nullable = false, length = 64)
    private String ivB64;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public Consultation getConsultation() { return consultation; }
    public void setConsultation(Consultation consultation) { this.consultation = consultation; }
    public User getSender() { return sender; }
    public void setSender(User sender) { this.sender = sender; }
    public String getCiphertextB64() { return ciphertextB64; }
    public void setCiphertextB64(String ciphertextB64) { this.ciphertextB64 = ciphertextB64; }
    public String getIvB64() { return ivB64; }
    public void setIvB64(String ivB64) { this.ivB64 = ivB64; }
    public Instant getCreatedAt() { return createdAt; }
}
