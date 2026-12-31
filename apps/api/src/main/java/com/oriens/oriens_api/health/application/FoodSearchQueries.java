package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.CustomFood;
import com.oriens.oriens_api.health.domain.OpenFoodFactsFood;
import com.oriens.oriens_api.health.domain.SavedMeal;
import com.oriens.oriens_api.health.domain.TacoFood;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Finds foods and meals by their words in Postgres. What starts with one of the words comes first, then by name. */
@Component
@RequiredArgsConstructor
class FoodSearchQueries {
    private final EntityManager em;

    List<SavedMeal> meals(Long owner, List<String> words, int limit) {
        return find(SavedMeal.class, "health_saved_meal", owner, words, limit);
    }

    List<CustomFood> custom(Long owner, List<String> words, int limit) {
        return find(CustomFood.class, "health_food_custom", owner, words, limit);
    }

    List<TacoFood> taco(List<String> words, int limit) {
        return find(TacoFood.class, "health_food_catalog", null, words, limit);
    }

    List<OpenFoodFactsFood> packaged(List<String> words, int limit) {
        return find(OpenFoodFactsFood.class, "health_food_open_food_facts", null, words, limit);
    }

    /** A null owner is for the tables that have none. The name of the table is a constant of this class. */
    private <T> List<T> find(Class<T> type, String table, Long owner, List<String> words, int limit) {
        Map<String, Object> params = new LinkedHashMap<>();
        String where = SearchSql.every("f.search_text", words, params);
        StringBuilder starts = new StringBuilder("false");
        for (int i = 0; i < words.size(); i++) {
            params.put("start" + i, SearchSql.escape(words.get(i)) + "%");
            starts.append(" or f.search_text like :start").append(i).append(" escape '\\'");
        }
        if (owner != null) params.put("owner", owner);
        Query query = em.createNativeQuery("select f.* from " + table + " f where " + (owner == null ? "true" : "f.user_id = :owner") + where
            + " order by case when " + starts + " then 0 else 1 end, f.search_text collate \"C\", f.id", type);
        params.forEach(query::setParameter);
        @SuppressWarnings("unchecked")
        List<T> found = query.setMaxResults(limit).getResultList();
        return found;
    }
}
