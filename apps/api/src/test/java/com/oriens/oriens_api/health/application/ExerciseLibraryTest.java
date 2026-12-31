package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.ExerciseSearch.Found;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSource;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.domain.CustomExercise;
import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.ExerciseDetails;
import com.oriens.oriens_api.health.domain.MuscleGroup;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ExerciseLibraryTest {
    /** The page is found in one query and read in the next: another request may delete an exercise in between. */
    @Test
    void anExerciseDeletedWhileThePageIsReadIsLeftOut() {
        var search = mock(ExerciseSearch.class);
        var custom = mock(CustomExerciseRepository.class);
        var library = new ExerciseLibrary(search, mock(CatalogExerciseRepository.class), custom, mock(ExercisePhotoLinks.class));
        var kept = new CustomExercise(1L, new ExerciseDetails("Fica", MuscleGroup.CORE, List.of(), Equipment.OTHER, null, null), Instant.EPOCH);
        ReflectionTestUtils.setField(kept, "id", 7L);
        var request = PageRequest.of(0, 50);
        when(search.page(eq(1L), any(), any())).thenReturn(new PageImpl<>(
            List.of(new Found(ExerciseSource.CUSTOM, 6L), new Found(ExerciseSource.CUSTOM, 7L)), request, 2));
        when(custom.findByUserIdAndIdIn(1L, List.of(6L, 7L))).thenReturn(List.of(kept));

        assertThat(library.page(1L, new ExerciseFilter(null, null, null, null), 0, 50).content())
            .extracting(ExerciseSummary::name).containsExactly("Fica");
    }
}
