package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.domain.MediaType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Only the reference: catalog fields always come from the source, never from the client. */
public record ResolveMediaItem(
    @NotNull(message = "Informe o tipo.") MediaType type,
    @NotBlank(message = "Informe a fonte.") @Size(max = 40, message = "Fonte inválida.")
    @Pattern(regexp = "[a-z0-9-]+", message = "Fonte inválida.") String provider,
    @NotBlank(message = "Informe o id externo.") @Size(max = 100, message = "Id externo inválido.")
    @Pattern(regexp = "[A-Za-z0-9:._-]+", message = "Id externo inválido.") String externalId
) {}
