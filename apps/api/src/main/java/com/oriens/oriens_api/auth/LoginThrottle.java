package com.oriens.oriens_api.auth;

import com.oriens.oriens_api.mcp.McpAuthorizations;
import com.oriens.oriens_api.mcp.McpRateLimiter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;

/**
 * Login attempts per client IP and per normalized e-mail, in the shared per-minute windows of McpRateLimiter
 * (Iorweth B2). The client IP is getRemoteAddr(), already resolved by Tomcat's RemoteIpValve from trusted proxies
 * only. Bucket keys carry SHA-256 hashes, so the table never holds an e-mail or IP in clear.
 */
public class LoginThrottle {
    private final McpRateLimiter windows;
    private final TransactionTemplate ownTransaction;
    private final int perIp;
    private final int perEmail;

    LoginThrottle(JdbcTemplate db, PlatformTransactionManager transactions, int perIp, int perEmail) {
        this.windows = new McpRateLimiter(db);
        this.ownTransaction = new TransactionTemplate(transactions);
        ownTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        ownTransaction.setTimeout(5);
        this.perIp = perIp;
        this.perEmail = perEmail;
    }

    boolean allow(String clientIp, String email) {
        return Boolean.TRUE.equals(ownTransaction.execute(status -> windows.acquire(Map.of(
            "auth:login:ip:" + McpAuthorizations.hash(clientIp), perIp,
            "auth:login:email:" + McpAuthorizations.hash(email), perEmail))));
    }

    /** Seconds until the current one-minute window closes. */
    static long retryAfterSeconds() {
        return 60 - java.time.Instant.now().getEpochSecond() % 60;
    }
}
