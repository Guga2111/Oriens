package com.oriens.oriens_api.configuration;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Runs the @Scheduled jobs. On unless oriens.scheduling.enabled is false, which only the tests set (Oriens #213). */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "oriens.scheduling.enabled", matchIfMissing = true)
@EnableScheduling
public class SchedulingConfiguration {}
