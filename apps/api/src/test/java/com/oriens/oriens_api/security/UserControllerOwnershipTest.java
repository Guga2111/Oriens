package com.oriens.oriens_api.security;

import com.oriens.oriens_api.support.SignedIn;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.entity.dto.UserView;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Real security chain over PostgreSQL: user routes must be scoped to the signed-in owner. */
@PostgresTest
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-ownership-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-ownership-project"
})
@AutoConfigureMockMvc
class UserControllerOwnershipTest {
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired JsonMapper mapper;

    User owner, stranger;
    RequestPostProcessor ownerToken, strangerToken;

    @BeforeEach
    void fixtures() {
        owner = user(UserRole.USER, "+5581999990000");
        stranger = user(UserRole.USER, null);
        ownerToken = jwt(owner);
        strangerToken = jwt(stranger);
    }

    @Test
    void otherUserGetsNotFoundOnEveryOwnedRouteAndOwnerDataStaysIntact() throws Exception {
        String base = "/api/v1/user/" + owner.getId();
        List<org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder<?>> attempts = List.of(
            get(base),
            patch(base).contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumber\":\"+5511988887777\"}"),
            get(base + "/preferences"),
            patch(base + "/preferences").contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"dark\",\"sound\":false}"),
            multipart(HttpMethod.PUT, base + "/avatar").file(avatar()),
            delete(base));

        for (org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder<?> attempt : attempts) {
            mvc.perform(as(attempt, strangerToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        }

        User intact = users.findById(owner.getId()).orElseThrow();
        assertThat(intact.getPhoneNumber()).isEqualTo("+5581999990000");
        assertThat(intact.getUserPreferences().getTheme()).isEqualTo("light");
        assertThat(intact.getUserPreferences().getSound()).isTrue();
        assertThat(intact.getProfileImageUrl()).isNull();
        verify(profileFiles, never()).storeFile(any(), anyLong());
    }

    @Test
    void nonExistentUserIdRespondsLikeAnotherUsersId() throws Exception {
        mvc.perform(as(get("/api/v1/user/" + (stranger.getId() + 10_000)), strangerToken))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void ownerStillManagesOwnAccount() throws Exception {
        String base = "/api/v1/user/" + owner.getId();
        mvc.perform(as(get(base), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(owner.getEmail()))
            .andExpect(jsonPath("$.password").doesNotExist());
        mvc.perform(as(patch(base).contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumber\":\"+5511988887777\"}"), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.phoneNumber").value("+5511988887777"));
        mvc.perform(as(get(base + "/preferences"), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.theme").value("light"));
        mvc.perform(as(patch(base + "/preferences").contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"dark\"}"), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.theme").value("dark"));
        mvc.perform(as(patch(base + "/preferences").contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"system\"}"), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.theme").value("system"));
        mvc.perform(as(get(base + "/preferences"), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.theme").value("system"));
        mvc.perform(as(get(base), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.userPreferences.theme").value("system"));

        when(profileFiles.storeFile(any(), eq(owner.getId()))).thenReturn(owner.getId() + "_avatar.png");
        mvc.perform(as(multipart(HttpMethod.PUT, base + "/avatar").file(avatar()), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value("http://localhost/profile-pictures/" + owner.getId() + "_avatar.png"));

        User updated = users.findById(owner.getId()).orElseThrow();
        assertThat(updated.getPhoneNumber()).isEqualTo("+5511988887777");
        assertThat(updated.getUserPreferences().getTheme()).isEqualTo("system");
        assertThat(updated.getProfileImageUrl()).endsWith(owner.getId() + "_avatar.png");

        mvc.perform(as(delete(base), ownerToken)).andExpect(status().isNoContent());
        assertThat(users.findById(owner.getId())).isEmpty();
    }

    @Test
    void ownerPhoneValidationStillAnswersBadRequest() throws Exception {
        String base = "/api/v1/user/" + owner.getId();
        mvc.perform(as(patch(base).contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumber\":\"81999990000\"}"), ownerToken))
            .andExpect(status().isBadRequest());
        mvc.perform(as(patch(base).contentType(MediaType.APPLICATION_JSON).content("{}"), ownerToken))
            .andExpect(status().isBadRequest());
        assertThat(users.findById(owner.getId()).orElseThrow().getPhoneNumber()).isEqualTo("+5581999990000");
    }

    @Test
    void emailLookupOnlyResolvesTheCallersOwnAccount() throws Exception {
        mvc.perform(as(get("/api/v1/user").param("email", owner.getEmail().toUpperCase()), ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(owner.getId()));
        mvc.perform(as(get("/api/v1/user").param("email", owner.getEmail()), strangerToken))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        mvc.perform(as(get("/api/v1/user").param("email", "nobody-" + UUID.randomUUID() + "@example.invalid"), strangerToken))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        String base = "/api/v1/user/" + owner.getId();
        mvc.perform(get(base)).andExpect(status().isUnauthorized());
        mvc.perform(delete(base).with(SignedIn.csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/user").param("email", owner.getEmail())).andExpect(status().isUnauthorized());
        assertThat(users.findById(owner.getId())).isPresent();
    }

    @Test
    void registrationStaysPublicAndIgnoresRoleInBody() throws Exception {
        String email = "new-" + UUID.randomUUID() + "@example.invalid";
        mvc.perform(post("/api/v1/user/register").with(SignedIn.csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Nova\",\"email\":\"" + email + "\",\"password\":\"synthetic\",\"role\":\"ADMIN\",\"id\":" + owner.getId() + "}"))
            .andExpect(status().isCreated());
        User created = users.findByEmail(email).orElseThrow();
        assertThat(created.getRole()).isEqualTo(UserRole.USER);
        assertThat(created.getId()).isNotEqualTo(owner.getId());
        assertThat(users.findById(owner.getId()).orElseThrow().getEmail()).isEqualTo(owner.getEmail());
    }

    @Test
    void adminRoutesRequireAdminRole() throws Exception {
        mvc.perform(as(get("/api/v1/user/admin/all-users"), strangerToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(as(get("/api/v1/user/admin/stats"), strangerToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(as(patch("/api/v1/user/admin/" + stranger.getId() + "/role/ADMIN"), strangerToken))
            .andExpect(status().isForbidden());
        assertThat(users.findById(stranger.getId()).orElseThrow().getRole()).isEqualTo(UserRole.USER);

        RequestPostProcessor adminToken = jwt(user(UserRole.ADMIN, null));
        mvc.perform(as(get("/api/v1/user/admin/all-users"), adminToken)).andExpect(status().isOk());
    }

    /** Task #179: user responses used to embed every task of the user (and of every user in the admin list). */
    @Test
    void userResponsesCarryTheAccountFieldsWithoutTasks() throws Exception {
        List<String> fields = List.of("id", "name", "email", "profileImageUrl", "phoneNumber", "userPreferences", "createdAt", "role");
        String base = "/api/v1/user/" + owner.getId();
        RequestPostProcessor adminToken = jwt(user(UserRole.ADMIN, null));
        List<JsonNode> bodies = List.of(
            read(as(get(base), ownerToken)),
            read(as(get("/api/v1/user").param("email", owner.getEmail()), ownerToken)),
            read(as(patch(base).contentType(MediaType.APPLICATION_JSON).content("{\"phoneNumber\":null}"), ownerToken)),
            read(as(patch("/api/v1/user/admin/" + stranger.getId() + "/role/USER"), adminToken)),
            read(as(get("/api/v1/user/admin/all-users"), adminToken)).get("content").get(0));
        for (JsonNode body : bodies) {
            assertThat(names(body)).containsExactlyElementsOf(fields);
            assertThat(names(body.get("userPreferences"))).containsExactly("notifications", "sound", "theme", "taskView");
        }
        assertThat(bodies.get(2).get("phoneNumber").isNull()).isTrue();
    }

    @Test
    void userViewWritesTheEntityJsonWithoutTasks() {
        User entity = users.findById(owner.getId()).orElseThrow();
        entity.setTasks(new java.util.HashSet<>());
        var before = (tools.jackson.databind.node.ObjectNode) mapper.valueToTree(entity);
        assertThat(before.has("tasks")).isTrue();
        before.remove("tasks");
        assertThat(mapper.writeValueAsString(UserView.of(entity))).isEqualTo(mapper.writeValueAsString(before));
    }

    @Test
    void registrationRequiresNameEmailAndPassword() throws Exception {
        for (String[] attempt : new String[][] {
                {"{\"email\":\"a@example.invalid\",\"password\":\"synthetic\"}", "name"},
                {"{\"name\":\" \",\"email\":\"a@example.invalid\",\"password\":\"synthetic\"}", "name"},
                {"{\"name\":\"Nova\",\"password\":\"synthetic\"}", "email"},
                {"{\"name\":\"Nova\",\"email\":\"a@example.invalid\"}", "password"}}) {
            mvc.perform(post("/api/v1/user/register").with(SignedIn.csrf()).contentType(MediaType.APPLICATION_JSON).content(attempt[0]))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.errors[0].field").value(attempt[1]));
        }
        assertThat(users.findByEmail("a@example.invalid")).isEmpty();
    }

    /** Task #341: the phone follows the rule of PATCH /user/{id}, and stays optional. */
    @Test
    void registrationRefusesAnInvalidEmailOrPhoneWithoutCreatingTheUser() throws Exception {
        long before = users.count();
        String valid = "b-" + UUID.randomUUID() + "@example.invalid";
        for (String[] attempt : new String[][] {
                {"sem-arroba", null, "email"}, {"a@", null, "email"}, {"a..b@example.invalid", null, "email"},
                {valid, "81999990000", "phoneNumber"}, {valid, "+0581999990000", "phoneNumber"},
                {valid, "+5581999990000123", "phoneNumber"}, {valid, "+55 81 99999-0000", "phoneNumber"}, {valid, "", "phoneNumber"}}) {
            register(attempt[0], attempt[1])
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.errors[0].field").value(attempt[2]));
        }
        assertThat(users.count()).isEqualTo(before);

        register(valid, "+5581999990000").andExpect(status().isCreated());
        assertThat(users.findByEmail(valid).orElseThrow().getPhoneNumber()).isEqualTo("+5581999990000");
        register("c-" + valid, null).andExpect(status().isCreated());
    }

    private org.springframework.test.web.servlet.ResultActions register(String email, String phoneNumber) throws Exception {
        var body = mapper.createObjectNode().put("name", "Nova").put("email", email).put("password", "synthetic").put("phoneNumber", phoneNumber);
        return mvc.perform(post("/api/v1/user/register").with(SignedIn.csrf()).contentType(MediaType.APPLICATION_JSON).content(body.toString()));
    }

    private JsonNode read(org.springframework.test.web.servlet.RequestBuilder request) throws Exception {
        return mapper.readTree(mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private static List<String> names(JsonNode node) {
        List<String> names = new java.util.ArrayList<>();
        node.propertyNames().forEach(names::add);
        return names;
    }

    private User user(UserRole role, String phoneNumber) {
        User u = new User();
        u.setName("Pessoa");
        u.setEmail(UUID.randomUUID() + "@example.invalid");
        u.setPassword("synthetic");
        u.setRole(role);
        u.setPhoneNumber(phoneNumber);
        u.setUserPreferences(new UserPreferences(true, true, "light", null));
        return users.save(u);
    }

    private RequestPostProcessor jwt(User u) {
        return SignedIn.as(u);
    }

    private static org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder<?> as(org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder<?> request, RequestPostProcessor token) {
        return request.with(token);
    }

    private static MockMultipartFile avatar() {
        return new MockMultipartFile("profileImage", "avatar.png", "image/png", new byte[] {1, 2, 3});
    }
}
