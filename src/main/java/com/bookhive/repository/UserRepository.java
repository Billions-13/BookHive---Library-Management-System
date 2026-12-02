package com.bookhive.repository;

import com.bookhive.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select u from User u where u.id = :id")
    Optional<User> lockById(Long id);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select u from User u where u.email = :email")
    Optional<User> lockByEmail(String email);
    java.util.List<User> findByEnabledTrueAndRoleNameInOrderByFullNameAsc(java.util.Collection<com.bookhive.enums.RoleName> roles);
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    boolean existsByStudentCode(String code);
    boolean existsByStudentCodeAndIdNot(String code, Long id);
    boolean existsByEmailAndIdNot(String email, Long id);
}
