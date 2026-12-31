package com.oriens.oriens_api.health;

import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

/** The same application for every class about plans, days, water and the summaries, so they share one context. */
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=off",
    "file.upload-dir=${java.io.tmpdir}/oriens-diet-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-diet-project",
    "file.upload-meal-dir=${java.io.tmpdir}/oriens-diet-meals"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@MockitoBean(types = {FileStorageService.class, FileStorageProjectService.class})
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
@interface DietTest {}
