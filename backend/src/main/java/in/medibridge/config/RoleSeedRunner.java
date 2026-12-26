package in.medibridge.config;

import in.medibridge.entity.Role;
import in.medibridge.repository.RoleRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@Order(1)
public class RoleSeedRunner implements ApplicationRunner {
    private static final Map<String, String> SYSTEM_ROLES = Map.of(
            "PATIENT", "Registered patient seeking healthcare consultations",
            "DOCTOR", "Medical professional subject to administrative credential verification",
            "ADMIN", "Platform administrator managing verification, security, and operations"
    );

    private final RoleRepository roleRepo;

    public RoleSeedRunner(RoleRepository roleRepo) {
        this.roleRepo = roleRepo;
    }

    @Override
    public void run(ApplicationArguments args) {
        SYSTEM_ROLES.forEach((name, desc) ->
                roleRepo.findByName(name).orElseGet(() -> {
                    Role r = new Role();
                    r.setName(name);
                    r.setDescription(desc);
                    return roleRepo.save(r);
                })
        );
    }
}
