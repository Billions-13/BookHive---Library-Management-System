package com.bookhive.service;

import com.bookhive.entity.Notification;
import com.bookhive.enums.LoanStatus;
import com.bookhive.repository.*;
import java.time.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class LoanReminderDelivery {
    private final LoanRepository loans;
    private final NotificationRepository notices;
    private final ObjectProvider<JavaMailSender> mailSender;
    @Value("${app.mail.enabled:false}") private boolean enabled;
    @Value("${app.mail.from:}") private String from;

    /** One transaction per loan. A failed SMTP delivery stays in the inbox and is retried on the next run. */
    @Transactional
    public void deliver(Long id, LocalDate today) {
        var loan = loans.lockById(id).orElse(null);
        if (loan == null || loan.getStatus() != LoanStatus.ACTIVE || loan.getDueDate().isAfter(today.plusDays(2))) return;
        var reader = loan.getUser();
        if (!reader.isEnabled()) return;
        String message = "Loan #" + id + ": due date " + loan.getDueDate()
            + (loan.getDueDate().isBefore(today) ? " (overdue)" : " (due soon)");
        var notice = notices.findFirstByUserIdAndTypeAndMessageOrderByIdAsc(reader.getId(), "DUE_REMINDER", message)
            .orElseGet(() -> {
                var n = new Notification();
                n.setUser(reader); n.setType("DUE_REMINDER"); n.setTitle("Loan due reminder"); n.setMessage(message);
                return notices.save(n);
            });
        if (!enabled || notice.getSentAt() != null || reader.getEmail().endsWith(".example.test")) return;
        var sender = mailSender.getIfAvailable();
        if (sender == null) return;
        var mail = new SimpleMailMessage();
        if (!from.isBlank()) mail.setFrom(from);
        mail.setTo(reader.getEmail());
        mail.setSubject("BookHive loan due date");
        mail.setText("Hello " + reader.getFullName() + ",\n\n" + message + "\nTitle: "
            + loan.getCopy().getBatch().getBook().getTitle() + "\nPlease return your copy at the circulation desk.");
        try { sender.send(mail); notice.setSentAt(LocalDateTime.now()); }
        catch (MailException e) { log.warn("Email delivery pending for loan {}", id); }
    }
}
