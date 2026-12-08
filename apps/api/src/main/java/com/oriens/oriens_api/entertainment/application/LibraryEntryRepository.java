package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.LibraryEntry;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/** Every query carries the owner: an entry of another account is simply absent. */
public interface LibraryEntryRepository extends JpaRepository<LibraryEntry, Long> {
    Optional<LibraryEntry> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndMediaItemId(Long userId, Long mediaItemId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from LibraryEntry e where e.id = :id and e.userId = :ownerId")
    Optional<LibraryEntry> lockOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);
}
