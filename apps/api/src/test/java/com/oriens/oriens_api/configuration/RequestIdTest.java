package com.oriens.oriens_api.configuration;

import org.apache.catalina.Valve;
import org.apache.catalina.connector.Request;
import org.apache.catalina.connector.Response;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RequestIdTest {
    private final Valve next = mock(Valve.class);
    private final Response response = mock(Response.class);
    private final RequestIdValve valve = new RequestIdValve();

    RequestIdTest() {
        valve.setNext(next);
    }

    @AfterEach
    void clear() {
        MDC.clear();
    }

    @Test
    void theIdentifierLeavesTheThreadEvenWhenTheRequestFails() throws Exception {
        doAnswer(call -> {
            assertThat(MDC.get(RequestId.MDC_KEY)).isNotNull();
            throw new IOException("synthetic");
        }).when(next).invoke(any(), any());
        assertThatThrownBy(() -> valve.invoke(mock(Request.class), response)).isInstanceOf(IOException.class);
        assertThat(MDC.get(RequestId.MDC_KEY)).isNull();
    }

    @Test
    void twoRequestsOnTheSameThreadHaveDifferentIdentifiersAndNeitherReadsTheCallersHeader() throws Exception {
        String[] seen = new String[2];
        for (int i = 0; i < 2; i++) {
            int turn = i;
            Request request = mock(Request.class);
            doAnswer(call -> seen[turn] = RequestId.current()).when(next).invoke(any(), any());
            valve.invoke(request, response);
            verify(response).setHeader(RequestId.HEADER, seen[turn]);
            verify(request, never()).getHeader(any());
        }
        assertThat(seen[0]).isNotEqualTo(seen[1]);
        assertThat(seen).allSatisfy(id -> assertThat(UUID.fromString(id)).hasToString(id));
    }

    @Test
    void workSubmittedByARequestCarriesItsIdentifierToAnotherThread() {
        try (var executor = RequestId.newVirtualThreadExecutor()) {
            String id = UUID.randomUUID().toString();
            var submitted = RequestId.within(id, () -> CompletableFuture.supplyAsync(() -> MDC.get(RequestId.MDC_KEY), executor));
            assertThat(submitted.join()).isEqualTo(id);
            assertThat(MDC.get(RequestId.MDC_KEY)).isNull();
            // A scheduled job has no identifier, and its work gets none.
            assertThat(CompletableFuture.supplyAsync(() -> MDC.get(RequestId.MDC_KEY), executor).join()).isNull();
        }
    }
}
