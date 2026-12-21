package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaCollection;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/** Every query carries the owner: a collection of another account is simply absent. */
public interface CollectionRepository extends JpaRepository<MediaCollection, Long> {
    Optional<MediaCollection> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    Page<MediaCollection> findByUserId(Long userId, Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from MediaCollection c where c.id = :id and c.userId = :ownerId")
    Optional<MediaCollection> lockOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);
}
