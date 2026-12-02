package com.oriens.oriens_api.support;

import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestContext;
import org.springframework.test.context.support.AbstractTestExecutionListener;

/**
 * Closes a @PostgresTest class's context when the class ends, releasing its connections and any fixed server port
 * (the MCP tests bind 8764). Each class already has its own context and database. Registered in META-INF/spring.factories.
 */
public class PostgresTestContextCloser extends AbstractTestExecutionListener {
    @Override
    public void afterTestClass(TestContext testContext) {
        if (AnnotatedElementUtils.hasAnnotation(testContext.getTestClass(), PostgresTest.class))
            testContext.markApplicationContextDirty(DirtiesContext.HierarchyMode.EXHAUSTIVE);
    }

    @Override
    public int getOrder() {
        return LOWEST_PRECEDENCE;
    }
}
