package com.bookhive.repository;

import com.bookhive.entity.Reservation;
import com.bookhive.enums.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.data.jpa.repository.Query;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {
    @Query("select r.book.id from Reservation r where r.id = :id")
    Optional<Long> bookIdForReservation(Long id);

    @Query("select distinct r.book.id from Reservation r where r.status = :status and r.holdUntil <= :now order by r.book.id")
    List<Long> booksWithExpiredHolds(ReservationStatus status, LocalDateTime now);

    List<Reservation> findByBookIdAndStatusAndHoldUntilLessThanEqualOrderByReservedAtAscIdAsc(
        Long bookId, ReservationStatus status, LocalDateTime now);
    Optional<Reservation> findFirstByBookIdAndStatusOrderByReservedAtAscIdAsc(Long bookId, ReservationStatus status);
    Optional<Reservation> findFirstByBookIdAndStatusInOrderByReservedAtAscIdAsc(Long bookId, Collection<ReservationStatus> statuses);
    boolean existsByBookIdAndUserIdAndStatusIn(Long bookId, Long userId, Collection<ReservationStatus> statuses);
    boolean existsByBookIdAndStatusIn(Long bookId, Collection<ReservationStatus> statuses);
    List<Reservation> findByUserIdOrderByReservedAtDesc(Long userId);
    @Query("SELECT r FROM Reservation r WHERE r.status = :status AND r.holdUntil < :time")
    List<Reservation> findByStatusAndHoldUntilBefore(ReservationStatus status, LocalDateTime time);
}
