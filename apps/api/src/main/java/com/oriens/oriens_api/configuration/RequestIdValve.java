package com.oriens.oriens_api.configuration;

import jakarta.servlet.ServletException;
import org.apache.catalina.connector.Request;
import org.apache.catalina.connector.Response;
import org.apache.catalina.valves.ValveBase;
import org.slf4j.MDC;

import java.io.IOException;
import java.util.UUID;

/**
 * Names each request before any filter, so before the session and the security chains. It is a valve because Tomcat
 * logs an exception that escapes the filters, and dispatches to /error, after they have returned. The caller's own
 * X-Request-Id is never read: nobody outside chooses what goes into the log.
 */
class RequestIdValve extends ValveBase {
    private static final String ATTRIBUTE = RequestIdValve.class.getName();

    RequestIdValve() {
        super(true); // without async support, no request could start it
    }

    @Override
    public void invoke(Request request, Response response) throws IOException, ServletException {
        // An asynchronous request comes back through here to finish, on another thread.
        String id = (String) request.getAttribute(ATTRIBUTE);
        if (id == null) {
            id = UUID.randomUUID().toString();
            request.setAttribute(ATTRIBUTE, id);
        }
        response.setHeader(RequestId.HEADER, id);
        try (var scope = MDC.putCloseable(RequestId.MDC_KEY, id)) {
            getNext().invoke(request, response);
        }
    }
}
