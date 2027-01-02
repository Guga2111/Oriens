package com.oriens.oriens_api.health.adapter.openexercises;

import com.oriens.oriens_api.health.application.ExerciseCatalogLoad.Item;
import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.MuscleGroup;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The rule of docs/guides/exercise-catalog.md, and the real file under it. */
class OpenExercisesMappingTest {
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "chest                      | front-delts,triceps      | CHEST      | SHOULDERS,TRICEPS",
        "lats,upper-back            | biceps,rear-delts        | BACK       | SHOULDERS,BICEPS",
        "traps                      | forearms                 | BACK       | ''",
        "glutes,quads               | adductors,hamstrings     | QUADS      | HAMSTRINGS,GLUTES",
        "glutes,hamstrings          | lower-back               | HAMSTRINGS | BACK,GLUTES",
        "chest,triceps              | front-delts              | TRICEPS    | CHEST,SHOULDERS",
        "abductors                  | hip-flexors              | GLUTES     | ''",
        "shins                      | ''                       | CALVES     | ''",
        "abs,hip-flexors            | obliques,serratus        | CORE       | ''",
        "rear-delts,upper-back      | neck,rotator-cuff        | SHOULDERS  | BACK"
    })
    void musclesBecomeOnePrimaryAndTheOthersAsSupport(String primary, String secondary, MuscleGroup main, String support) {
        var muscles = OpenExercisesMapping.muscles(split(primary), split(secondary));
        assertThat(muscles.primary()).isEqualTo(main);
        assertThat(muscles.secondary()).extracting(Enum::name).containsExactlyElementsOf(split(support));
    }

    @Test
    void anUnknownOrUngroupedMuscleIsRefused() {
        assertThatThrownBy(() -> OpenExercisesMapping.muscles(List.of("forearms"), List.of("biceps"))).hasMessageContaining("No primary muscle");
        assertThatThrownBy(() -> OpenExercisesMapping.muscles(List.of("chest"), List.of("tongue"))).hasMessageContaining("tongue");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "''                 | BODYWEIGHT", "pull-up-bar            | BODYWEIGHT", "bench                 | BODYWEIGHT",
        "barbell,bench      | BARBELL",    "ez-bar,preacher-bench | BARBELL",    "trap-bar              | BARBELL",
        "box,dumbbell       | DUMBBELL",   "bench,smith-machine   | MACHINE",    "cable-machine         | CABLE",
        "kettlebell         | KETTLEBELL", "resistance-band       | BAND",       "stability-ball        | OTHER"
    })
    void aSupportNeverCountsAsTheLoad(String names, Equipment equipment) {
        assertThat(OpenExercisesMapping.equipment(split(names))).isEqualTo(equipment);
    }

    @Test
    void unknownOrMixedEquipmentIsRefused() {
        assertThatThrownBy(() -> OpenExercisesMapping.equipment(List.of("tire"))).hasMessageContaining("tire");
        assertThatThrownBy(() -> OpenExercisesMapping.equipment(List.of("barbell", "dumbbell"))).hasMessageContaining("More than one");
    }

    @Test
    void theFileCoversEveryMuscleGroupAndEquipmentWithCompleteTexts() throws Exception {
        List<Item> items = items();
        assertThat(items).hasSize(165).extracting(Item::sourceId).doesNotHaveDuplicates().allMatch(id -> id.matches("[a-z0-9-]{1,80}"));
        assertThat(items).extracting(Item::name).doesNotHaveDuplicates().allMatch(name -> !name.isBlank() && name.length() <= 80);
        for (MuscleGroup muscle : MuscleGroup.values())
            assertThat(items).as(muscle.name()).filteredOn(item -> item.primaryMuscle() == muscle).hasSizeGreaterThanOrEqualTo(8);
        assertThat(items).extracting(Item::equipment).contains(Equipment.values());
        assertThat(items).allSatisfy(item -> {
            assertThat(item.steps()).as(item.sourceId()).hasSizeGreaterThanOrEqualTo(3).allMatch(OpenExercisesMappingTest::sentence);
            assertThat(item.tips()).as(item.sourceId()).isNotEmpty().allMatch(OpenExercisesMappingTest::sentence);
        });
    }

    /** Every exercise shows its movement, and no file is left without an exercise. */
    @Test
    void everyExerciseHasItsAnimationAndPosterAndNothingElseIsPacked() throws Exception {
        Set<String> expected = items().stream().flatMap(item -> Stream.of(item.sourceId() + ".webp", item.sourceId() + "-poster.webp"))
            .collect(Collectors.toCollection(TreeSet::new));
        Set<String> packed = new TreeSet<>();
        long bytes = 0;
        for (var file : new PathMatchingResourcePatternResolver().getResources("classpath:/health/exercise-media/*")) {
            packed.add(file.getFilename());
            String content = new String(file.getContentAsByteArray(), StandardCharsets.ISO_8859_1);
            assertThat(content).as(file.getFilename()).startsWith("RIFF").satisfies(c -> assertThat(c.substring(8, 12)).isEqualTo("WEBP"));
            assertThat(content.contains("ANMF")).as(file.getFilename() + " moves").isEqualTo(!file.getFilename().endsWith("-poster.webp"));
            bytes += content.length();
        }
        assertThat(packed).isEqualTo(expected);
        assertThat(bytes).as("total size in the repository").isLessThan(15_000_000);
    }

    private static List<Item> items() throws Exception {
        return OpenExercisesCatalog.read(JsonMapper.builder().build()).exercises().stream().map(OpenExercisesCatalog::item).toList();
    }

    private static boolean sentence(String text) { return text.length() > 10 && text.equals(text.strip()) && text.endsWith("."); }

    private static List<String> split(String names) { return names.isBlank() ? List.of() : List.of(names.strip().split(",")); }
}
