package in.medibridge.controller;

import in.medibridge.dto.ApiResponse;
import in.medibridge.dto.AuthDtos.*;
import in.medibridge.repository.UserRepository;
import in.medibridge.security.UserPrincipal;
import in.medibridge.service.AuthService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final UserRepository userRepo;

    public AuthController(AuthService authService, UserRepository userRepo) {
        this.authService = authService;
        this.userRepo = userRepo;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<Void>> register(@Valid @RequestBody RegisterRequest req, HttpServletRequest httpReq) {
        String msg = authService.register(req, httpReq);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(msg, null));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(@Valid @RequestBody TokenRequest req, HttpServletRequest httpReq) {
        authService.verifyEmail(req.token(), httpReq);
        return ResponseEntity.ok(ApiResponse.ok("Email verified successfully. You can now sign in.", null));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest req,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.login(req, httpReq, httpRes)));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(HttpServletRequest httpReq, HttpServletResponse httpRes) {
        return ResponseEntity.ok(ApiResponse.ok(authService.refresh(readRefreshCookie(httpReq), httpReq, httpRes)));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes
    ) {
        authService.logout(readRefreshCookie(httpReq), principal, httpReq, httpRes);
        return ResponseEntity.ok(ApiResponse.ok("Signed out.", null));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody EmailRequest req, HttpServletRequest httpReq) {
        authService.forgotPassword(req.email(), httpReq);
        return ResponseEntity.ok(ApiResponse.ok("If an account matches that email, a password reset link has been sent.", null));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody ResetPasswordRequest req, HttpServletRequest httpReq) {
        authService.resetPassword(req, httpReq);
        return ResponseEntity.ok(ApiResponse.ok("Password updated successfully.", null));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<AuthUserDto>> me(@AuthenticationPrincipal UserPrincipal principal) {
        var user = userRepo.findById(principal.getId()).orElseThrow();
        return ResponseEntity.ok(ApiResponse.ok(authService.toAuthUserDto(user)));
    }

    private String readRefreshCookie(HttpServletRequest req) {
        Cookie[] cookies = req.getCookies();
        if (cookies == null) return null;
        for (Cookie c : cookies) {
            if ("mb_refresh".equals(c.getName())) return c.getValue();
        }
        return null;
    }
}
