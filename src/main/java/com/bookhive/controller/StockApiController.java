package com.bookhive.controller;

import com.bookhive.repository.BookCopyRepository;
import com.bookhive.enums.CopyStatus;
import com.bookhive.service.BookService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class StockApiController {
    private final BookService books;
    private final BookCopyRepository copies;

    public record Stock(long availableCopies, long totalCopies) {}
    @GetMapping("/api/v1/books/{id}/availability")
    public Stock stock(@PathVariable Long id) {
        books.findActive(id);
        return new Stock(copies.countByBatchBookIdAndStatus(id, CopyStatus.AVAILABLE), copies.countByBatchBookId(id));
    }
}
