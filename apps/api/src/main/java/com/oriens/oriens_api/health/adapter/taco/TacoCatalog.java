package com.oriens.oriens_api.health.adapter.taco;

import com.oriens.oriens_api.health.application.FoodCatalogLoad;
import com.oriens.oriens_api.health.application.FoodCatalogLoad.Item;
import com.oriens.oriens_api.health.domain.FoodPortion;
import com.oriens.oriens_api.health.domain.Nutrition;
import com.oriens.oriens_api.health.domain.PortionOrigin;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads the TACO from the files of the API at every start, with the portions that Oriens adds from other origins. A
 * broken file stops the start instead of leaving a partial catalogue. Source, licence and recipe: docs/guides/food-catalog.md.
 */
@Component
@RequiredArgsConstructor
@Slf4j
class TacoCatalog implements ApplicationRunner {
    private static final ClassPathResource FOODS = new ClassPathResource("health/taco.json");
    private static final ClassPathResource PORTIONS = new ClassPathResource("health/taco-portions.json");

    record Source(String edition, String url, String sha256) {}
    record Food(int id, String name, List<String> otherNames, String group, BigDecimal kcal, BigDecimal protein, BigDecimal carbs,
                BigDecimal fat, BigDecimal fiber) {}
    record Table(Source source, List<Food> foods) {}
    /** A portion and the numbers of the foods it is for. {@code category} is the line of the act of Anvisa it comes from. */
    record Portion(String name, BigDecimal grams, PortionOrigin origin, String category, List<Integer> foods) {}

    private final ObjectMapper json;
    private final FoodCatalogLoad load;

    @Override
    public void run(ApplicationArguments arguments) throws IOException {
        List<Item> items = items(table(json), portions(json));
        int written = load.load(items);
        log.info("TACO: {} foods, {} written", items.size(), written);
    }

    static Table table(ObjectMapper json) throws IOException {
        try (InputStream file = FOODS.getInputStream()) { return json.readValue(file, Table.class); }
    }

    static List<Portion> portions(ObjectMapper json) throws IOException {
        try (InputStream file = PORTIONS.getInputStream()) { return List.of(json.readValue(file, Portion[].class)); }
    }

    static List<Item> items(Table table, List<Portion> portions) {
        Map<Integer, List<FoodPortion>> portionsOf = new HashMap<>();
        for (Portion portion : portions)
            for (Integer food : portion.foods())
                portionsOf.computeIfAbsent(food, unused -> new ArrayList<>()).add(new FoodPortion(portion.name(), portion.grams(), portion.origin()));
        List<Item> items = table.foods().stream().map(food -> new Item(food.id(), food.name(), food.otherNames(), food.group(),
            new Nutrition(food.kcal(), food.protein(), food.carbs(), food.fat(), food.fiber()),
            portionsOf.getOrDefault(food.id(), List.of()))).toList();
        items.forEach(item -> portionsOf.remove(item.sourceId()));
        if (!portionsOf.isEmpty()) throw new IllegalArgumentException("Portions for foods that the TACO file does not have: " + portionsOf.keySet());
        return items;
    }
}
