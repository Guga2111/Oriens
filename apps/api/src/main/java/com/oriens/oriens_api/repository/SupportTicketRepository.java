package com.oriens.oriens_api.repository;

import com.oriens.oriens_api.entity.SupportTicket;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SupportTicketRepository extends CrudRepository<SupportTicket, Long> {

    Optional<SupportTicket> findByIdAndUserId(Long id, Long userId);

    @Query("SELECT s FROM SupportTicket s WHERE (:status IS NULL OR s.status = :status)")
    Page<SupportTicket> findPage(@Param("status") TicketStatus status, Pageable pageable);

    @Query("SELECT COUNT(s) FROM SupportTicket s WHERE s.user.id = :userId AND s.status = :status")
    long countByUserIdAndStatus(@Param("userId") Long userId, @Param("status") TicketStatus status);

    @Query("SELECT s FROM SupportTicket s ORDER BY s.createdAt DESC")
    List<SupportTicket> findAllTicketsOrderByCreatedAtDesc();
}
