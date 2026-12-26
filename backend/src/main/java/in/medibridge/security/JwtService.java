package in.medibridge.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Service
public class JwtService {
    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private final SecretKey signingKey;
    private final long accessExpirationSeconds;
    private final long refreshExpirationSeconds;
    private final SecureRandom secureRandom = new SecureRandom();

    public JwtService(
            @Value("${medibridge.security.jwt-secret:}") String configuredSecret,
            @Value("${medibridge.security.access-expiration-seconds:900}") long accessExpirationSeconds,
            @Value("${medibridge.security.refresh-expiration-seconds:604800}") long refreshExpirationSeconds
    ) {
        this.accessExpirationSeconds = accessExpirationSeconds;
        this.refreshExpirationSeconds = refreshExpirationSeconds;
        byte[] keyBytes;
        if (configuredSecret != null && !configuredSecret.isBlank()) {
            try {
                byte[] decoded = Base64.getDecoder().decode(configuredSecret);
                keyBytes = decoded.length >= 32 ? decoded : sha256Bytes(configuredSecret);
            } catch (IllegalArgumentException e) {
                keyBytes = sha256Bytes(configuredSecret);
            }
        } else {
            // Generate a CSPRNG ephemeral key if JWT_SECRET is omitted in local dev (never a hardcoded secret).
            keyBytes = new byte[48];
            secureRandom.nextBytes(keyBytes);
            log.warn("JWT_SECRET not set; using ephemeral CSPRNG key for this process. Set JWT_SECRET in .env for persistent sessions.");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateAccessToken(UserPrincipal principal) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(principal.getId().toString())
                .claim("email", principal.getEmail())
                .claim("roles", principal.getRoleNames())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(accessExpirationSeconds)))
                .signWith(signingKey)
                .compact();
    }

    public Claims parseAccessToken(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String generateOpaqueToken() {
        byte[] buf = new byte[48];
        secureRandom.nextBytes(buf);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
    }

    public String hashToken(String rawToken) {
        byte[] hash = sha256Bytes(rawToken);
        return HexFormat.of().formatHex(hash);
    }

    public long getAccessExpirationSeconds() { return accessExpirationSeconds; }
    public long getRefreshExpirationSeconds() { return refreshExpirationSeconds; }

    private static byte[] sha256Bytes(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
