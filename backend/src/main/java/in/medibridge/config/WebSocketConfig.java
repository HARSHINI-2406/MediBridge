package in.medibridge.config;

import in.medibridge.entity.User;
import in.medibridge.repository.UserRepository;
import in.medibridge.security.JwtService;
import in.medibridge.security.UserPrincipal;
import io.jsonwebtoken.Claims;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.Arrays;
import java.util.Optional;
import java.util.UUID;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final String corsOrigins;

    public WebSocketConfig(
            JwtService jwtService,
            UserRepository userRepository,
            @Value("${medibridge.security.cors-allowed-origins:http://localhost:5173,http://127.0.0.1:5173}") String corsOrigins
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.corsOrigins = corsOrigins;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] origins = Arrays.stream(corsOrigins.split(",")).map(String::trim).toArray(String[]::new);
        registry.addEndpoint("/ws").setAllowedOrigins(origins);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor acc = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (acc != null && StompCommand.CONNECT.equals(acc.getCommand())) {
                    String authHeader = acc.getFirstNativeHeader("Authorization");
                    if (authHeader != null && authHeader.startsWith("Bearer ")) {
                        try {
                            Claims claims = jwtService.parseAccessToken(authHeader.substring(7).trim());
                            UUID userId = UUID.fromString(claims.getSubject());
                            Optional<User> opt = userRepository.findById(userId);
                            if (opt.isPresent() && !opt.get().isSuspended()) {
                                UserPrincipal principal = new UserPrincipal(opt.get());
                                acc.setUser(new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
                            }
                        } catch (Exception ignored) {
                            // Unauthenticated STOMP frames will be rejected in signaling handlers.
                        }
                    }
                }
                return message;
            }
        });
    }
}
