package com.oriens.oriens_api.support;

import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.env.MapPropertySource;
import org.springframework.test.context.ContextConfigurationAttributes;
import org.springframework.test.context.ContextCustomizer;
import org.springframework.test.context.ContextCustomizerFactory;
import org.springframework.test.context.MergedContextConfiguration;
import java.util.List;
import java.util.Map;

/** Points every @PostgresTest class at a fresh database. Registered in META-INF/spring.factories. */
public class PostgresTestContextCustomizerFactory implements ContextCustomizerFactory {
    @Override
    public ContextCustomizer createContextCustomizer(Class<?> testClass, List<ContextConfigurationAttributes> configAttributes) {
        return AnnotatedElementUtils.hasAnnotation(testClass, PostgresTest.class) ? new Customizer(testClass) : null;
    }

    /** Keyed by test class, so classes never share a cached context and its database. */
    private record Customizer(Class<?> testClass) implements ContextCustomizer {
        @Override
        public void customizeContext(ConfigurableApplicationContext context, MergedContextConfiguration config) {
            var database = TestDatabase.create();
            context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("postgresTest", Map.of(
                "spring.datasource.url", database.url(),
                "spring.datasource.username", database.username(),
                "spring.datasource.password", database.password(),
                "spring.datasource.hikari.maximum-pool-size", "5",
                "spring.jpa.hibernate.ddl-auto", "validate")));
        }
    }
}
