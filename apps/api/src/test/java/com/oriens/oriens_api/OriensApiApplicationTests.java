package com.oriens.oriens_api;

import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;

@PostgresTest
@SpringBootTest(properties={
    "JWT_SECRET=synthetic-context-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-context-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-context-project"
})
class OriensApiApplicationTests {
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Test void contextLoads() {}
}
