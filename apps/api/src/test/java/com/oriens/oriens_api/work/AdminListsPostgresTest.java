package com.oriens.oriens_api.work;

import com.oriens.oriens_api.entity.SupportTicket;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.SupportTicketRepository;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static com.oriens.oriens_api.security.ApiPrefix.V1;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** Task #178, G4: the two admin lists are paged by the server, at /api/v1 and at the old path. */
@PostgresTest
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false", "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-admin-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-admin-project"
})
@AutoConfigureMockMvc
class AdminListsPostgresTest {
    private static final String TICKETS = "/support/admin/tickets", USERS = "/user/admin/all-users";

    @Autowired MockMvc mvc;
    @Autowired JsonMapper json;
    @Autowired UserRepository users;
    @Autowired SupportTicketRepository tickets;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory emf;
    User admin;

    @BeforeEach
    void onlyOneAdmin() {
        db.update("DELETE FROM support_tickets");
        db.update("DELETE FROM users");
        admin = user(UserRole.ADMIN);
    }

    @Test
    void listsDefaultToTwentyPerPageAtBothPrefixes() throws Exception {
        for (int i = 0; i < 21; i++) ticket(user(UserRole.USER), TicketStatus.OPEN);
        for (String prefix : List.of("", V1)) {
            JsonNode first = page(prefix + TICKETS);
            assertThat(first.get("content")).hasSize(20);
            assertThat(first.get("size").asInt()).isEqualTo(20);
            assertThat(first.get("number").asInt()).isZero();
            assertThat(first.get("totalElements").asLong()).isEqualTo(21);
            assertThat(first.get("totalPages").asInt()).isEqualTo(2);
            assertThat(page(prefix + TICKETS + "?page=1").get("content")).hasSize(1);

            assertThat(page(prefix + USERS).get("content")).hasSize(20);
            assertThat(page(prefix + USERS).get("totalElements").asLong()).isEqualTo(22);
            assertThat(page(prefix + USERS + "?page=1").get("content")).hasSize(2);
        }
    }

    @Test
    void invalidPagesAndFiltersAnswer400() throws Exception {
        for (String route : List.of(TICKETS, V1 + TICKETS, USERS, V1 + USERS)) {
            for (String query : List.of("page=-1", "size=0", "size=-1", "size=101", "page=x", "size=x", "page=2147483647&size=100"))
                assertThat(answer(route + "?" + query, admin, 400).get("code").asString()).as(route + query).isEqualTo("INVALID_REQUEST");
            assertThat(page(route + "?size=100").get("size").asInt()).isEqualTo(100);
        }
        assertThat(answer(TICKETS + "?status=UNKNOWN", admin, 400).get("code").asString()).isEqualTo("INVALID_REQUEST");
    }

    @Test
    void aPageBeyondTheLastIsEmptyAndKeepsTheTotals() throws Exception {
        ticket(admin, TicketStatus.OPEN);
        for (String route : List.of(TICKETS, USERS)) {
            JsonNode beyond = page(route + "?page=5");
            assertThat(beyond.get("content")).isEmpty();
            assertThat(beyond.get("totalElements").asLong()).isEqualTo(1);
            assertThat(beyond.get("totalPages").asInt()).isEqualTo(1);
        }
    }

    /** Tickets of the same instant keep one order, so no ticket repeats or disappears between pages. */
    @Test
    void ticketsComeNewestFirstWithTheIdAsTieBreaker() throws Exception {
        long oldest = ticket(admin, TicketStatus.OPEN), tieA = ticket(admin, TicketStatus.CLOSED), tieB = ticket(admin, TicketStatus.OPEN),
            newest = ticket(admin, TicketStatus.OPEN);
        createdAt("2026-12-01T10:00", oldest);
        createdAt("2026-12-02T10:00", tieA, tieB);
        createdAt("2026-12-03T10:00", newest);
        // An update moves the row in the table; the order must not follow it.
        db.update("UPDATE support_tickets SET subject = 'Outro' WHERE id = ?", tieB);

        assertThat(walk(TICKETS + "?size=1")).containsExactly(newest, tieB, tieA, oldest);
        assertThat(ids(page(TICKETS))).containsExactly(newest, tieB, tieA, oldest);
    }

    @Test
    void usersComeByIdEvenAfterAnUpdate() throws Exception {
        long second = user(UserRole.USER).getId(), third = user(UserRole.USER).getId();
        db.update("UPDATE users SET role = 'ADMIN' WHERE id = ?", second);
        assertThat(walk(USERS + "?size=1")).containsExactly(admin.getId(), second, third);
    }

    @Test
    void theStatusFilterRunsInTheQueryAndCountsOnlyItsTickets() throws Exception {
        for (int i = 0; i < 3; i++) ticket(admin, TicketStatus.OPEN);
        long closed = ticket(admin, TicketStatus.CLOSED);
        for (int i = 0; i < 3; i++) ticket(admin, TicketStatus.OPEN);

        JsonNode page = page(TICKETS + "?status=CLOSED&size=1");
        assertThat(ids(page)).containsExactly(closed);
        assertThat(page.get("totalElements").asLong()).isEqualTo(1);
        assertThat(page(TICKETS + "?status=OPEN&size=4").get("totalPages").asInt()).isEqualTo(2);
        assertThat(page(TICKETS + "?status=IN_PROGRESS").get("totalElements").asLong()).isZero();
        assertThat(page(TICKETS).get("totalElements").asLong()).isEqualTo(7);
    }

    @Test
    void userTotalsCountEveryAccountByRole() throws Exception {
        for (int i = 0; i < 25; i++) user(UserRole.USER);
        user(UserRole.ADMIN);
        for (String prefix : List.of("", V1)) {
            JsonNode totals = answer(prefix + "/user/admin/stats", admin, 200);
            assertThat(totals.toString()).isEqualTo("{\"total\":27,\"users\":25,\"admins\":2}");
        }
    }

    @Test
    void ordinaryUsersAreForbidden() throws Exception {
        User ordinary = user(UserRole.USER);
        for (String path : List.of(TICKETS, USERS, "/user/admin/stats", TICKETS + "?size=0"))
            for (String prefix : List.of("", V1))
                assertThat(answer(prefix + path, ordinary, 403).get("code").asString()).as(prefix + path).isEqualTo("FORBIDDEN");
    }

    @Test
    void listsReadInAFixedNumberOfQueriesWhateverThePageSize() throws Exception {
        for (int i = 0; i < 25; i++) ticket(user(UserRole.USER), TicketStatus.OPEN);
        for (String route : List.of(TICKETS + "?status=OPEN&", TICKETS + "?", USERS + "?"))
            assertThat(queries(route + "size=20")).as(route).isEqualTo(queries(route + "size=1")).isEqualTo(2);
        assertThat(queries("/user/admin/stats")).isEqualTo(1);
    }

    private long queries(String path) throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.clear();
        answer(path, admin, 200);
        return stats.getPrepareStatementCount();
    }

    /** Every id, reading one page after the other. */
    private List<Long> walk(String path) throws Exception {
        List<Long> found = new ArrayList<>();
        for (int page = 0; ; page++) {
            JsonNode body = page(path + "&page=" + page);
            found.addAll(ids(body));
            if (body.get("last").asBoolean()) return found;
        }
    }

    private static List<Long> ids(JsonNode page) {
        return page.get("content").valueStream().map(row -> row.get("id").asLong()).toList();
    }

    private JsonNode page(String path) throws Exception { return answer(path, admin, 200); }

    private JsonNode answer(String path, User who, int status) throws Exception {
        var response = mvc.perform(get(path).with(SignedIn.as(who))).andReturn().getResponse();
        assertThat(response.getStatus()).as(path + " " + response.getContentAsString()).isEqualTo(status);
        return json.readTree(response.getContentAsString());
    }

    private void createdAt(String instant, long... ids) {
        for (long id : ids) db.update("UPDATE support_tickets SET created_at = ?::timestamp WHERE id = ?", instant, id);
    }

    private User user(UserRole role) {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        user.setRole(role);
        return users.save(user);
    }

    private long ticket(User user, TicketStatus status) {
        return tickets.save(SupportTicket.builder().subject("Ajuda").message("Texto").userEmail(user.getEmail())
            .status(status).priority(Priority.MEDIUM).user(user).build()).getId();
    }
}
