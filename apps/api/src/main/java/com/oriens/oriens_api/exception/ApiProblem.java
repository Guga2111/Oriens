package com.oriens.oriens_api.exception;

import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.http.HttpStatus;

import java.util.List;

/** Body of every API error: RFC 9457 Problem Details plus {@code code}, {@code traceId} and {@code errors} (ADR 017). */
@Schema(description = "Erro da API em Problem Details (RFC 9457).",
    requiredProperties = {"type", "title", "status", "detail", "code", "traceId", "errors"})
public record ApiProblem(
    @Schema(description = "Sempre about:blank: o campo code identifica o erro.", example = "about:blank") String type,
    @Schema(description = "Nome do status HTTP.", example = "Not Found") String title,
    @Schema(example = "404") int status,
    @Schema(description = "Mensagem em pt-BR para o usuário.", example = "Recurso não encontrado.") String detail,
    @Schema(description = "Código estável do erro.", example = "NOT_FOUND") String code,
    @Schema(description = "Identificador do erro nos logs, igual ao cabeçalho X-Request-Id.") String traceId,
    @Schema(description = "Campos recusados; vazio quando o erro não é de um campo.") List<FieldError> errors) {

    @Schema(name = "ApiProblemField", requiredProperties = {"field", "message"})
    public record FieldError(String field, String message) {}

    public static ApiProblem of(HttpStatus status, String code, String detail, String field, String traceId) {
        return new ApiProblem("about:blank", status.getReasonPhrase(), status.value(), detail, code, traceId,
            field == null ? List.of() : List.of(new FieldError(field, detail)));
    }
}
