package com.bookhive.dto;

import java.util.List;

public record DashboardStats(long totalTitles, long availableCopies, long borrowedCopies, long overdueLoans,
                             List<Entry> monthlyLoans, List<Entry> popularBooks) {
    public record Entry(String label, long count) {}
}
