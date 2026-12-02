package com.bookhive.controller;

import com.bookhive.dto.DashboardStats;
import com.bookhive.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping({"/api/stats", "/api/v1/stats"})
@RequiredArgsConstructor
public class DashboardApiController {

    private final DashboardService dashboard;

    @GetMapping
    public DashboardStats stats() {
        return dashboard.getStats();
    }
}
