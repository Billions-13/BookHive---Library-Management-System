package com.bookhive.controller;

import com.bookhive.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

@Controller
@RequiredArgsConstructor
public class AuditController {
    private final AuditLogRepository audit;
    @GetMapping("/admin/audit")
    public String list(@RequestParam(defaultValue = "0") int page, Model model) {
        model.addAttribute("events", audit.findAll(PageRequest.of(Math.max(0, page), 50, Sort.by("id").descending())));
        return "admin/audit";
    }
}
