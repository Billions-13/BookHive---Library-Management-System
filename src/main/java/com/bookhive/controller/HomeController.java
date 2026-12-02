package com.bookhive.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
@lombok.RequiredArgsConstructor
public class HomeController {
    private final com.bookhive.service.BookService books;
    private final com.bookhive.service.BookCoverService covers;
    @GetMapping("/librarian/dashboard.html")
    public String dashboard() { return "librarian/dashboard"; }
    @GetMapping("/")
    public String index(org.springframework.ui.Model model) {
        var featured = books.featured();
        model.addAttribute("featured", featured);
        model.addAttribute("coverUrls", covers.urls(featured.stream().map(com.bookhive.dto.BookRow::id).toList()));
        return "index";
    }
}
