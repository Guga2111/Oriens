package com.oriens.oriens_api.health.adapter.openexercises;

import com.oriens.oriens_api.health.application.ExerciseCatalogLoad;
import com.oriens.oriens_api.health.application.ExerciseCatalogLoad.Item;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.stream.Stream;

/**
 * Loads the catalogue from the files of the API at every start: Open Exercises Dataset by Laurent Wu, CC BY 4.0, with
 * the texts translated. A broken file stops the start instead of leaving a partial catalogue. Source, licence and
 * recipe: docs/guides/exercise-catalog.md.
 */
@Component
@RequiredArgsConstructor
@Slf4j
class OpenExercisesCatalog implements ApplicationRunner {
    private static final ClassPathResource FILE = new ClassPathResource("health/exercises.json");

    record Source(String repository, String commit) {}
    record Exercise(String id, String englishName, String name, List<String> aliases, List<String> primaryMuscles,
                    List<String> secondaryMuscles, List<String> equipment, List<String> steps, List<String> tips) {}
    record Catalog(Source source, List<Exercise> exercises) {}

    private final ObjectMapper json;
    private final ExerciseCatalogLoad load;

    @Override
    public void run(ApplicationArguments arguments) throws IOException {
        Catalog catalog = read(json);
        int written = load.load(catalog.exercises().stream().map(OpenExercisesCatalog::item).toList());
        log.info("Exercise catalogue at {}: {} exercises, {} written", catalog.source().commit(), catalog.exercises().size(), written);
    }

    static Catalog read(ObjectMapper json) throws IOException {
        try (InputStream file = FILE.getInputStream()) { return json.readValue(file, Catalog.class); }
    }

    static Item item(Exercise e) {
        try {
            OpenExercisesMapping.Muscles muscles = OpenExercisesMapping.muscles(e.primaryMuscles(), e.secondaryMuscles());
            List<String> otherNames = Stream.concat(e.aliases().stream(), Stream.of(e.englishName())).toList();
            return new Item(e.id(), e.name(), otherNames, muscles.primary(), muscles.secondary(),
                OpenExercisesMapping.equipment(e.equipment()), e.steps(), e.tips());
        } catch (IllegalArgumentException refused) {
            throw new IllegalArgumentException("Exercise " + e.id() + ": " + refused.getMessage(), refused);
        }
    }
}
