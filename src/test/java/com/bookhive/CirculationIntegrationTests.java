package com.bookhive;

import com.bookhive.dto.BatchForm;
import com.bookhive.dto.BookForm;
import com.bookhive.entity.User;
import com.bookhive.enums.CopyStatus;
import com.bookhive.repository.*;
import com.bookhive.service.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
@WithMockUser(username = "librarian@bookhive.example.test", roles = "LIBRARIAN")
class CirculationIntegrationTests {
    @Autowired BookService books;
    @Autowired InventoryService inventory;
    @Autowired LoanService circulation;
    @Autowired ReservationService queue;
    @Autowired UserRepository users;
    @Autowired FineRepository fines;
    @Autowired BookBatchRepository batches;
    @Autowired BookCopyRepository copies;
    @Autowired CatalogCsvService csv;
    @Autowired DashboardService dashboard;

    private String uniqueIsbn() { return "QA-" + UUID.randomUUID().toString().substring(0, 14); }

    private Long title() {
        var form = new BookForm();
        form.setIsbn(uniqueIsbn());
        form.setTitle("Library integration test");
        return books.create(form);
    }

    private BatchForm batch(int quantity) {
        var form = new BatchForm();
        form.setQuantity(quantity);
        form.setSupplier("Campus print shop");
        return form;
    }

    private User account(String name) {
        return users.findByEmail(name + "@bookhive.example.test").orElseThrow();
    }

    @Test void receiptAllocatesDistinctTraceableCopyCodes() {
        Long book = title();
        inventory.receive(book, batch(3));
        var stock = inventory.copies(book);
        assertEquals(3, stock.stream().map(c -> c.getCopyCode()).distinct().count());
        assertTrue(stock.stream().allMatch(c -> c.getCopyCode().matches("COPY[0-9]+")));
        assertEquals(3, books.details(book).availableCopies());
    }

    @Test void checkoutHonoursReservationOrderAndPickup() {
        Long book = title();
        var first = account("student");
        var second = account("lecturer");
        queue.reserve(book, first);
        queue.reserve(book, second);
        inventory.receive(book, batch(1));
        assertTrue(queue.readyFor(book, first.getId()).isPresent());
        assertTrue(queue.readyFor(book, second.getId()).isEmpty());
        var loan = circulation.borrow(book, first.getId(), account("librarian"));
        circulation.returnCopy(loan, account("librarian"));
        assertTrue(queue.readyFor(book, second.getId()).isPresent());
        assertEquals(0, books.details(book).availableCopies());
    }

    @Test void aReaderCannotCancelAnotherReadersRequest() {
        Long book = title();
        var id = queue.reserve(book, account("student"));
        assertThrows(IllegalArgumentException.class, () -> queue.cancel(id, account("lecturer")));
    }

    @Test void repairingACopyServesAWaitingReader() {
        Long book = title();
        inventory.receive(book, batch(1));
        Long copy = inventory.copies(book).get(0).getId();
        inventory.changeStatus(book, copy, CopyStatus.DAMAGED, "Cover repair");
        var reader = account("lecturer");
        queue.reserve(book, reader);
        inventory.changeStatus(book, copy, CopyStatus.AVAILABLE, "Repaired");
        assertEquals(1, books.details(book).reservedCopies());
        assertTrue(queue.readyFor(book, reader.getId()).isPresent());
    }

    @Test void replacementKeepsOldCodesAndCreatesNewHoldings() {
        Long book = title();
        Long original = inventory.receive(book, batch(2));
        inventory.replaceBatch(book, original, batch(3));
        assertEquals(2, batches.countByBookId(book));
        assertEquals(2, books.details(book).discardedCopies());
        assertEquals(3, books.details(book).availableCopies());
        assertEquals(5, copies.countByBatchBookId(book));
    }

    @Test void anotherTitlesBatchCannotBeRetired() {
        Long book = title();
        Long original = inventory.receive(book, batch(2));
        Long other = title();
        assertThrows(IllegalArgumentException.class, () -> inventory.discardBatch(other, original));
        assertEquals(2, books.details(book).availableCopies());
    }

    @Test void activeLoanPreventsWholeBatchReplacement() {
        Long book = title();
        Long original = inventory.receive(book, batch(2));
        circulation.borrow(book, account("lecturer").getId(), account("librarian"));
        assertThrows(IllegalArgumentException.class, () -> inventory.replaceBatch(book, original, batch(3)));
        assertEquals(1, batches.countByBookId(book));
        assertEquals(0, books.details(book).discardedCopies());
    }

    @Test void scanningIssuesTheExactCopyAndReturningOnTimeHasNoFine() {
        Long book = title();
        inventory.receive(book, batch(2));
        String code = inventory.copies(book).get(1).getCopyCode();
        Long id = circulation.borrowScanned(code, account("lecturer").getId(), account("librarian"));
        assertEquals(CopyStatus.BORROWED, copies.lockByCode(code).orElseThrow().getStatus());
        circulation.returnScanned(code, account("librarian"));
        assertTrue(fines.findByLoanId(id).isEmpty());
        assertEquals(2, books.details(book).availableCopies());
    }

    @Test void duplicateIsbnInOneCsvExplainsTheOffendingRecord() {
        String isbn = uniqueIsbn();
        String content = "isbn,title,publisher,publication_year,language\n"
            + isbn + ",First,Press,2024,English\n" + isbn + ",Second,Press,2024,English\n";
        var file = new MockMultipartFile("file", "books.csv", "text/csv", content.getBytes(StandardCharsets.UTF_8));
        assertTrue(assertThrows(IllegalArgumentException.class, () -> csv.importCsv(file)).getMessage().contains("Record 2"));
    }

    @Test void archivedTitlesCanBeRestoredWithTheirCopies() {
        Long id = title();
        inventory.receive(id, batch(2));
        books.archive(id);
        assertThrows(com.bookhive.exception.NotFoundException.class, () -> books.details(id));
        books.restore(id);
        assertEquals(2, books.details(id).availableCopies());
    }

    @Test void historyShowsSixCalendarMonthsEvenWhenOneHasNoLoans() {
        var stats = dashboard.getStats();
        assertEquals(6, stats.monthlyLoans().size());
        assertEquals(java.time.YearMonth.now().toString(), stats.monthlyLoans().get(5).label());
        assertTrue(stats.popularBooks().size() <= 5);
    }
}
