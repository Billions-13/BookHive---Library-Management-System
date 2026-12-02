package com.bookhive.dto;

import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class RegisterRequest {

    @NotBlank
    @Size(max = 120)
    private String fullName;

    @Email
    @NotBlank
    @Size(max = 191)
    private String email;

    @NotBlank
    @Size(min = 8, max = 72)
    private String password;
    @NotBlank(message = "Confirm your password.")
    private String confirmPassword;
}
