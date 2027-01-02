package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.ExerciseSearchText;
import com.oriens.oriens_api.health.domain.MuscleGroup;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/** Writes the shared catalogue. Loading again keeps every id and touches only the rows that changed. */
@Service
@RequiredArgsConstructor
public class ExerciseCatalogLoad {
    /** An exercise ready for the catalogue. {@code otherNames} only help the search. */
    public record Item(String sourceId, String name, List<String> otherNames, MuscleGroup primaryMuscle,
                       List<MuscleGroup> secondaryMuscles, Equipment equipment, List<String> steps, List<String> tips) {}

    private final JdbcTemplate db;
    private final ObjectMapper json;

    /**
     * All or nothing, always in the same order, so two instances starting together wait for each other instead of
     * deadlocking. An exercise that is not in the list stays: workouts may refer to it.
     *
     * @return how many exercises were written
     */
    @Transactional
    public int load(List<Item> items) {
        List<Object[]> rows = items.stream().sorted(Comparator.comparing(Item::sourceId)).map(this::row).toList();
        return IntStream.of(db.batchUpdate("""
            insert into health_exercise_catalog as c
                (source_id, name, primary_muscle, secondary_muscles, equipment, steps, tips, search_text)
            values (?, ?, ?, cast(? as jsonb), ?, cast(? as jsonb), cast(? as jsonb), ?)
            on conflict (source_id) do update set name = excluded.name, primary_muscle = excluded.primary_muscle,
                secondary_muscles = excluded.secondary_muscles, equipment = excluded.equipment, steps = excluded.steps,
                tips = excluded.tips, search_text = excluded.search_text
            where (c.name, c.primary_muscle, c.secondary_muscles, c.equipment, c.steps, c.tips, c.search_text)
                is distinct from (excluded.name, excluded.primary_muscle, excluded.secondary_muscles, excluded.equipment,
                    excluded.steps, excluded.tips, excluded.search_text)
            """, rows)).sum();
    }

    private Object[] row(Item item) {
        return new Object[] {item.sourceId(), item.name(), item.primaryMuscle().name(), json.writeValueAsString(item.secondaryMuscles()),
            item.equipment().name(), json.writeValueAsString(item.steps()), json.writeValueAsString(item.tips()),
            ExerciseSearchText.of(item.name(), item.otherNames(), item.primaryMuscle(), item.equipment())};
    }
}
