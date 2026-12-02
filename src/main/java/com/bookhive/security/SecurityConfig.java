
package com.bookhive.security;

import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityFilterChain filterChain(
            HttpSecurity http,
            LoginFailureHandler failureHandler,
            com.bookhive.repository.UserRepository users,
            LoginSuccessHandler successHandler
    ) throws Exception {

        http
            .addFilterBefore(new AccountAccessFilter(users), org.springframework.security.web.access.intercept.AuthorizationFilter.class)
            .headers(headers -> headers.contentSecurityPolicy(csp -> csp.policyDirectives(
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                "img-src 'self' https: http: blob: data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'")))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/", "/login", "/register",
                    "/error", "/css/**", "/js/**",
                    "/images/**"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET, "/books", "/books/**", "/api/v1/books/*/availability", "/health/ready"
                ).permitAll()

                .requestMatchers("/admin/**")
                    .hasRole("ADMIN")

                .requestMatchers("/librarian/**")
                    .hasAnyRole("LIBRARIAN", "ADMIN")

                .requestMatchers("/api/stats", "/api/stats/**", "/api/v1/stats")
                    .hasAnyRole("LIBRARIAN", "ADMIN")

                .requestMatchers("/my/borrow/**", "/my/reservations/**", "/my/loans", "/my/fines")
                    .hasAnyRole("STUDENT", "LECTURER")
                .requestMatchers("/my/**")
                    .authenticated()

                .anyRequest().authenticated()
            )

            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, ex) -> {
                    if (isVersionedApi(request)) {
                        jsonError(response, 401, "UNAUTHENTICATED", "Sign in to continue.");
                    } else {
                        new org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint("/login")
                            .commence(request, response, ex);
                    }
                })
                .accessDeniedHandler((request, response, ex) -> {
                    if (isVersionedApi(request)) {
                        jsonError(response, 403, "FORBIDDEN", "Staff access is required.");
                    } else {
                        response.sendError(403);
                    }
                }))
            .formLogin(form -> form
                .loginPage("/login")
                .usernameParameter("email")
                .successHandler(successHandler)
                .failureHandler(failureHandler)
                .permitAll()
            )

            .logout(logout -> logout
                .logoutUrl("/logout")
                .logoutSuccessUrl("/login?logout")
                .invalidateHttpSession(true)
                .deleteCookies("JSESSIONID")
                .permitAll()
            );

        return http.build();
    }

    private static boolean isVersionedApi(jakarta.servlet.http.HttpServletRequest request) {
        return request.getRequestURI().startsWith(request.getContextPath() + "/api/v1/");
    }

    private static void jsonError(jakarta.servlet.http.HttpServletResponse response, int status,
                                  String code, String message) throws java.io.IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().printf("{\"code\":\"%s\",\"message\":\"%s\"}", code, message);
    }
}
