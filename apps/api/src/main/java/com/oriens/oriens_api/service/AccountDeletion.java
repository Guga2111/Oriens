package com.oriens.oriens_api.service;

import com.oriens.oriens_api.exception.UserNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Deletes an account and everything it owns (Oriens #206). The foreign keys to users are mostly RESTRICT, which
 * protects ordinary deletions, so children go first here. A new table with account data belongs in this list, unless
 * its foreign key cascades: AccountDeletionPostgresTest fails until it is covered.
 *
 * <p>Left to others: task_attachments, whose rows and files TaskAttachmentService removes once the task is gone, and
 * the web sessions, which the caller revokes.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AccountDeletion {
    /**
     * The account row first, as every creation locks it. The other parents have children without a foreign key to
     * users: a child being inserted now would otherwise be missed by its DELETE and then block the parent's.
     */
    private static final List<String> PARENT_LOCKS = List.of(
        "select id from project where user_id = ? order by id for update",
        "select id from goals where user_id = ? order by id for update",
        "select id from habits where user_id = ? order by id for update",
        "select id from financial_entry where user_id = ? order by id for update");

    private static final List<String> CHILDREN_FIRST = List.of(
        // The default columns point back at project_columns.
        "update project set default_pending_column_id = null, default_completed_column_id = null where user_id = ?",
        "delete from tasks where user_id = ?",
        "delete from task_labels where user_id = ?",
        "delete from habit_executions where user_id = ?",
        "delete from habit_pauses where user_id = ?",
        "delete from habit_schedules where user_id = ?",
        "delete from habits where user_id = ?",
        "delete from goal_milestones where user_id = ?",
        "delete from goals where user_id = ?",
        "delete from project_objectives where project_id in (select id from project where user_id = ?)",
        "delete from project_columns where project_id in (select id from project where user_id = ?)",
        "delete from project where user_id = ?",
        "delete from investments where user_id = ?",
        "delete from financial_occurrences where parent_entry_id in (select id from financial_entry where user_id = ?)",
        "delete from financial_entry where user_id = ? and parent_entry_id is not null",
        "delete from financial_entry where user_id = ?",
        "delete from tags where user_id = ?",
        "delete from notifications where user_id = ?",
        "delete from support_tickets where user_id = ?",
        "delete from creation_receipts where user_id = ?",
        // Cascades to the home page, entertainment, Health and MCP tables.
        "delete from users where id = ?");

    private final JdbcTemplate db;
    private final PictureDeletions pictures;

    @Transactional
    public void delete(Long userId) {
        if (db.queryForList("select id from users where id = ? for update", Long.class, userId).isEmpty())
            throw new UserNotFoundException(userId);
        try {
            PARENT_LOCKS.forEach(sql -> db.queryForList(sql, Long.class, userId));
            pictures.request(userId);
            CHILDREN_FIRST.forEach(sql -> db.update(sql, userId));
        } catch (DataIntegrityViolationException e) {
            // Answers 409 like any conflict, but no retry solves it: a table is missing from the list above.
            log.error("Account {} could not be deleted", userId, e);
            throw e;
        }
        log.info("Account {} deleted", userId);
    }
}
