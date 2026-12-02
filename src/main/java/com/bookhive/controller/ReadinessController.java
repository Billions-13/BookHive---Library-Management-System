package com.bookhive.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ReadinessController {
    private final JdbcTemplate jdbc;

    @GetMapping("/health/ready")
    public ResponseEntity<Void> ready() {
        try {
            jdbc.queryForObject("SELECT COUNT(*) FROM roles", Long.class);
            return ResponseEntity.ok().build();
        } catch (org.springframework.dao.DataAccessException e) {
            return ResponseEntity.status(503).build();
        }
    }
}
