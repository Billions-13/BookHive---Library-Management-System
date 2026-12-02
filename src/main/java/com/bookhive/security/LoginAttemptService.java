package com.bookhive.security;

import com.bookhive.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class LoginAttemptService {
    private final UserRepository users;
    private final com.bookhive.service.AuditService audit;

    @Transactional
    public void fail(String email) {
        users.lockByEmail(email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT)).ifPresent(u -> {
            if (u.getLockedUntil() != null &&
                u.getLockedUntil().isAfter(LocalDateTime.now())) {
                return;
            }

            audit.log(u, "LOGIN_FAILED", "User", u.getId(), "Unsuccessful sign-in");
            int attempts = u.getLockedUntil() == null ? u.getFailedAttempts() + 1 : 1;
            u.setLockedUntil(null);
            u.setFailedAttempts(attempts);

            if (attempts >= 5) {
                u.setLockedUntil(
                    LocalDateTime.now().plusMinutes(15)
                );
            }
        });
    }

    @Transactional
    public void success(String email) {
        users.lockByEmail(email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT)).ifPresent(u -> {
            audit.log(u, "LOGIN_SUCCESS", "User", u.getId(), "Signed in");
            u.setFailedAttempts(0);
            u.setLockedUntil(null);
        });
    }
}
