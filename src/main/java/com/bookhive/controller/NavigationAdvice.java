package com.bookhive.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

@ControllerAdvice
public class NavigationAdvice {
    @ModelAttribute
    public void navigation(HttpServletRequest request, Model model) {
        model.addAttribute("signedIn", request.getUserPrincipal() != null);
        model.addAttribute("staffMode", request.isUserInRole("LIBRARIAN") || request.isUserInRole("ADMIN"));
        model.addAttribute("adminMode", request.isUserInRole("ADMIN"));
        model.addAttribute("readerMode", request.isUserInRole("STUDENT") || request.isUserInRole("LECTURER"));
    }
}
