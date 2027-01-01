package com.oriens.oriens_api.controller;

import com.oriens.oriens_api.support.SignedIn;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.entity.Notification;
import com.oriens.oriens_api.entity.SupportTicket;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.NotificationRepository;
import com.oriens.oriens_api.repository.SupportTicketRepository;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Real security chain, method security and exception advice: ownership is 404, missing role is 403. */
@PostgresTest
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-access-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-access-project"
})
@AutoConfigureMockMvc
class NotificationSupportAccessTest {

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired NotificationRepository notifications;
    @Autowired SupportTicketRepository tickets;

    User owner;
    User stranger;
    User admin;

    @BeforeEach
    void fixtures() {
        owner = user(UserRole.USER);
        stranger = user(UserRole.USER);
        admin = user(UserRole.ADMIN);
    }

    // ----------------------------------------------------------------- notifications

    @Test
    void otherUserCannotReadOwnersNotifications() throws Exception {
        notification(owner);

        expectNotFound(get("/api/v1/notifications/user/" + owner.getId() + "/last-notifications"), stranger);
    }

    @Test
    void otherUserCannotMarkOwnersNotificationAsRead() throws Exception {
        Notification target = notification(owner);

        expectNotFound(post("/api/v1/notifications/" + target.getId() + "/read"), stranger);

        assertThat(notifications.findById(target.getId())).get().extracting(Notification::isRead).isEqualTo(false);
    }

    @Test
    void otherUserCannotMarkAllOrClearOwnersNotifications() throws Exception {
        Notification target = notification(owner);

        expectNotFound(patch("/api/v1/notifications/user/" + owner.getId() + "/read-all"), stranger);
        expectNotFound(delete("/api/v1/notifications/user/" + owner.getId()), stranger);

        assertThat(notifications.findById(target.getId())).get().extracting(Notification::isRead).isEqualTo(false);
    }

    @Test
    void ownerManagesOwnNotifications() throws Exception {
        Notification first = notification(owner);
        Notification second = notification(owner);
        Notification foreign = notification(stranger);

        mvc.perform(as(get("/api/v1/notifications/user/" + owner.getId() + "/last-notifications"), owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));

        mvc.perform(as(post("/api/v1/notifications/" + first.getId() + "/read"), owner)).andExpect(status().isOk());
        assertThat(notifications.findById(first.getId())).get().extracting(Notification::isRead).isEqualTo(true);

        mvc.perform(as(patch("/api/v1/notifications/user/" + owner.getId() + "/read-all"), owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$.updatedCount").value(1));
        mvc.perform(as(delete("/api/v1/notifications/user/" + owner.getId()), owner))
            .andExpect(status().isNoContent()).andExpect(content().string(""));

        assertThat(notifications.findById(first.getId())).isEmpty();
        assertThat(notifications.findById(second.getId())).isEmpty();
        assertThat(notifications.findById(foreign.getId())).get().extracting(Notification::isRead).isEqualTo(false);
    }

    // ----------------------------------------------------------------- support tickets

    @Test
    void otherUserCannotReadOwnersTicketOrListings() throws Exception {
        SupportTicket target = ticket(owner);

        expectNotFound(get("/api/v1/support/ticket/" + target.getId()), stranger);
        expectNotFound(get("/api/v1/support/user/" + owner.getId() + "/tickets/count/open"), stranger);
    }

    @Test
    void otherUserCannotOpenTicketOnOwnersBehalf() throws Exception {
        expectNotFound(post("/api/v1/support/user/" + owner.getId() + "/ticket")
            .contentType("application/json").content("{\"subject\":\"Ajuda\",\"message\":\"Texto\"}"), stranger);

        assertThat(tickets.countByUserIdAndStatus(owner.getId(), TicketStatus.OPEN)).isZero();
    }

    @Test
    void ownerOpensAndReadsOwnTickets() throws Exception {
        String created = mvc.perform(as(post("/api/v1/support/user/" + owner.getId() + "/ticket")
                .contentType("application/json").content("{\"subject\":\"Ajuda\",\"message\":\"Texto\"}"), owner))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("OPEN"))
            .andReturn().getResponse().getContentAsString();
        long id = new tools.jackson.databind.ObjectMapper().readTree(created).get("id").asLong();

        mvc.perform(as(get("/api/v1/support/ticket/" + id), owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));
        mvc.perform(as(get("/api/v1/support/user/" + owner.getId() + "/tickets/count/open"), owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$").value(1));
    }

    @Test
    void nonAdminCannotUseAdminTicketActions() throws Exception {
        SupportTicket target = ticket(owner);

        expectForbidden(get("/api/v1/support/admin/tickets"), owner);
        expectForbidden(get("/api/v1/support/admin/stats"), owner);
        expectForbidden(patch("/api/v1/support/ticket/" + target.getId() + "/status").param("status", "CLOSED"), owner);
        expectForbidden(patch("/api/v1/support/ticket/" + target.getId() + "/priority").param("priority", "2"), owner);

        SupportTicket unchanged = tickets.findById(target.getId()).orElseThrow();
        assertThat(unchanged.getStatus()).isEqualTo(TicketStatus.OPEN);
        assertThat(unchanged.getPriority()).isEqualTo(Priority.MEDIUM);
    }

    @Test
    void adminManagesAnyTicket() throws Exception {
        SupportTicket target = ticket(owner);

        mvc.perform(as(get("/api/v1/support/admin/tickets"), admin)).andExpect(status().isOk());
        mvc.perform(as(patch("/api/v1/support/ticket/" + target.getId() + "/status").param("status", "IN_PROGRESS"), admin))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        mvc.perform(as(patch("/api/v1/support/ticket/" + target.getId() + "/priority").param("priority", "2"), admin))
            .andExpect(status().isOk()).andExpect(jsonPath("$.priority").value("HIGH"));
        expectNotFound(patch("/api/v1/support/ticket/" + Long.MAX_VALUE + "/status").param("status", "CLOSED"), admin);
    }

    // ----------------------------------------------------------------- retired lists

    /** The access rule still comes first: only who could read the list learns that it is gone. */
    @Test
    void retiredListsAnswerGoneOnlyToWhoCouldReadThem() throws Exception {
        for (String own : List.of("/api/v1/notifications/user/" + owner.getId(), "/api/v1/support/user/" + owner.getId() + "/tickets",
                "/api/v1/support/user/" + owner.getId() + "/tickets/status/OPEN")) {
            expectGone(get(own), owner);
            expectNotFound(get(own), stranger);
        }
        for (String path : List.of("/api/v1/support/tickets/admin", "/api/v1/support/admin/tickets/status/OPEN")) {
            expectGone(get(path), admin);
            expectForbidden(get(path), owner);
        }
    }

    // ----------------------------------------------------------------- helpers

    private void expectGone(MockHttpServletRequestBuilder request, User who) throws Exception {
        mvc.perform(as(request, who)).andExpect(status().isGone()).andExpect(jsonPath("$.code").value("CLIENT_UPGRADE_REQUIRED"));
    }

    private void expectNotFound(MockHttpServletRequestBuilder request, User who) throws Exception {
        mvc.perform(as(request, who)).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    private void expectForbidden(MockHttpServletRequestBuilder request, User who) throws Exception {
        mvc.perform(as(request, who)).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    private RequestBuilder as(MockHttpServletRequestBuilder request, User who) {
        return request.with(SignedIn.as(who));
    }

    private User user(UserRole role) {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        user.setRole(role);
        return users.save(user);
    }

    private Notification notification(User user) {
        return notifications.save(new Notification("Tarefa vence hoje", user));
    }

    private SupportTicket ticket(User user) {
        return tickets.save(SupportTicket.builder()
            .subject("Ajuda").message("Texto").userEmail(user.getEmail())
            .status(TicketStatus.OPEN).priority(Priority.MEDIUM).user(user).build());
    }
}
