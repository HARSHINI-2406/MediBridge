package in.medibridge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "e2ee_public_keys")
public class E2eePublicKey {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "consultation_id", nullable = false)
    private Consultation consultation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "public_key_jwk", nullable = false)
    private String publicKeyJwk;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public Consultation getConsultation() { return consultation; }
    public void setConsultation(Consultation consultation) { this.consultation = consultation; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getPublicKeyJwk() { return publicKeyJwk; }
    public void setPublicKeyJwk(String publicKeyJwk) { this.publicKeyJwk = publicKeyJwk; }
    public Instant getCreatedAt() { return createdAt; }
}
