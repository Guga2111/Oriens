package com.oriens.oriens_api.auth;

import com.oriens.oriens_api.events.UserAccessChangedEvent;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.DefaultCookieSerializer;

import java.time.Clock;

/** Revocation and cleanup of web sessions; every removal deletes the row in PostgreSQL (ADR 018). */
public class WebSessions {
    private final JdbcIndexedSessionRepository repository;
    private final DefaultCookieSerializer cookie;
    private final JdbcTemplate db;
    private final Clock clock;

    WebSessions(JdbcIndexedSessionRepository repository, DefaultCookieSerializer cookie, JdbcTemplate db, Clock clock) {
        this.repository = repository;
        this.cookie = cookie;
        this.db = db;
        this.clock = clock;
    }

    static String principalName(long userId) {
        return Long.toString(userId);
    }

    /** Logout, role change and account deletion end the user's sessions on every device at once. */
    public void revokeAll(long userId) {
        repository.findByPrincipalName(principalName(userId)).keySet().forEach(repository::deleteById);
    }

    @EventListener
    public void onAccessChanged(UserAccessChangedEvent event) {
        revokeAll(event.userId());
    }

    /** Ends the caller's session, if any, and sends the cookie back with Max-Age=0 and its exact attributes. */
    public void endCurrent(HttpServletRequest request, HttpServletResponse response) {
        HttpSession session = request.getSession(false);
        // Invalidating makes the session filter expire the cookie itself; otherwise expire it here.
        if (session != null) session.invalidate();
        else cookie.writeCookieValue(new CookieSerializer.CookieValue(request, response, ""));
    }

    /** True once the 7-day absolute limit passed, whatever the recent activity. */
    boolean pastAbsoluteLimit(HttpSession session) {
        return clock.millis() - session.getCreationTime() >= SessionConfiguration.ABSOLUTE.toMillis();
    }

    /** Removes sessions past 16 h idle or 7 days of age, and login throttling windows already closed. */
    @Scheduled(cron = "0 */10 * * * *")
    @SchedulerLock(name = "web-session-cleanup", lockAtLeastFor = "PT1M", lockAtMostFor = "PT5M")
    public void cleanUp() {
        long now = clock.millis();
        db.update("DELETE FROM spring_session WHERE expiry_time < ? OR creation_time <= ?", now, now - SessionConfiguration.ABSOLUTE.toMillis());
        db.update("DELETE FROM mcp_rate_windows WHERE bucket LIKE 'auth:%' AND window_start < floor(extract(epoch from statement_timestamp())/60)::bigint - 1");
    }
}
