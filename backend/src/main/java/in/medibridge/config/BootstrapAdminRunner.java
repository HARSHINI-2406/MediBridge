package in.medibridge.config;

import in.medibridge.entity.Role;
import in.medibridge.entity.User;
import in.medibridge.repository.RoleRepository;
import in.medibridge.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
public class BootstrapAdminRunner implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);

    private final UserRepository userRepo;
    private final RoleRepository roleRepo;
    private final PasswordEncoder encoder;
    private final String email;
    private final String password;
    private final String fullName;

    public BootstrapAdminRunner(
            UserRepository userRepo,
            RoleRepository roleRepo,
            PasswordEncoder encoder,
            @Value("${medibridge.bootstrap-admin.email:}") String email,
            @Value("${medibridge.bootstrap-admin.password:}") String password,
            @Value("${medibridge.bootstrap-admin.full-name:Platform Administrator}") String fullName
    ) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.encoder = encoder;
        this.email = email;
        this.password = password;
        this.fullName = fullName;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return;
        }
        if (userRepo.existsByEmailIgnoreCase(email)) {
            return;
        }
        Role adminRole = roleRepo.findByName("ADMIN").orElseThrow();
        User admin = new User();
        admin.setEmail(email.trim().toLowerCase());
        admin.setPasswordHash(encoder.encode(password));
        admin.setFullName(fullName);
        admin.setEmailVerified(true);
        admin.setEnabled(true);
        admin.setRoles(Set.of(adminRole));
        userRepo.save(admin);
        log.info("Bootstrapped initial ADMIN account for {} from environment variables.", admin.getEmail());
    }
}
