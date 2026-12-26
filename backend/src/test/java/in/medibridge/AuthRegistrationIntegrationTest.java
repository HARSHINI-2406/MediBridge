package in.medibridge;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.medibridge.entity.Role;
import in.medibridge.repository.RoleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthRegistrationIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired RoleRepository roleRepo;

    @BeforeEach
    void seedRoles() {
        for (String name : List.of("PATIENT", "DOCTOR", "ADMIN")) {
            roleRepo.findByName(name).orElseGet(() -> {
                Role r = new Role();
                r.setName(name);
                return roleRepo.save(r);
            });
        }
    }

    @Test
    void patientCanRegisterAndLoginAndDuplicateIsRejected() throws Exception {
        Map<String, Object> body = Map.of(
                "role", "PATIENT",
                "fullName", "Test Patient",
                "email", "patient.test@example.com",
                "mobileNumber", "9876543210",
                "password", "StrongPass1",
                "confirmPassword", "StrongPass1",
                "location", "Chennai",
                "termsAccepted", true
        );

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true));

        // Duplicate email returns 409 Conflict
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isConflict());

        // Login succeeds (SMTP disabled in test profile)
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "patient.test@example.com",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.roles[0]").value("PATIENT"));
    }

    @Test
    void doctorCanRegisterAndRemainsHiddenUntilApproved() throws Exception {
        Map<String, Object> body = Map.ofEntries(
                Map.entry("role", "DOCTOR"),
                Map.entry("fullName", "Test Clinician"),
                Map.entry("email", "clinician.test@example.com"),
                Map.entry("mobileNumber", "9876543211"),
                Map.entry("password", "StrongPass1"),
                Map.entry("confirmPassword", "StrongPass1"),
                Map.entry("location", "Bengaluru"),
                Map.entry("termsAccepted", true),
                Map.entry("registrationNumber", "REG-TEST-1001"),
                Map.entry("registrationAuthority", "State Medical Council"),
                Map.entry("specialization", "General Medicine"),
                Map.entry("qualifications", "MBBS, MD")
        );

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true));

        // Unapproved doctor must NOT appear in public directory
        mockMvc.perform(get("/api/public/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data").isEmpty());
    }

    @Test
    void adminSelfRegistrationIsStrictlyBlocked() throws Exception {
        Map<String, Object> body = Map.of(
                "role", "ADMIN",
                "fullName", "Attacker",
                "email", "attacker@example.com",
                "mobileNumber", "9876543212",
                "password", "StrongPass1",
                "confirmPassword", "StrongPass1",
                "location", "Nowhere",
                "termsAccepted", true
        );

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }
}
