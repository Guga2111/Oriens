package com.oriens.oriens_api.entertainment.web;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;

/** Request bodies of the library routes; catalog fields never come from the client, only the item id. */
public final class LibraryCommands {
    private LibraryCommands() {}

    @Schema(name = "EntertainmentAddLibraryEntry")
    public record AddEntry(@NotNull(message = "Informe o item do catálogo.") Long mediaItemId) {}

    @Schema(name = "EntertainmentEpisodeInput")
    public record EpisodeInput(
        @NotNull(message = "Informe a temporada.") @Min(value = 0, message = "Temporada inválida.")
        @Max(value = 10_000, message = "Temporada inválida.") Integer season,
        @NotNull(message = "Informe o episódio.") @Min(value = 1, message = "Episódio inválido.")
        @Max(value = 100_000, message = "Episódio inválido.") Integer episode
    ) {}

    /** The exact episodes: next, one, “up to here” and a whole season all send their list. */
    @Schema(name = "EntertainmentMarkEpisodes")
    public record MarkEpisodes(
        @NotNull(message = "Informe os episódios.") @Size(min = 1, max = 1_000, message = "Envie de 1 a 1000 episódios.")
        List<@NotNull(message = "Episódio inválido.") @Valid EpisodeInput> episodes,
        LocalDate watchedOn
    ) {}

    @Schema(name = "EntertainmentGameSessionInput")
    public record GameSession(
        @NotNull(message = "Informe os minutos.") @Min(value = 1, message = "Informe de 1 a 10080 minutos.")
        @Max(value = 10_080, message = "Informe de 1 a 10080 minutos.") Integer minutes,
        @Size(max = 100, message = "Use até 100 caracteres.") String platform,
        LocalDate playedOn
    ) {}

    @Schema(name = "EntertainmentReadingSessionInput")
    public record ReadingSession(
        @NotNull(message = "Informe a página inicial.") @Min(value = 0, message = "Página inválida.")
        @Max(value = 100_000, message = "Página inválida.") Integer startPage,
        @NotNull(message = "Informe a página final.") @Min(value = 1, message = "Página inválida.")
        @Max(value = 100_000, message = "Página inválida.") Integer endPage,
        LocalDate readOn
    ) {}

    /** Histórico: the new day of a progress record (a product date, never in the future). */
    @Schema(name = "EntertainmentRedateRecord")
    public record RedateRecord(@NotNull(message = "Informe a data.") LocalDate occurredOn) {}

    @Schema(name = "EntertainmentWatchInput")
    public record Watch(LocalDate watchedOn) {}
}
