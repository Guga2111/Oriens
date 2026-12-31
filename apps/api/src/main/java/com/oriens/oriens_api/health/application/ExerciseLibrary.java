package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.ExerciseSearch.Found;
import com.oriens.oriens_api.health.application.ExerciseViews.*;
import com.oriens.oriens_api.health.domain.CatalogExercise;
import com.oriens.oriens_api.health.domain.CustomExercise;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** The exercises an account can choose: the shared catalogue and the ones it created. */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ExerciseLibrary {
    /** Where MvcConfig serves the media of the catalogue, under the API prefix. */
    public static final String MEDIA = "/health/exercise-media/";
    private static final int PAGE_MAX = 100;
    private static final Attribution ATTRIBUTION = new Attribution("Open Exercises Dataset", "Laurent Wu",
        "https://github.com/laurentwu/open-exercises-dataset", "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/",
        "Exercícios selecionados, textos traduzidos e adaptados para o português, músculos e equipamentos agrupados e animações reduzidas.");

    private final ExerciseSearch search;
    private final CatalogExerciseRepository catalog;
    private final CustomExerciseRepository custom;
    private final ExercisePhotoLinks photos;

    /** The page is found first and its exercises then come in one query per source, with their muscles. */
    public PageResponse<ExerciseSummary> page(Long owner, ExerciseFilter filter, int page, int size) {
        if (page < 0 || size < 1 || size > PAGE_MAX || (long) page * size > Integer.MAX_VALUE)
            throw new WorkDomainException("INVALID_REQUEST", "page", "Paginação inválida (size: 1–" + PAGE_MAX + ").");
        PageRequest request = PageRequest.of(page, size);
        Page<Found> found = search.page(owner, filter, request);
        Map<Long, CatalogExercise> shared = byId(catalog.findAllById(ids(found, ExerciseSource.CATALOG)), CatalogExercise::getId);
        Map<Long, CustomExercise> own = byId(custom.findByUserIdAndIdIn(owner, ids(found, ExerciseSource.CUSTOM)), CustomExercise::getId);
        // One deleted between the two reads is left out.
        List<ExerciseSummary> rows = found.getContent().stream().flatMap(row -> switch (row.source()) {
            case CATALOG -> Stream.ofNullable(shared.get(row.id())).map(this::summary);
            case CUSTOM -> Stream.ofNullable(own.get(row.id())).map(this::summary);
        }).toList();
        return PageResponse.of(rows, request, found.getTotalElements());
    }

    public CatalogExerciseView catalogExercise(Long id) {
        CatalogExercise e = catalog.findById(id)
            .orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "Exercício não encontrado."));
        return new CatalogExerciseView(e.getId(), e.getName(), e.getPrimaryMuscle(), e.getSecondaryMuscles(), e.getEquipment(),
            e.getSteps(), e.getTips(), MEDIA + e.getSourceId() + ".webp", poster(e), ATTRIBUTION);
    }

    private ExerciseSummary summary(CatalogExercise e) {
        return new ExerciseSummary(ExerciseSource.CATALOG, e.getId(), e.getName(), e.getPrimaryMuscle(), e.getSecondaryMuscles(),
            e.getEquipment(), poster(e));
    }

    private ExerciseSummary summary(CustomExercise e) {
        PhotoLink photo = photos.issue(e.getUserId(), e.getStartPhoto() != null ? e.getStartPhoto() : e.getEndPhoto());
        return new ExerciseSummary(ExerciseSource.CUSTOM, e.getId(), e.getName(), e.getPrimaryMuscle(), e.getSecondaryMuscles(),
            e.getEquipment(), photo == null ? null : photo.url());
    }

    private static String poster(CatalogExercise exercise) {
        return MEDIA + exercise.getSourceId() + "-poster.webp";
    }

    private static List<Long> ids(Page<Found> found, ExerciseSource source) {
        return found.getContent().stream().filter(row -> row.source() == source).map(Found::id).toList();
    }

    private static <T> Map<Long, T> byId(List<T> rows, Function<T, Long> id) {
        return rows.stream().collect(Collectors.toMap(id, Function.identity()));
    }
}
