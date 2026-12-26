package in.medibridge.security;

import in.medibridge.entity.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public class UserPrincipal implements UserDetails {
    private final UUID id;
    private final String email;
    private final String password;
    private final String fullName;
    private final boolean enabled;
    private final boolean suspended;
    private final boolean emailVerified;
    private final Set<String> roleNames;
    private final Collection<? extends GrantedAuthority> authorities;

    public UserPrincipal(User user) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.password = user.getPasswordHash();
        this.fullName = user.getFullName();
        this.enabled = user.isEnabled();
        this.suspended = user.isSuspended();
        this.emailVerified = user.isEmailVerified();
        this.roleNames = user.getRoles().stream().map(r -> r.getName()).collect(Collectors.toSet());
        this.authorities = this.roleNames.stream()
                .map(r -> new SimpleGrantedAuthority("ROLE_" + r))
                .collect(Collectors.toSet());
    }

    public UserPrincipal(UUID id, String email, Set<String> roleNames) {
        this.id = id;
        this.email = email;
        this.password = "";
        this.fullName = "";
        this.enabled = true;
        this.suspended = false;
        this.emailVerified = true;
        this.roleNames = roleNames;
        this.authorities = roleNames.stream()
                .map(r -> new SimpleGrantedAuthority("ROLE_" + r))
                .collect(Collectors.toSet());
    }

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getFullName() { return fullName; }
    public boolean isSuspended() { return suspended; }
    public boolean isEmailVerified() { return emailVerified; }
    public Set<String> getRoleNames() { return roleNames; }

    public boolean hasRole(String role) { return roleNames.contains(role); }

    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return authorities; }
    @Override public String getPassword() { return password; }
    @Override public String getUsername() { return email; }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return !suspended; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return enabled && !suspended; }
}
