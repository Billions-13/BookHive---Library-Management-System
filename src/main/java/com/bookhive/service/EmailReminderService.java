package com.bookhive.service;

import com.bookhive.enums.LoanStatus;
import com.bookhive.repository.LoanRepository;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailReminderService {
    private final LoanRepository loans;
    private final LoanReminderDelivery delivery;

    @Scheduled(cron = "${app.mail.cron:0 0 8 * * *}", zone = "Asia/Ho_Chi_Minh")
    public void sendReminders() {
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        for (Long id : loans.reminderCandidates(LoanStatus.ACTIVE, today.plusDays(2))) {
            try { delivery.deliver(id, today); }
            catch (RuntimeException e) { log.warn("Reminder for loan {} could not be completed ({})", id, e.getClass().getSimpleName()); }
        }
    }
}
