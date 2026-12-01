package com.oriens.oriens_api.contract;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.oriens.oriens_api.entity.SupportTicket;
import com.oriens.oriens_api.entity.Tag;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.SupportTicketView;
import com.oriens.oriens_api.entity.dto.financial.TagView;
import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Support and tag endpoints return views instead of entities, with the JSON the client already reads. */
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-contract-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "spring.datasource.url=jdbc:h2:mem:supporttagviews;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "file.upload-dir=${java.io.tmpdir}/oriens-views-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-views-project"
})
@AutoConfigureMockMvc
class SupportAndTagViewsTest {
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired MockMvc mvc;
    @Autowired JsonMapper mapper;
    @Autowired Algorithm jwtAlgorithm;
    @Autowired UserRepository users;
    User user;
    String token;

    @BeforeEach
    void signIn() {
        user = new User(); user.setName("Pessoa"); user.setEmail(UUID.randomUUID() + "@example.invalid"); user.setPassword("synthetic");
        user = users.save(user);
        token = "Bearer " + JWT.create().withSubject(user.getEmail()).withClaim("role", "ADMIN")
            .withExpiresAt(new Date(System.currentTimeMillis() + 60000)).sign(jwtAlgorithm);
    }

    @Test
    void viewsWriteTheSameJsonAsTheEntities() {
        var ticket = SupportTicket.builder().id(7L).subject("S").message("M").userEmail("p@example.invalid")
            .status(TicketStatus.OPEN).priority(Priority.HIGH).createdAt(LocalDateTime.of(2026, 12, 1, 10, 0))
            .updatedAt(LocalDateTime.of(2026, 12, 1, 11, 0)).user(user).build();
        assertThat(mapper.writeValueAsString(SupportTicketView.of(ticket))).isEqualTo(mapper.writeValueAsString(ticket));
        var tag = new Tag(3L, user.getId(), "Mercado", "#112233", false, true, null, LocalDateTime.of(2026, 12, 1, 10, 0));
        assertThat(mapper.writeValueAsString(TagView.of(tag))).isEqualTo(mapper.writeValueAsString(tag));
    }

    @Test
    void ticketAndTagEndpointsKeepTheirFields() throws Exception {
        JsonNode created = json(mvc.perform(post("/support/user/" + user.getId() + "/ticket").header("Authorization", token)
            .contentType("application/json").content("{\"subject\":\" Ajuda \",\"message\":\"Texto\"}")).andReturn().getResponse(), 201);
        assertThat(names(created)).containsExactly("id", "subject", "message", "userEmail", "status", "priority", "createdAt", "updatedAt");
        assertThat(created.get("subject").asString()).isEqualTo("Ajuda");
        assertThat(created.get("priority").asString()).isEqualTo("MEDIUM");
        JsonNode listed = json(mvc.perform(get("/support/user/" + user.getId() + "/tickets").header("Authorization", token))
            .andReturn().getResponse(), 200);
        assertThat(listed.get(0)).isEqualTo(created);
        JsonNode tag = json(mvc.perform(post("/financial/user/" + user.getId() + "/tags").header("Authorization", token)
            .contentType("application/json").content("{\"name\":\"Mercado\",\"color\":\"#112233\"}")).andReturn().getResponse(), 201);
        assertThat(names(tag)).containsExactly("id", "userId", "name", "color", "isDefault", "allowNegative", "systemKey", "createdAt");
    }

    @Test
    void invalidTicketsAnswer400WithTheField() throws Exception {
        for (String body : List.of("{\"message\":\"Texto\"}", "{\"subject\":\"   \",\"message\":\"Texto\"}",
                                   "{\"subject\":\"" + "a".repeat(256) + "\",\"message\":\"Texto\"}")) {
            JsonNode error = json(mvc.perform(post("/support/user/" + user.getId() + "/ticket").header("Authorization", token)
                .contentType("application/json").content(body)).andReturn().getResponse(), 400);
            assertThat(error.get("code").asString()).isEqualTo("INVALID_REQUEST");
            assertThat(error.get("fieldErrors").get(0).get("field").asString()).isEqualTo("subject");
        }
        JsonNode error = json(mvc.perform(post("/support/user/" + user.getId() + "/ticket").header("Authorization", token)
            .contentType("application/json").content("{\"subject\":\"Ajuda\"}")).andReturn().getResponse(), 400);
        assertThat(error.get("fieldErrors").get(0).get("field").asString()).isEqualTo("message");
    }

    private JsonNode json(org.springframework.mock.web.MockHttpServletResponse response, int status) throws Exception {
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(status);
        return mapper.readTree(response.getContentAsString());
    }

    private static List<String> names(JsonNode node) {
        var names = new ArrayList<String>();
        node.propertyNames().forEach(names::add);
        return names;
    }
}
