package com.oriens.oriens_api.health.adapter.openexercises;

import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.MuscleGroup;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.oriens.oriens_api.health.domain.MuscleGroup.*;

/**
 * How the muscles and equipment of the Open Exercises Dataset become the ones of the app. The rule is written in
 * docs/guides/exercise-catalog.md. A value it does not know is refused, never guessed.
 */
final class OpenExercisesMapping {
    private static final Map<String, MuscleGroup> GROUPS = Map.ofEntries(
        Map.entry("chest", CHEST),
        Map.entry("lats", BACK), Map.entry("upper-back", BACK), Map.entry("traps", BACK), Map.entry("lower-back", BACK),
        Map.entry("front-delts", SHOULDERS), Map.entry("side-delts", SHOULDERS), Map.entry("rear-delts", SHOULDERS),
        Map.entry("rotator-cuff", SHOULDERS),
        Map.entry("biceps", BICEPS), Map.entry("triceps", TRICEPS),
        Map.entry("quads", QUADS), Map.entry("adductors", QUADS), Map.entry("hamstrings", HAMSTRINGS),
        Map.entry("glutes", GLUTES), Map.entry("abductors", GLUTES), Map.entry("calves", CALVES), Map.entry("shins", CALVES),
        Map.entry("abs", CORE), Map.entry("obliques", CORE));
    /** Muscles of the source that the app does not follow. */
    private static final Set<String> UNGROUPED = Set.of("forearms", "hip-flexors", "serratus", "neck");
    /**
     * Which group leads when the source marks several as primary, as it lists them alphabetically. The arms come first:
     * they only appear beside a large group in the variation that aims at them, such as the close-grip bench press.
     */
    private static final List<MuscleGroup> PRIORITY =
        List.of(BICEPS, TRICEPS, CHEST, SHOULDERS, BACK, HAMSTRINGS, QUADS, GLUTES, CALVES, CORE);

    private static final Map<String, Equipment> EQUIPMENT = Map.ofEntries(
        Map.entry("barbell", Equipment.BARBELL), Map.entry("ez-bar", Equipment.BARBELL), Map.entry("trap-bar", Equipment.BARBELL),
        Map.entry("dumbbell", Equipment.DUMBBELL), Map.entry("machine", Equipment.MACHINE), Map.entry("smith-machine", Equipment.MACHINE),
        Map.entry("cable-machine", Equipment.CABLE), Map.entry("kettlebell", Equipment.KETTLEBELL),
        Map.entry("resistance-band", Equipment.BAND), Map.entry("ab-wheel", Equipment.OTHER),
        Map.entry("stability-ball", Equipment.OTHER), Map.entry("weight-plate", Equipment.OTHER));
    /** What only holds the person. Alone, the load is the body. */
    private static final Set<String> SUPPORTS = Set.of("bench", "adjustable-bench", "preacher-bench", "hyperextension-bench",
        "pull-up-bar", "dip-station", "box");

    private OpenExercisesMapping() {}

    record Muscles(MuscleGroup primary, List<MuscleGroup> secondary) {}

    static Muscles muscles(List<String> primary, List<String> secondary) {
        Set<MuscleGroup> focus = groups(primary);
        MuscleGroup main = PRIORITY.stream().filter(focus::contains).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("No primary muscle in any group: " + primary));
        Set<MuscleGroup> support = EnumSet.copyOf(focus);
        support.addAll(groups(secondary));
        support.remove(main);
        return new Muscles(main, List.copyOf(support));
    }

    static Equipment equipment(List<String> names) {
        List<Equipment> loads = new ArrayList<>();
        for (String name : names) {
            Equipment load = EQUIPMENT.get(name);
            if (load != null) loads.add(load);
            else if (!SUPPORTS.contains(name)) throw new IllegalArgumentException("Unknown equipment: " + name);
        }
        if (loads.size() > 1) throw new IllegalArgumentException("More than one load: " + names);
        return loads.isEmpty() ? Equipment.BODYWEIGHT : loads.getFirst();
    }

    private static Set<MuscleGroup> groups(List<String> muscles) {
        Set<MuscleGroup> groups = EnumSet.noneOf(MuscleGroup.class);
        for (String muscle : muscles) {
            MuscleGroup group = GROUPS.get(muscle);
            if (group != null) groups.add(group);
            else if (!UNGROUPED.contains(muscle)) throw new IllegalArgumentException("Unknown muscle: " + muscle);
        }
        return groups;
    }
}
