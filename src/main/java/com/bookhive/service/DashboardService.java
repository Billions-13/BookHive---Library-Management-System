
package com.bookhive.service;

import com.bookhive.dto.DashboardStats;
import com.bookhive.enums.*;
import com.bookhive.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final BookRepository books;
    private final BookCopyRepository copies;
    private final LoanRepository loans;

    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public DashboardStats getStats() {
        var firstMonth = java.time.YearMonth.now().minusMonths(5);
        var months = new java.util.LinkedHashMap<String, Long>();
        for (int i = 0; i < 6; i++) months.put(firstMonth.plusMonths(i).toString(), 0L);
        jdbc.query("""
            SELECT DATE_FORMAT(borrowed_at,'%Y-%m') period, COUNT(*) n FROM loans
            WHERE borrowed_at >= ? AND borrowed_at < ? GROUP BY period ORDER BY period
            """, (org.springframework.jdbc.core.RowCallbackHandler) rs -> months.put(rs.getString(1), rs.getLong(2)),
            firstMonth.atDay(1), firstMonth.plusMonths(6).atDay(1));
        var popular = jdbc.query("""
            SELECT b.title, COUNT(*) n FROM loans l JOIN book_copies c ON c.id=l.copy_id
            JOIN book_batches batch ON batch.id=c.batch_id JOIN books b ON b.id=batch.book_id
            GROUP BY b.id, b.title ORDER BY n DESC, b.title, b.id LIMIT 5
            """, (rs, i) -> new DashboardStats.Entry(rs.getString(1), rs.getLong(2)));
        return new DashboardStats(
            books.countByActiveTrue(),
            copies.countByBatchBookActiveTrueAndStatus(CopyStatus.AVAILABLE),
            copies.countByBatchBookActiveTrueAndStatus(CopyStatus.BORROWED),
            loans.countByStatusAndDueDateBefore(
                LoanStatus.ACTIVE, LocalDate.now()
            ),
            months.entrySet().stream().map(e -> new DashboardStats.Entry(e.getKey(), e.getValue())).toList(),
            popular);
    }
}
