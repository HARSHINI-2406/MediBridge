package in.medibridge.service;

import in.medibridge.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.file.*;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.*;

@Service
public class PrivateStorageService {
    private static final Logger log = LoggerFactory.getLogger(PrivateStorageService.class);
    private static final Set<String> ALLOWED_MIME = Set.of("application/pdf", "image/png", "image/jpeg");
    private static final int GCM_IV_LEN = 12;
    private static final int GCM_TAG_BITS = 128;

    private final Path rootDir;
    private final SecretKey masterKey;
    private final long maxFileBytes;
    private final SecureRandom secureRandom = new SecureRandom();

    public record StoredFile(String objectKey, String originalFilename, String mimeType, long sizeBytes, String sha256Checksum) {}

    public PrivateStorageService(
            @Value("${medibridge.storage.private-path:./data/private-vault}") String rootPath,
            @Value("${medibridge.storage.encryption-key-base64:}") String keyB64,
            @Value("${medibridge.storage.max-file-bytes:10485760}") long maxFileBytes
    ) {
        this.rootDir = Paths.get(rootPath).toAbsolutePath().normalize();
        this.maxFileBytes = maxFileBytes;
        try {
            Files.createDirectories(this.rootDir);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot initialize private vault directory", e);
        }
        byte[] keyBytes;
        if (keyB64 != null && !keyB64.isBlank()) {
            keyBytes = Base64.getDecoder().decode(keyB64);
            if (keyBytes.length != 32) {
                throw new IllegalStateException("FILE_ENCRYPTION_KEY_BASE64 must decode to exactly 32 bytes (AES-256).");
            }
        } else {
            keyBytes = new byte[32];
            secureRandom.nextBytes(keyBytes);
            log.warn("FILE_ENCRYPTION_KEY_BASE64 not set; generated ephemeral AES-256 key. Files will not decrypt across restarts unless configured in .env.");
        }
        this.masterKey = new SecretKeySpec(keyBytes, "AES");
    }

    public StoredFile storeEncrypted(MultipartFile file, String prefix) {
        if (file == null || file.isEmpty()) throw ApiException.badRequest("Uploaded file is empty.");
        if (file.getSize() > maxFileBytes) throw ApiException.badRequest("File exceeds maximum allowed size.");

        String mime = Optional.ofNullable(file.getContentType()).orElse("").toLowerCase();
        if (!ALLOWED_MIME.contains(mime)) {
            throw ApiException.badRequest("Only PDF, PNG, and JPEG files are permitted.");
        }

        byte[] plain;
        try {
            plain = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Unable to read uploaded file.");
        }
        validateMagicBytes(plain, mime);

        String checksum = sha256Hex(plain);
        String safeName = sanitizeFilename(file.getOriginalFilename());
        String objectKey = prefix + "/" + UUID.randomUUID() + ".enc";

        try {
            byte[] iv = new byte[GCM_IV_LEN];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, masterKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] ciphertext = cipher.doFinal(plain);

            Path target = rootDir.resolve(objectKey).normalize();
            if (!target.startsWith(rootDir)) throw ApiException.badRequest("Invalid storage path.");
            Files.createDirectories(target.getParent());

            byte[] out = new byte[iv.length + ciphertext.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(ciphertext, 0, out, iv.length, ciphertext.length);
            Files.write(target, out, StandardOpenOption.CREATE_NEW);
        } catch (ApiException ae) {
            throw ae;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to encrypt and store file", e);
        }
        return new StoredFile(objectKey, safeName, mime, file.getSize(), checksum);
    }

    public byte[] loadDecrypted(String objectKey) {
        try {
            Path target = rootDir.resolve(objectKey).normalize();
            if (!target.startsWith(rootDir) || !Files.exists(target)) {
                throw ApiException.notFound("Stored document not found.");
            }
            byte[] packed = Files.readAllBytes(target);
            byte[] iv = Arrays.copyOfRange(packed, 0, GCM_IV_LEN);
            byte[] ciphertext = Arrays.copyOfRange(packed, GCM_IV_LEN, packed.length);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, masterKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            return cipher.doFinal(ciphertext);
        } catch (ApiException ae) {
            throw ae;
        } catch (Exception e) {
            throw ApiException.conflict("Unable to decrypt document. Verify FILE_ENCRYPTION_KEY_BASE64 matches the key used at upload.");
        }
    }

    private void validateMagicBytes(byte[] bytes, String mime) {
        if (bytes.length < 4) throw ApiException.badRequest("Invalid file header.");
        boolean ok = switch (mime) {
            case "application/pdf" -> bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F';
            case "image/png" -> (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G';
            case "image/jpeg" -> (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
            default -> false;
        };
        if (!ok) throw ApiException.badRequest("File contents do not match the declared file type.");
    }

    private String sanitizeFilename(String name) {
        if (name == null || name.isBlank()) return "document";
        String base = Paths.get(name).getFileName().toString();
        return base.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String sha256Hex(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
