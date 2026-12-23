package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.domain.CycleQuote;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import java.time.LocalDate;

/** Request body of the quote routes. The text is plain and stripped; the page is optional. */
public final class QuoteCommands {
    private QuoteCommands() {}

    @Schema(name = "EntertainmentQuoteInput")
    public record QuoteInput(
        @NotBlank(message = "Escreva a citação.")
        @Size(max = CycleQuote.TEXT_MAX, message = "Use até " + CycleQuote.TEXT_MAX + " caracteres.")
        @Pattern(regexp = "[^\\x00]*", message = "Remova os caracteres inválidos.") String text,
        @Min(value = 1, message = "Informe uma página de 1 a " + CycleQuote.PAGE_MAX + ".")
        @Max(value = CycleQuote.PAGE_MAX, message = "Informe uma página de 1 a " + CycleQuote.PAGE_MAX + ".") Integer page,
        LocalDate quotedOn
    ) {
        public QuoteInput {
            text = text == null ? null : text.strip();
        }
    }
}
