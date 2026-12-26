package in.medibridge.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank(message = "Role is required")
            @Pattern(regexp = "^(?i)(PATIENT|DOCTOR)$", message = "Public registration allows PATIENT or DOCTOR only")
            String role,

            @NotBlank(message = "Full name is required")
            @Size(min = 2, max = 150)
            String fullName,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Mobile number is required")
            @Size(min = 8, max = 25)
            String mobileNumber,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 128, message = "Password must be at least 8 characters")
            String password,

            @NotBlank(message = "Confirm password is required")
            String confirmPassword,

            LocalDate dateOfBirth,
            String gender,
            String location,
            boolean termsAccepted,
            String timezone,

            // Doctor fields
            String registrationNumber,
            String registrationAuthority,
            String specialization,
            String qualifications,
            Integer experienceYears,
            List<String> languages,
            BigDecimal consultationFee,
            String clinicAffiliation
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record TokenRequest(@NotBlank String token) {}
    public record EmailRequest(@NotBlank @Email String email) {}
    public record ResetPasswordRequest(
            @NotBlank String token,
            @NotBlank @Size(min = 8, max = 128) String newPassword
    ) {}

    public record AuthUserDto(
            UUID id,
            String email,
            String fullName,
            String mobileNumber,
            boolean emailVerified,
            boolean suspended,
            String timezone,
            Set<String> roles,
            UUID patientProfileId,
            UUID doctorProfileId,
            String doctorVerificationStatus
    ) {}

    public record AuthResponse(
            String accessToken,
            long expiresInSeconds,
            AuthUserDto user
    ) {}
}
