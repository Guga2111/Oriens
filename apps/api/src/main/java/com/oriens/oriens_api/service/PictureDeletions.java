package com.oriens.oriens_api.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.util.List;

/**
 * Removes the avatars and covers of a deleted account, which anyone with the URL can read. The request is a row
 * written with the deletion, so a crash or a disk failure leaves it for the scheduled retry.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PictureDeletions {
    /** An upload that started before the deletion may still write its file: look again before forgetting it. */
    static final Duration LATE_UPLOADS = Duration.ofMinutes(10);

    private record Pending(long id, String directory, long ownerId) {}
    private static final RowMapper<Pending> PENDING =
        (row, n) -> new Pending(row.getLong("id"), row.getString("directory"), row.getLong("owner_id"));

    private final JdbcTemplate db;
    private final FileStorageService profileFiles;
    private final FileStorageProjectService projectFiles;
    private final Clock clock;

    /**
     * Records every picture of the account and removes the files after the commit. Must run in the transaction of the
     * deletion, before the projects go. Projects deleted earlier left their covers behind; their creation receipts
     * still tell their ids.
     */
    void request(long userId) {
        Timestamp now = Timestamp.from(clock.instant());
        List<Pending> requested = db.query("""
            insert into picture_deletions (directory, owner_id, requested_at)
            select 'PROFILE', cast(? as bigint), cast(? as timestamptz)
            union select 'PROJECT', id, cast(? as timestamptz) from project where user_id = ?
            union select 'PROJECT', resource_id, cast(? as timestamptz) from creation_receipts
                where user_id = ? and operation = 'project:create'
            returning id, directory, owner_id""", PENDING, userId, now, now, userId, now, userId);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                requested.forEach(PictureDeletions.this::removeFiles);
            }
        });
    }

    /** Removes what is still pending. Fails when a file stays, so the job reports it; the row stays too. */
    public void retry() {
        List<Pending> pending = db.query("select id, directory, owner_id from picture_deletions order by id", PENDING);
        Timestamp settled = Timestamp.from(clock.instant().minus(LATE_UPLOADS));
        long failed = 0;
        for (Pending item : pending) {
            if (removeFiles(item)) db.update("delete from picture_deletions where id = ? and requested_at <= ?", item.id(), settled);
            else failed++;
        }
        if (failed > 0) throw new IllegalStateException("Pictures of " + failed + " deleted owners are still on disk");
    }

    private boolean removeFiles(Pending item) {
        try {
            if (item.directory().equals("PROFILE")) profileFiles.deleteAllOf(item.ownerId());
            else projectFiles.deleteAllOf(item.ownerId());
            return true;
        } catch (IOException | RuntimeException e) {
            log.warn("Could not remove the {} pictures of {}", item.directory(), item.ownerId(), e);
            return false;
        }
    }
}
