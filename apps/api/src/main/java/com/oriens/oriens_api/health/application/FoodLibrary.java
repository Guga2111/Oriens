package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.FoodViews.FoodView;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The foods an account can use: the TACO, the products kept from Open Food Facts and the ones it created. */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class FoodLibrary {
    private final TacoFoodRepository taco;
    private final OpenFoodFactsFoodRepository packaged;
    private final CustomFoodRepository custom;

    /** The foods as they are now, in one query per source. One that the account cannot use is absent. */
    Map<FoodRef, FoodView> find(Long owner, Collection<FoodRef> foods) {
        Map<FoodRef, FoodView> found = new HashMap<>();
        taco.findAllById(ids(foods, FoodSource.TACO)).forEach(food -> put(found, view(food)));
        packaged.findAllById(ids(foods, FoodSource.OPEN_FOOD_FACTS)).forEach(food -> put(found, view(food)));
        custom.findByUserIdAndIdIn(owner, ids(foods, FoodSource.CUSTOM)).forEach(food -> put(found, view(food)));
        return found;
    }

    /** Like {@link #find}, for a write: every food must be one that the account can use. */
    Map<FoodRef, FoodView> require(Long owner, Collection<FoodRef> foods) {
        Map<FoodRef, FoodView> found = find(owner, foods);
        if (!found.keySet().containsAll(foods)) throw missing();
        return found;
    }

    static FoodView view(TacoFood food) {
        return new FoodView(FoodSource.TACO, food.getId(), food.getName(), null, null, FoodUnit.G, FoodUnit.G.getBase(), food.getNutrition(), food.getPortions());
    }

    static FoodView view(OpenFoodFactsFood food) {
        List<FoodPortion> serving = food.getServingAmount() == null ? List.of()
            : List.of(new FoodPortion("1 porção", food.getServingAmount(), PortionOrigin.OPEN_FOOD_FACTS));
        return new FoodView(FoodSource.OPEN_FOOD_FACTS, food.getId(), food.getName(), food.getBrand(), food.getBarcode(), food.getUnit(),
            food.getUnit().getBase(), food.getNutrition(), serving);
    }

    static FoodView view(CustomFood food) {
        return new FoodView(FoodSource.CUSTOM, food.getId(), food.getName(), null, null, FoodUnit.PORTION, FoodUnit.PORTION.getBase(), food.getNutrition(),
            List.of(new FoodPortion(food.getPortion(), BigDecimal.ONE, PortionOrigin.OWN)));
    }

    /** The portion that the person chose, null for a quantity in grams or millilitres. */
    static FoodPortion portion(FoodView food, String name, String field) {
        if (name == null) {
            if (food.unit() == FoodUnit.PORTION)
                throw new WorkDomainException("INVALID_REQUEST", field, "Escolha a porção de “" + food.name() + "”.");
            return null;
        }
        return food.portions().stream().filter(portion -> portion.name().equals(name)).findFirst()
            .orElseThrow(() -> new WorkDomainException("INVALID_REQUEST", field, "“" + food.name() + "” não tem mais essa porção. Escolha outra."));
    }

    static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Alimento não encontrado.");
    }

    private static void put(Map<FoodRef, FoodView> found, FoodView food) {
        found.put(FoodRef.of(food.source(), food.id()), food);
    }

    private static List<Long> ids(Collection<FoodRef> foods, FoodSource source) {
        return foods.stream().filter(food -> food.source() == source).map(FoodRef::id).distinct().toList();
    }
}
