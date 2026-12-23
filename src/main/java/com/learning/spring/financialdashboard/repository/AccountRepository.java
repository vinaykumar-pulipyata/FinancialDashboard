package com.learning.spring.financialdashboard.repository;

import com.learning.spring.financialdashboard.model.Account;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.learning.spring.financialdashboard.model.AccountType;
import com.learning.spring.financialdashboard.model.Currency;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {

    boolean existsByNameIgnoreCaseAndParentId(String name, Long parentId);

    boolean existsByNameIgnoreCaseAndParentIdIsNull(String name);

    boolean existsByParentId(Long parentId);

    boolean existsByType(AccountType type);

    boolean existsByCurrency(Currency currency);

    List<Account> findAllByOrderByLevelAscNameAsc();

    /** The account, locked until the surrounding transaction ends: two requests spending from it wait for each other (BalanceGuard). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.id = :id")
    Optional<Account> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") Long id);
}
