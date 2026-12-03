package com.oriens.oriens_api.contract;

import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The production profile never serves the OpenAPI contract, even to a request that skips authentication. */
@ActiveProfiles("prod")
@PostgresTest
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-contract-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-contract-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-contract-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-contract-tasks"
})
@AutoConfigureMockMvc(addFilters = false)
class OpenApiProductionTest {
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired MockMvc mvc;

    @Test
    void productionDoesNotServeTheContract() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
    }
}
