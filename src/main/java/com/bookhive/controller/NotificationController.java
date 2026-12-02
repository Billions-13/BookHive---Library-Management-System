package com.bookhive.controller;

import com.bookhive.repository.NotificationRepository;
import com.bookhive.service.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

@Controller
@RequiredArgsConstructor
@RequestMapping("/my/notifications")
public class NotificationController {
    private final CurrentUserService current;
    private final NotificationRepository notices;

    @GetMapping
    public String list(Model model) {
        Long userId = current.requireUser().getId();
        model.addAttribute("notices", notices.findByUserIdOrderByCreatedAtDesc(userId));
        model.addAttribute("unread", notices.countByUserIdAndReadFalse(userId));
        return "my/notifications";
    }

    @PostMapping("/{id}")
    @Transactional
    public String mark(@PathVariable Long id, @RequestParam boolean read) {
        var notice = notices.findByIdAndUserId(id, current.requireUser().getId())
            .orElseThrow(() -> new com.bookhive.exception.NotFoundException("Notification not found"));
        notice.setRead(read);
        return "redirect:/my/notifications";
    }
}
