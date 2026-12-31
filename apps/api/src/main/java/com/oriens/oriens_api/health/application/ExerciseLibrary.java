package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.ExerciseViews.*;
import com.oriens.oriens_api.health.domain.CatalogExercise;
import com.oriens.oriens_api.health.domain.CustomExercise;
import com.oriens.oriens_api.health.domain.ExerciseRef;
import com.oriens.oriens_api.health.domain.ExerciseSource;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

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
        Page<ExerciseRef> found = search.page(owner, filter, request);
        Map<ExerciseRef, ExerciseSummary> exercises = find(owner, found.getContent());
        // One deleted between the two reads is left out.
        List<ExerciseSummary> rows = found.getContent().stream().map(exercises::get).filter(Objects::nonNull).toList();
        return PageResponse.of(rows, request, found.getTotalElements());
    }

    /** The exercises as they are now, in one query per source. One the account cannot use, or that was deleted, is absent. */
    Map<ExerciseRef, ExerciseSummary> find(Long owner, Collection<ExerciseRef> exercises) {
        Map<ExerciseRef, ExerciseSummary> found = new HashMap<>();
        catalog.findAllById(ids(exercises, ExerciseSource.CATALOG))
            .forEach(e -> found.put(ExerciseRef.of(ExerciseSource.CATALOG, e.getId()), summary(e)));
        custom.findByUserIdAndIdIn(owner, ids(exercises, ExerciseSource.CUSTOM))
            .forEach(e -> found.put(ExerciseRef.of(ExerciseSource.CUSTOM, e.getId()), summary(e)));
        return found;
    }

    /** The exercises of the catalogue by their id in the source. */
    Map<String, ExerciseSummary> catalogBySource(Collection<String> sourceIds) {
        Map<String, ExerciseSummary> found = new HashMap<>();
        catalog.findBySourceIdIn(sourceIds).forEach(e -> found.put(e.getSourceId(), summary(e)));
        return found;
    }

    /** Like {@link #find}, for a write: every exercise must be one that the account can use. */
    Map<ExerciseRef, ExerciseSummary> require(Long owner, Collection<ExerciseRef> exercises) {
        Map<ExerciseRef, ExerciseSummary> found = find(owner, exercises);
        if (!found.keySet().containsAll(exercises)) throw missing();
        return found;
    }

    public CatalogExerciseView catalogExercise(Long id) {
        CatalogExercise e = catalog.findById(id)
            .orElseThrow(ExerciseLibrary::missing);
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

    static List<Long> ids(Collection<ExerciseRef> exercises, ExerciseSource source) {
        return exercises.stream().filter(exercise -> exercise.source() == source).map(ExerciseRef::id).distinct().toList();
    }

    static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Exercício não encontrado.");
    }
}
