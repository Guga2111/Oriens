package com.oriens.oriens_api.health.adapter.taco;

import com.oriens.oriens_api.health.adapter.taco.TacoCatalog.Food;
import com.oriens.oriens_api.health.adapter.taco.TacoCatalog.Portion;
import com.oriens.oriens_api.health.adapter.taco.TacoCatalog.Table;
import com.oriens.oriens_api.health.application.FoodCatalogLoad.Item;
import com.oriens.oriens_api.health.domain.PortionOrigin;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Task #325: the files of the TACO and of its portions, as docs/guides/food-catalog.md describes them. */
class TacoCatalogTest {
    private final ObjectMapper json = JsonMapper.builder().build();
    private final Table table = read();
    private final Map<Integer, Food> foods = table.foods().stream().collect(Collectors.toMap(Food::id, Function.identity()));

    @Test
    void everyFoodHasItsCaloriesAndMacros() {
        assertThat(foods).as("no number twice").hasSize(592);
        assertThat(foods.keySet()).allMatch(id -> id >= 1 && id <= 597).as("what the TACO does not tell is left out").doesNotContain(450, 457, 458, 472, 591);
        assertThat(table.foods()).allSatisfy(food -> {
            assertThat(food.name()).isNotBlank().hasSizeLessThanOrEqualTo(120).isEqualTo(food.name().strip()).doesNotContain("  ");
            assertThat(food.group()).isNotBlank();
            assertThat(List.of(food.kcal(), food.protein(), food.carbs(), food.fat())).allMatch(value -> value.signum() >= 0);
        });
    }

    @Test
    void theValuesAreThoseOfThePublishedTable() {
        assertThat(foods.get(3)).isEqualTo(new Food(3, "Arroz, tipo 1, cozido", List.of("arroz branco"), "Cereais e derivados",
            new BigDecimal("128"), new BigDecimal("2.5"), new BigDecimal("28.1"), new BigDecimal("0.2"), new BigDecimal("1.6")));
        assertThat(foods.get(410)).extracting(Food::name, Food::kcal, Food::protein, Food::fat)
            .containsExactly("Frango, peito, sem pele, grelhado", new BigDecimal("159"), new BigDecimal("32"), new BigDecimal("2.5"));
        assertThat(foods.get(260).protein()).as("not applicable to an oil").isZero();
        assertThat(foods.get(387).fiber()).as("not analysed").isNull();
    }

    /** Anvisa and Oriens are the only origins, and a line of the act is always named. */
    @Test
    void everyPortionNamesItsOriginAndFoodsThatExist() throws Exception {
        List<Portion> portions = TacoCatalog.portions(json);
        List<Integer> named = portions.stream().flatMap(portion -> portion.foods().stream()).toList();
        assertThat(new HashSet<>(named)).as("one portion for each food").hasSize(named.size()).isSubsetOf(foods.keySet());
        assertThat(portions).allSatisfy(portion -> {
            assertThat(portion.grams()).isPositive();
            assertThat(portion.origin()).isIn(PortionOrigin.ANVISA, PortionOrigin.ORIENS);
            assertThat(portion.category() != null).isEqualTo(portion.origin() == PortionOrigin.ANVISA);
        });
        assertThat(portions).filteredOn(portion -> portion.origin() == PortionOrigin.ORIENS).extracting(p -> p.name() + " " + p.grams() + " " + p.foods())
            .containsExactly("4 colheres de sopa 100 [3, 5]", "1 concha média 120 [561]", "1 unidade 50 [53]", "1 unidade média 70 [182]", "1 unidade 50 [488, 489]");
        List<Item> items = TacoCatalog.items(table, portions);
        assertThat(items).filteredOn(item -> item.portions().isEmpty()).as("only in grams").hasSize(467);
        assertThat(items).filteredOn(item -> item.portions().stream().anyMatch(portion -> portion.origin() == PortionOrigin.ANVISA)).hasSize(118);
        assertThat(items).filteredOn(item -> item.sourceId() >= 259 && item.sourceId() <= 272 && item.name().matches("(Óleo|Azeite).*"))
            .as("the act gives oils in millilitres").hasSize(8).allMatch(item -> item.portions().isEmpty());
    }

    /** Annex V as rectified on 13/10/2022 gives these in grams; before, its column was only "g ou ml". */
    @Test
    void whatTheRectifiedActGivesInMillilitresHasNoPortion() throws Exception {
        Map<Integer, String> grams = TacoCatalog.items(table, TacoCatalog.portions(json)).stream().filter(item -> !item.portions().isEmpty())
            .collect(Collectors.toMap(Item::sourceId, item -> item.portions().stream().map(portion -> portion.name() + " " + portion.amount()).collect(Collectors.joining())));
        for (int yogurt : List.of(448, 449, 451, 452, 460)) assertThat(grams).containsEntry(yogurt, "1 porção 200");
        assertThat(grams).as("cream and coconut milk").containsEntry(447, "1 porção 15").containsEntry(523, "1 porção 15");
        for (int syrup : List.of(453, 503, 507, 508)) assertThat(grams).containsEntry(syrup, "1 porção 20");
        assertThat(grams).as("milk, a milk drink and juices").doesNotContainKeys(454, 455, 446, 209, 217);
    }

    @Test
    void aPortionForAFoodThatDoesNotExistStopsTheLoad() {
        assertThatThrownBy(() -> TacoCatalog.items(table, List.of(new Portion("1 porção", BigDecimal.TEN, PortionOrigin.ORIENS, null, List.of(458)))))
            .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("458");
    }

    private Table read() {
        try { return TacoCatalog.table(json); }
        catch (java.io.IOException e) { throw new java.io.UncheckedIOException(e); }
    }
}
