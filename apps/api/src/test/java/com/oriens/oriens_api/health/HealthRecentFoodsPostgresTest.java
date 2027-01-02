package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.stream.Stream;

import static com.oriens.oriens_api.health.HealthApi.*;
import static com.oriens.oriens_api.health.HealthMealPlansPostgresTest.quick;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #329: what the person can add again without searching. 25/12/2026 is a Friday. */
@DietTest
class HealthRecentFoodsPostgresTest {
    private static final String DAY = "2026-12-25", RECENT = FOODS + "/recent";

    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory factory;
    private Account owner;

    @BeforeEach
    void setup() {
        today.setDay(DAY);
        owner = api.account();
    }

    @Test
    void theLastOnesComeFirstThenTheMostUsedWithoutRepeating() throws Exception {
        // Twelve foods: the two of the first days were eaten more often, and only ten places are for the last ones.
        List<String> foods = Stream.iterate(0, i -> i < 12, i -> i + 1).map(i -> "F" + i).toList();
        String rice = choice("TACO", taco(3), "100", null);
        for (int i = 0; i < 2; i++) api.eat(owner, "2026-12-01", "LUNCH", rice);
        String[] items = new String[12];
        for (int i = 0; i < 12; i++) items[i] = api.portionOf(owner, foods.get(i), "100");
        for (int i = 0; i < 3; i++) api.eat(owner, "2026-12-02", "LUNCH", items[0]);
        for (String item : items) api.eat(owner, DAY, "LUNCH", item);
        for (int i = 0; i < 2; i++) api.eat(owner, "2026-12-03", "LUNCH", rice);

        JsonNode found = recent(owner);
        assertThat(names(found, "foods").subList(1, 10)).as("the last ones").containsExactly("F11", "F10", "F9", "F8", "F7", "F6", "F5", "F4", "F3");
        assertThat(names(found, "foods").subList(10, 13)).as("then the most used").containsExactly("F0", "F2", "F1");
        assertThat(names(found, "foods")).doesNotHaveDuplicates().hasSize(13);
        assertThat(found.path("foods").get(0).path("source").asString()).isEqualTo("TACO");
        assertThat(found.path("attributions")).extracting(credit -> credit.path("source").asString()).containsExactly("TACO");
    }

    /** The food and the saved meal come exactly as the search answers them, so the screen adds both the same way. */
    @Test
    void eachOneComesInTheShapeOfTheSearch() throws Exception {
        JsonNode cake = api.food(owner, "Bolo da casa");
        long meal = api.create(MEALS, meal("Bolo com arroz", item("CUSTOM", cake.path("id").asLong(), "1", "1 unidade"), item("TACO", taco(3), "100", null)), owner).path("id").asLong();
        api.eat(owner, DAY, "SNACK", choice("SAVED_MEAL", meal, "1", null));
        JsonNode found = recent(owner), searched = api.ok(get(FOODS).param("q", "bolo casa").param("external", "false"), null, owner);
        assertThat(found.path("foods")).isEqualTo(searched.path("foods"));
        JsonNode searchedMeal = api.ok(get(FOODS).param("q", "bolo arroz").param("external", "false"), null, owner).path("meals");
        assertThat(found.path("meals")).isEqualTo(searchedMeal).hasSize(1);
        assertThat(found.path("meals").get(0).path("attributions")).hasSize(1);
    }

    @Test
    void onlyWhatWasEatenCountsAndANewAccountStartsWithWhatItCreated() throws Exception {
        assertThat(recent(owner).path("foods")).isEmpty();
        api.food(owner, "Antigo");
        api.food(owner, "Novo");
        assertThat(names(recent(owner), "foods")).as("the newest first").containsExactly("Novo", "Antigo");

        api.eat(owner, DAY, "LUNCH", choice("TACO", taco(3), "100", null));
        api.eat(owner, DAY, "SUPPER", quick("300"));
        assertThat(names(recent(owner), "foods")).as("no quick entry").hasSize(3).doesNotContain("Lançamento rápido");
        api.answer(owner, DAY, "LUNCH", "PENDING");
        assertThat(names(recent(owner), "foods")).containsExactly("Novo", "Antigo");
        api.answer(owner, DAY, "LUNCH", "SKIPPED");
        assertThat(names(recent(owner), "foods")).containsExactly("Novo", "Antigo");
    }

    @Test
    void whatWasDeletedOrIsOlderThanAYearIsLeftOut() throws Exception {
        JsonNode gone = api.food(owner, "Excluído");
        api.eat(owner, DAY, "LUNCH", choice("CUSTOM", gone.path("id").asLong(), "1", "1 unidade"));
        api.eat(owner, "2025-12-25", "LUNCH", choice("TACO", taco(3), "100", null));
        api.eat(owner, "2025-12-24", "LUNCH", choice("TACO", taco(410), "100", null));
        assertThat(names(recent(owner), "foods")).hasSize(2).contains("Excluído");
        assertThat(api.send(delete(CUSTOM_FOODS + "/" + gone.path("id")).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        assertThat(names(recent(owner), "foods")).hasSize(1).doesNotContain("Excluído");
    }

    @Test
    void nothingOfAnotherAccountShowsUp() throws Exception {
        String cake = api.portionOf(owner, "Só meu", "100");
        long meal = api.create(MEALS, meal("Só minha", item("TACO", taco(3), "100", null)), owner).path("id").asLong();
        api.eat(owner, DAY, "LUNCH", cake);
        api.eat(owner, DAY, "LUNCH", choice("SAVED_MEAL", meal, "1", null));
        JsonNode other = recent(api.account());
        assertThat(other.path("foods")).isEmpty();
        assertThat(other.path("meals")).isEmpty();
        assertThat(api.mvc().perform(get(RECENT)).andReturn().getResponse().getStatus()).isEqualTo(401);
    }

    /** Many foods of every source take as many queries as one of each, and the list stops at its size. */
    @Test
    void theQueriesDoNotGrowWithTheHistoryAndNothingIsWritten(CapturedOutput output) throws Exception {
        fill(1);
        long few = statements();
        fill(30);
        assertThat(statements()).isEqualTo(few).isLessThanOrEqualTo(12);
        JsonNode found = recent(owner);
        assertThat(found.path("foods")).hasSize(20);
        assertThat(found.path("meals")).hasSize(6);

        String before = rows();
        recent(owner);
        assertThat(rows()).isEqualTo(before);
        assertThat(output).doesNotContain("Alimento secreto");
    }

    private void fill(int count) throws Exception {
        for (int i = 0; i < count; i++) {
            long food = api.food(owner, "Alimento secreto " + count + " " + i).path("id").asLong();
            api.eat(owner, DAY, "LUNCH", choice("CUSTOM", food, "1", "1 unidade"));
            api.eat(owner, "2026-12-24", "LUNCH", choice("TACO", taco(i + 1), "100", null));
            if (i >= 8) continue;
            long meal = api.create(MEALS, meal("Refeição " + i, item("CUSTOM", food, "1", "1 unidade"), item("TACO", taco(i + 1), "100", null)), owner).path("id").asLong();
            api.eat(owner, "2026-12-23", "LUNCH", choice("SAVED_MEAL", meal, "1", null));
        }
    }

    private long statements() throws Exception {
        Statistics statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        recent(owner);
        return statistics.getPrepareStatementCount();
    }

    private String rows() {
        return Stream.of("health_meal_day", "health_nutrition_entry", "health_food_custom", "health_saved_meal", "health_saved_meal_item")
            .map(table -> db.queryForObject("select count(*) || ':' || coalesce(string_agg(t::text, '|' order by t.id), '') from " + table + " t where user_id = ?", String.class, owner.id()))
            .toList().toString();
    }

    private JsonNode recent(Account as) throws Exception { return api.ok(get(RECENT), null, as); }

    private long taco(int sourceId) { return db.queryForObject("select id from health_food_catalog order by abs(source_id - ?) , id limit 1", Long.class, sourceId); }

    private static List<String> names(JsonNode found, String list) {
        return found.path(list).valueStream().map(row -> row.path("name").asString()).toList();
    }
}
