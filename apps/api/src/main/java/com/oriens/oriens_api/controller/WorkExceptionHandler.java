package com.oriens.oriens_api.controller;

import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.exception.ApiProblem;
import com.oriens.oriens_api.exception.BusinessException;
import com.oriens.oriens_api.exception.EntryNotFoundException;
import com.oriens.oriens_api.exception.ProjectNotFoundException;
import com.oriens.oriens_api.exception.TagNotFoundException;
import com.oriens.oriens_api.exception.TaskNotFoundException;
import com.oriens.oriens_api.exception.UserNotFoundException;
import com.oriens.oriens_api.exception.WorkDomainException;
import jakarta.persistence.LockTimeoutException;
import jakarta.persistence.OptimisticLockException;
import jakarta.persistence.PessimisticLockException;
import org.apache.catalina.connector.ClientAbortException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.transaction.TransactionTimedOutException;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import tools.jackson.databind.ObjectMapper;

/**
 * The only place that turns a failure into an API error (ADR 017). It covers every controller, requests that match no
 * controller, and the 401 and 403 of the web security chain, which SecurityConfig hands over.
 */
@RestControllerAdvice
public class WorkExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(WorkExceptionHandler.class);
    private final ObjectMapper json;

    public WorkExceptionHandler(ObjectMapper json) {
        this.json = json;
    }

    @ExceptionHandler(WorkDomainException.class)
    public ResponseEntity<byte[]> domain(WorkDomainException e) {
        HttpStatus status = switch (e.getCode()) {
            case "INVALID_REQUEST" -> HttpStatus.BAD_REQUEST;
            case "UNAUTHENTICATED" -> HttpStatus.UNAUTHORIZED;
            case "FORBIDDEN" -> HttpStatus.FORBIDDEN;
            case "NOT_FOUND" -> HttpStatus.NOT_FOUND;
            case "VERSION_CONFLICT", "IDEMPOTENCY_CONFLICT", "CYCLE_IN_PROGRESS", "SESSION_IN_PROGRESS", "REAUTHORIZATION_REQUIRED" -> HttpStatus.CONFLICT;
            case "CLIENT_UPGRADE_REQUIRED", "RESOURCE_GONE" -> HttpStatus.GONE;
            case "PAYLOAD_TOO_LARGE" -> HttpStatus.CONTENT_TOO_LARGE;
            case "PRECONDITION_REQUIRED" -> HttpStatus.PRECONDITION_REQUIRED;
            case "RATE_LIMITED" -> HttpStatus.TOO_MANY_REQUESTS;
            case "TEMPORARILY_UNAVAILABLE" -> HttpStatus.SERVICE_UNAVAILABLE;
            default -> HttpStatus.UNPROCESSABLE_CONTENT;
        };
        // Raised on purpose, such as an unavailable catalog source: the code explains it and a stack would only fill the log.
        return problem(status, e.getCode(), e.getMessage(), e.getField(), null);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
        MissingServletRequestPartException.class, ServletRequestBindingException.class, MultipartException.class})
    public ResponseEntity<byte[]> malformed(Exception e) {
        return problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Verifique o JSON, os tipos e as datas informados.", null, e);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<byte[]> validation(MethodArgumentNotValidException e) {
        FieldError field = e.getBindingResult().getFieldError();
        return field == null ? problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Verifique os campos.", null, e)
            : problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", field.getDefaultMessage(), field.getField(), e);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<byte[]> unauthenticated(AuthenticationException e) {
        return problem(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Entre novamente para continuar.", null, e);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<byte[]> forbidden(AccessDeniedException e) {
        return problem(HttpStatus.FORBIDDEN, "FORBIDDEN", "Você não tem permissão para esta ação.", null, e);
    }

    @ExceptionHandler({EntryNotFoundException.class, TagNotFoundException.class, UserNotFoundException.class,
        TaskNotFoundException.class, ProjectNotFoundException.class})
    public ResponseEntity<byte[]> missing(RuntimeException e) {
        return problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "Recurso não encontrado.", null, e);
    }

    @ExceptionHandler({OptimisticLockingFailureException.class, OptimisticLockException.class, DataIntegrityViolationException.class})
    public ResponseEntity<byte[]> conflict(Exception e) {
        return problem(HttpStatus.CONFLICT, "VERSION_CONFLICT", "Os dados mudaram. Recarregue antes de salvar.", null, e);
    }

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<byte[]> business(BusinessException e) {
        return problem(HttpStatus.UNPROCESSABLE_CONTENT, "DOMAIN_VIOLATION", e.getMessage(), null, e);
    }

    @ExceptionHandler({PessimisticLockingFailureException.class, QueryTimeoutException.class, PessimisticLockException.class,
        LockTimeoutException.class, TransactionTimedOutException.class})
    public ResponseEntity<byte[]> unavailable(Exception e) {
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.RETRY_AFTER, "1");
        return problem(HttpStatus.SERVICE_UNAVAILABLE, headers, "TEMPORARILY_UNAVAILABLE",
            "Aguarde um instante e repita com a mesma chave.", null, e);
    }

    /** The client left before the response ended: there is nobody to answer and nothing to investigate. */
    @ExceptionHandler({ClientAbortException.class, AsyncRequestNotUsableException.class})
    public void clientGone() {}

    /**
     * Spring's own request failures (unknown route, method, media type, upload size) carry their status and headers,
     * such as Allow. Anything else is a defect and answers 500 without technical detail. The upload limit is named
     * because it is also a MultipartException, which is malformed.
     */
    @ExceptionHandler({Exception.class, MaxUploadSizeExceededException.class})
    public ResponseEntity<byte[]> other(Exception e) {
        HttpStatus status = e instanceof ErrorResponse response ? HttpStatus.resolve(response.getStatusCode().value()) : null;
        HttpHeaders headers = e instanceof ErrorResponse response ? response.getHeaders() : HttpHeaders.EMPTY;
        return switch (status) {
            case BAD_REQUEST -> malformed(e);
            case NOT_FOUND -> problem(status, headers, "NOT_FOUND", "Recurso não encontrado.", null, e);
            case METHOD_NOT_ALLOWED -> problem(status, headers, "METHOD_NOT_ALLOWED", "Método não permitido para este recurso.", null, e);
            case NOT_ACCEPTABLE -> problem(status, headers, "NOT_ACCEPTABLE", "Formato de resposta não disponível.", null, e);
            case CONTENT_TOO_LARGE -> problem(status, headers, "PAYLOAD_TOO_LARGE", "O envio excede o tamanho permitido.", null, e);
            case UNSUPPORTED_MEDIA_TYPE -> problem(status, headers, "UNSUPPORTED_MEDIA_TYPE", "Formato de conteúdo não aceito.", null, e);
            case SERVICE_UNAVAILABLE -> problem(status, headers, "TEMPORARILY_UNAVAILABLE", "Aguarde um instante e tente de novo.", null, e);
            case null, default -> problem(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Não foi possível concluir a operação.", null, e);
        };
    }

    private ResponseEntity<byte[]> problem(HttpStatus status, String code, String detail, String field, Exception cause) {
        return problem(status, HttpHeaders.EMPTY, code, detail, field, cause);
    }

    private ResponseEntity<byte[]> problem(HttpStatus status, HttpHeaders headers, String code, String detail,
            String field, Exception cause) {
        String traceId = RequestId.current();
        if (status.is5xxServerError()) log.error("API request failed traceId={} code={}", traceId, code, withoutMessages(cause, 0));
        // The explicit type skips content negotiation, so an error reaches a client that asked only for an image. Bytes carry
        // a Content-Length: a chunked body is cut short when Tomcat closes the connection of a refused large upload.
        return ResponseEntity.status(status).headers(headers)
            .contentType(MediaType.APPLICATION_PROBLEM_JSON)
            .body(json.writeValueAsBytes(ApiProblem.of(status, code, detail, field, traceId)));
    }

    /** Types and stack of the failure and its causes. Messages may quote row values, paths or signed URLs, so they stay out of the log. */
    private static Throwable withoutMessages(Throwable failure, int depth) {
        if (failure == null || depth == 10) return null;
        Throwable copy = new Throwable(failure.getClass().getName(), withoutMessages(failure.getCause(), depth + 1));
        copy.setStackTrace(failure.getStackTrace());
        return copy;
    }
}
