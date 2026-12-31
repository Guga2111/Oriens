package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.FoodUnit;
import com.oriens.oriens_api.health.domain.Nutrition;

import java.math.BigDecimal;
import java.util.List;

/** An external source of packaged foods. Only the words of the search leave Oriens. */
public interface FoodCatalogProvider {
    /** Per 100 g or 100 ml, as {@code unit} says. The brand and the serving of the label may be null. */
    record Product(String barcode, String name, String brand, FoodUnit unit, Nutrition nutrition, BigDecimal servingAmount) {}

    /**
     * The products that match, the best first. One without calories or a macronutrient is left out.
     *
     * @throws FoodSourceException when the source cannot answer now
     */
    List<Product> search(String query);
}
