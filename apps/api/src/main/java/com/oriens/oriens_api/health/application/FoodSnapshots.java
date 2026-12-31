package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.FoodCatalogProvider.Product;
import com.oriens.oriens_api.health.domain.FoodSearchText;
import com.oriens.oriens_api.health.domain.Nutrition;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Keeps the products of Open Food Facts that a search brought, one row per barcode, as the source last told them. */
@Component
@RequiredArgsConstructor
class FoodSnapshots {
    private final JdbcTemplate db;
    private final Clock clock;

    /** Always in the order of the barcodes, so two searches wait for each other instead of deadlocking. Returns the ids in the order given. */
    @Transactional
    public List<Long> store(List<Product> products) {
        if (products.isEmpty()) return List.of();
        Timestamp now = Timestamp.from(clock.instant());
        db.batchUpdate("""
            insert into health_food_open_food_facts
                (barcode, name, brand, unit, kcal, protein_g, carbs_g, fat_g, fiber_g, serving_amount, search_text, fetched_at)
            values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            on conflict (barcode) do update set name = excluded.name, brand = excluded.brand, unit = excluded.unit,
                kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,
                fiber_g = excluded.fiber_g, serving_amount = excluded.serving_amount, search_text = excluded.search_text,
                fetched_at = excluded.fetched_at
            """, products.stream().sorted(Comparator.comparing(Product::barcode)).map(product -> row(product, now)).toList());
        Map<String, Long> ids = new HashMap<>();
        db.query(connection -> {
            var query = connection.prepareStatement("select id, barcode from health_food_open_food_facts where barcode = any(?)");
            query.setArray(1, connection.createArrayOf("varchar", products.stream().map(Product::barcode).toArray()));
            return query;
        }, row -> { ids.put(row.getString("barcode"), row.getLong("id")); });
        return products.stream().map(product -> ids.get(product.barcode())).toList();
    }

    private static Object[] row(Product product, Timestamp now) {
        Nutrition n = product.nutrition();
        return new Object[] {product.barcode(), product.name(), product.brand(), product.unit().name(), n.kcal(), n.proteinG(), n.carbsG(),
            n.fatG(), n.fiberG(), product.servingAmount(), FoodSearchText.of(product.name(), product.brand(), product.barcode()), now};
    }
}
