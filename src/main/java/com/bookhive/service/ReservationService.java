package com.bookhive.service;

import com.bookhive.entity.*;
import com.bookhive.enums.*;
import com.bookhive.exception.NotFoundException;
import com.bookhive.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ReservationService {
    private final ReservationRepository reservations;
    private final BookRepository books;
    private final BookCopyRepository copies;
    private final AuditService audit;

    @Transactional
    public Long reserve(Long bookId, User reader) {
        if (!reader.isEnabled() ||
            (reader.getRole().getName() != RoleName.STUDENT && reader.getRole().getName() != RoleName.LECTURER))
            throw new IllegalArgumentException("Only active students/lecturers can reserve");
        Book book = books.lockById(bookId).orElseThrow(() -> new NotFoundException("Book not found"));
        if (!book.isActive()) throw new IllegalArgumentException("Book is archived");
        releaseExpired(bookId);
        if (copies.countByBatchBookIdAndStatus(bookId, CopyStatus.AVAILABLE) > 0)
            throw new IllegalArgumentException("Copies are available; borrow instead of reserving");
        if (reservations.existsByBookIdAndUserIdAndStatusIn(bookId, reader.getId(),
                List.of(ReservationStatus.REQUESTED, ReservationStatus.WAITING, ReservationStatus.READY)))
            throw new IllegalArgumentException("You already have a reservation for this title");
        Reservation r = new Reservation();
        r.setBook(book); r.setUser(reader); r.setReservedAt(LocalDateTime.now());
        r.setStatus(ReservationStatus.WAITING);
        reservations.saveAndFlush(r);
        audit.log(reader, "RESERVATION_CREATED", "Reservation", r.getId(), book.getIsbn());
        return r.getId();
    }

    @Transactional(readOnly = true)
    public List<Reservation> forUser(Long userId) {
        return reservations.findByUserIdOrderByReservedAtDesc(userId);
    }

    @Transactional
    public void cancel(Long reservationId, User reader) {
        Long bookId = reservations.bookIdForReservation(reservationId)
            .orElseThrow(() -> new NotFoundException("Reservation not found"));
        books.lockById(bookId);
        releaseExpired(bookId);
        Reservation r = reservations.findById(reservationId)
            .orElseThrow(() -> new NotFoundException("Reservation not found"));
        if (!r.getUser().getId().equals(reader.getId()))
            throw new IllegalArgumentException("You cannot cancel someone else's reservation");
        if (r.getStatus() != ReservationStatus.WAITING && r.getStatus() != ReservationStatus.READY &&
            r.getStatus() != ReservationStatus.REQUESTED)
            throw new IllegalArgumentException("Reservation cannot be cancelled");
        BookCopy held = r.getCopy();
        r.setCopy(null); r.setHoldUntil(null); r.setStatus(ReservationStatus.CANCELLED);
        if (held != null) {
            held.setStatus(CopyStatus.AVAILABLE);
            offerToNext(held);
        }
        audit.log(reader, "RESERVATION_CANCELLED", "Reservation", r.getId(), "Cancelled by reader");
    }

    // Called from the same transaction as return: queue changes and copy status commit together.
    public void offerToNext(BookCopy returned) {
        Long bookId = returned.getBatch().getBook().getId();
        var next = reservations.findFirstByBookIdAndStatusInOrderByReservedAtAscIdAsc(bookId,
            List.of(ReservationStatus.WAITING, ReservationStatus.REQUESTED));
        if (next.isPresent()) {
            Reservation r = next.get();
            returned.setStatus(CopyStatus.RESERVED);
            r.setCopy(returned);
            r.setStatus(ReservationStatus.READY);
            r.setHoldUntil(LocalDateTime.now().plusDays(2));
            audit.log(r.getUser(), "RESERVATION_READY", "Reservation", r.getId(), "Ready for pickup");
        } else {
            returned.setStatus(CopyStatus.AVAILABLE);
        }
    }

    @Scheduled(cron = "0 15 1 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void expireReadyReservations() {
        for (Long bookId : reservations.booksWithExpiredHolds(ReservationStatus.READY, LocalDateTime.now())) {
            books.lockById(bookId);
            releaseExpired(bookId);
        }
    }

    /** The caller holds the book lock throughout queue changes. */
    public void releaseExpired(Long bookId) {
        for (Reservation r : reservations.findByBookIdAndStatusAndHoldUntilLessThanEqualOrderByReservedAtAscIdAsc(
                bookId, ReservationStatus.READY, LocalDateTime.now())) {
            BookCopy held = r.getCopy();
            r.setCopy(null); r.setHoldUntil(null); r.setStatus(ReservationStatus.EXPIRED);
            if (held != null) offerToNext(held);
        }
    }

    public Optional<Reservation> readyFor(Long bookId, Long userId) {
        return reservations.findByUserIdOrderByReservedAtDesc(userId).stream()
            .filter(r -> r.getBook().getId().equals(bookId) &&
                r.getStatus() == ReservationStatus.READY &&
                r.getHoldUntil() != null && r.getHoldUntil().isAfter(LocalDateTime.now()))
            .findFirst();
    }
    public boolean hasWaitingQueue(Long bookId) {
        return reservations.existsByBookIdAndStatusIn(bookId,
            List.of(ReservationStatus.WAITING, ReservationStatus.REQUESTED));
    }
}
