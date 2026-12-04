package com.oriens.oriens_api.security;

import com.oriens.oriens_api.support.WebSessionStubs;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import static com.oriens.oriens_api.support.SignedIn.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** E-mail delivery was removed; the former anonymous password-recovery routes must not stay public. */
@WebMvcTest(controllers = PasswordRecoveryRemovedTest.Probe.class)
@Import({PasswordRecoveryRemovedTest.Probe.class, SecurityConfig.class, WebSessionStubs.class, com.oriens.oriens_api.CorsConfig.class})
class PasswordRecoveryRemovedTest {
    /** Answers 200 if security ever lets anonymous requests reach these paths again. */
    @RestController
    static class Probe {
        @PostMapping({"/api/auth/forgot-password", "/api/auth/reset-password"})
        String reachable() {
            return "reachable";
        }
    }

    @Autowired MockMvc mvc;

    @Test
    void formerRecoveryRoutesRequireAuthentication() throws Exception {
        for (String path : new String[]{"/api/auth/forgot-password", "/api/auth/reset-password"}) {
            mvc.perform(post(path).with(csrf()).contentType("application/json").content("{}"))
                    .andExpect(status().isUnauthorized());
        }
    }
}
