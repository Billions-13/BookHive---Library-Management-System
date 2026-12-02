package com.bookhive.repository;

import com.bookhive.entity.Book;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface BookRepository extends JpaRepository<Book, Long>, JpaSpecificationExecutor<Book> {
    boolean existsByIsbn(String isbn);
    boolean existsByIsbnAndIdNot(String isbn, Long id);
    long countByActiveTrue();
    org.springframework.data.domain.Page<Book> findByActiveFalse(org.springframework.data.domain.Pageable pageable);
    java.util.List<Book> findTop3ByActiveTrueOrderByIdDesc();
    java.util.List<Book> findByActiveTrueOrderByTitleAscIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Book b where b.id = :id")
    Optional<Book> lockById(@Param("id") Long id);
}
