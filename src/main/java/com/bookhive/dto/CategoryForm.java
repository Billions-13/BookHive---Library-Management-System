package com.bookhive.dto;

import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class CategoryForm {
    @NotBlank @Size(max = 100) private String name;
    @NotBlank @Size(max = 120) @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*", message = "Use lowercase letters, numbers and hyphens for the slug.") private String slug;
    private String description;
    @Size(max = 80) private String targetAudience;
    @Min(0) private int displayOrder;
}
