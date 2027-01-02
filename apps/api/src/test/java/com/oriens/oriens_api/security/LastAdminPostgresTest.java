package com.oriens.oriens_api.security;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Task #341: no role change leaves the system without an administrator, not even two at the same time. */
@PostgresTest
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-last-admin-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-last-admin-project"
})
@AutoConfigureMockMvc
class LastAdminPostgresTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired JdbcTemplate db;
    @Autowired DataSource dataSource;
    User admin;

    @BeforeEach
    void onlyOneAdmin() {
        db.update("DELETE FROM users");
        admin = user(UserRole.ADMIN);
        user(UserRole.USER);
    }

    @Test
    void theOnlyAdministratorCannotBeDemoted() throws Exception {
        mvc.perform(patch(role(admin, "USER")).with(SignedIn.as(admin)))
            .andExpect(status().isConflict())
            .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("LAST_ADMIN"))
            .andExpect(jsonPath("$.detail").value("Esta é a única conta de administrador. Promova outra antes de mudar este papel."));
        assertThat(admins()).containsExactly(admin.getId());
    }

    @Test
    void withTwoAdministratorsOneCanBeDemotedAndTheOtherStays() throws Exception {
        User second = user(UserRole.ADMIN);
        assertThat(change(admin, second, "USER").getStatus()).isEqualTo(200);
        assertThat(admins()).containsExactly(admin.getId());
        assertThat(change(admin, admin, "USER").getStatus()).isEqualTo(409);
        assertThat(admins()).containsExactly(admin.getId());
    }

    @Test
    void theOnlyAdministratorStillChangesOtherRoles() throws Exception {
        User ordinary = user(UserRole.USER);
        assertThat(change(admin, admin, "ADMIN").getStatus()).isEqualTo(200);
        assertThat(change(admin, ordinary, "USER").getStatus()).isEqualTo(200);
        assertThat(change(admin, ordinary, "ADMIN").getStatus()).isEqualTo(200);
        assertThat(admins()).containsExactly(admin.getId(), ordinary.getId());
        mvc.perform(patch("/api/v1/user/admin/" + (ordinary.getId() + 10_000) + "/role/USER").with(SignedIn.as(admin)))
            .andExpect(status().isNotFound());
    }

    @Test
    void twoAdministratorsSteppingDownTogetherLeaveOne() throws Exception {
        User second = user(UserRole.ADMIN);
        assertOneDemotionWins(admin, admin, second, second);
    }

    @Test
    void twoAdministratorsDemotingEachOtherLeaveOne() throws Exception {
        User second = user(UserRole.ADMIN);
        assertOneDemotionWins(admin, second, second, admin);
    }

    /** Holds both rows until the two requests wait for a lock, so their transactions are open at the same time. */
    private void assertOneDemotionWins(User firstCaller, User firstTarget, User secondCaller, User secondTarget) throws Exception {
        CompletableFuture<MockHttpServletResponse> first, second;
        try (Connection holder = dataSource.getConnection(); Statement sql = holder.createStatement()) {
            holder.setAutoCommit(false);
            sql.execute("SELECT id FROM users WHERE role = 'ADMIN' FOR UPDATE");
            first = CompletableFuture.supplyAsync(() -> change(firstCaller, firstTarget, "USER"));
            second = CompletableFuture.supplyAsync(() -> change(secondCaller, secondTarget, "USER"));
            awaitTwoWaiting();
            holder.rollback();
        }
        List<Integer> answers = List.of(first.get(20, TimeUnit.SECONDS).getStatus(), second.get(20, TimeUnit.SECONDS).getStatus());
        assertThat(admins()).as("administrators left after %s", answers).hasSize(1);
        assertThat(answers).containsExactlyInAnyOrder(200, 409);
    }

    private void awaitTwoWaiting() throws InterruptedException {
        Instant limit = Instant.now().plus(Duration.ofSeconds(20));
        long waiting = 0;
        while (waiting < 2 && Instant.now().isBefore(limit)) {
            waiting = db.queryForObject("""
                SELECT count(*) FROM pg_stat_activity
                WHERE datname = current_database() AND wait_event_type = 'Lock'""", Long.class);
            Thread.sleep(20);
        }
        assertThat(waiting).as("role changes waiting for a lock").isEqualTo(2);
    }

    private MockHttpServletResponse change(User caller, User target, String role) {
        try {
            return mvc.perform(patch(role(target, role)).with(SignedIn.as(caller))).andReturn().getResponse();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static String role(User target, String role) {
        return "/api/v1/user/admin/" + target.getId() + "/role/" + role;
    }

    private List<Long> admins() {
        return db.queryForList("SELECT id FROM users WHERE role = 'ADMIN' ORDER BY id", Long.class);
    }

    private User user(UserRole role) {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        user.setRole(role);
        return users.save(user);
    }
}
