package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.FoodPortion;
import com.oriens.oriens_api.health.domain.FoodSearchText;
import com.oriens.oriens_api.health.domain.Nutrition;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/** Writes the TACO. Loading again keeps every id and touches only the rows that changed. */
@Service
@RequiredArgsConstructor
public class FoodCatalogLoad {
    /** A food ready for the catalogue, by its number in the TACO. {@code otherNames} only help the search and may be null. */
    public record Item(int sourceId, String name, List<String> otherNames, String group, Nutrition nutrition, List<FoodPortion> portions) {}

    private final JdbcTemplate db;
    private final ObjectMapper json;

    /**
     * All or nothing, always in the same order, so two instances starting together wait for each other instead of
     * deadlocking. A food that is not in the list stays: meals may refer to it.
     *
     * @return how many foods were written
     */
    @Transactional
    public int load(List<Item> items) {
        List<Object[]> rows = items.stream().sorted(Comparator.comparing(Item::sourceId)).map(this::row).toList();
        return IntStream.of(db.batchUpdate("""
            insert into health_food_catalog as c
                (source_id, name, food_group, kcal, protein_g, carbs_g, fat_g, fiber_g, portions, search_text)
            values (?, ?, ?, ?, ?, ?, ?, ?, cast(? as jsonb), ?)
            on conflict (source_id) do update set name = excluded.name, food_group = excluded.food_group, kcal = excluded.kcal,
                protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, fiber_g = excluded.fiber_g,
                portions = excluded.portions, search_text = excluded.search_text
            where (c.name, c.food_group, c.kcal, c.protein_g, c.carbs_g, c.fat_g, c.fiber_g, c.portions, c.search_text)
                is distinct from (excluded.name, excluded.food_group, excluded.kcal, excluded.protein_g, excluded.carbs_g,
                    excluded.fat_g, excluded.fiber_g, excluded.portions, excluded.search_text)
            """, rows)).sum();
    }

    private Object[] row(Item item) {
        Nutrition n = item.nutrition();
        String others = item.otherNames() == null ? null : String.join(" ", item.otherNames());
        return new Object[] {item.sourceId(), item.name(), item.group(), n.kcal(), n.proteinG(), n.carbsG(), n.fatG(), n.fiberG(),
            json.writeValueAsString(item.portions()), FoodSearchText.of(item.name(), others)};
    }
}
