
package com.bookhive.repository;

import com.bookhive.entity.Fine;
import com.bookhive.enums.FineStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FineRepository
        extends JpaRepository<Fine, Long> {

    // Find fine by loan
    Optional<Fine> findByLoanId(Long loanId);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select f from Fine f where f.id = :id")
    Optional<Fine> lockById(Long id);

    // Check if a loan already has a fine
    boolean existsByLoanId(Long loanId);
    boolean existsByLoanCopyBatchBookIdAndStatus(Long bookId, FineStatus status);

    // Get all fines by status
    List<Fine> findByStatus(FineStatus status);

    // Get fines of a user
    List<Fine> findByLoanUserIdOrderByCreatedAtDesc(
            Long userId
    );

    // Get unpaid fines of a user
    List<Fine> findByLoanUserIdAndStatus(
            Long userId,
            FineStatus status
    );

    // Get paginated fines
    Page<Fine> findByStatus(
            FineStatus status,
            Pageable pageable
    );

    // Count fines by status
    long countByStatus(FineStatus status);
}
