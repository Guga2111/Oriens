package com.oriens.oriens_api.entertainment.web;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Request bodies of the collection routes. Names and descriptions are stripped; a blank description is none. */
public final class CollectionCommands {
    private CollectionCommands() {}

    @Schema(name = "EntertainmentCollectionInput")
    public record CollectionInput(
        @NotBlank(message = "Informe o nome da coleção.") @Size(max = 80, message = "Use até 80 caracteres no nome.") String name,
        @Size(max = 500, message = "Use até 500 caracteres na descrição.") String description
    ) {
        public CollectionInput {
            name = name == null ? null : name.strip();
            description = description == null || description.isBlank() ? null : description.strip();
        }
    }

    @Schema(name = "EntertainmentCollectionItemInput")
    public record AddItem(@NotNull(message = "Informe o item da biblioteca.") Long entryId) {}

    /** The whole new order: every entry of the collection, each once. */
    @Schema(name = "EntertainmentCollectionOrder")
    public record Reorder(
        @NotNull(message = "Informe a nova ordem.") @Size(max = 2_000, message = "Envie até 2000 itens.")
        List<@NotNull(message = "Item inválido.") Long> entryIds
    ) {}
}
