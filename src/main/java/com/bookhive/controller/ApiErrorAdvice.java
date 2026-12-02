package com.bookhive.controller;

import com.bookhive.exception.NotFoundException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(assignableTypes = {StockApiController.class, DashboardApiController.class})
public class ApiErrorAdvice {
    public record Error(String code, String message) {}

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<Error> missing(NotFoundException e) {
        return ResponseEntity.status(404).body(new Error("NOT_FOUND", e.getMessage()));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Error> invalid(MethodArgumentTypeMismatchException e) {
        return ResponseEntity.badRequest().body(new Error("INVALID_ARGUMENT", "Use a valid numeric record ID."));
    }
}
