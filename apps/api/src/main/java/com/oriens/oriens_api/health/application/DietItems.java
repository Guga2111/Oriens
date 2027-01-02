package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.FoodViews.Attribution;
import com.oriens.oriens_api.health.application.FoodViews.FoodView;
import com.oriens.oriens_api.health.application.FoodViews.SavedMealView;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Stream;

import static java.util.stream.Collectors.toMap;

/** Turns what the person chose into the copies that a plan and a day keep. */
@Component
@RequiredArgsConstructor
class DietItems {
    static final int MAX_PER_MEAL = 40;

    private final FoodLibrary library;
    private final SavedMealRepository meals;
    private final SavedMeals savedMeals;

    /** An item with the photo to show. The id is null until it is written. */
    record Item(Long id, DietItem content, PrivatePhoto photo) {}

    /**
     * The items in the order of the choices, in a fixed number of queries. Every food and saved meal must be one that
     * the account can use, and a kept item one of {@code current}.
     */
    List<Item> resolve(Long owner, List<DietChoice> choices, Collection<Item> current) {
        Map<Long, Item> kept = current.stream().collect(toMap(Item::id, item -> item));
        Map<FoodRef, FoodView> foods = library.require(owner, of(choices, DietChoice.Food.class).map(DietChoice.Food::food).toList());
        Map<Long, Item> saved = savedMeals(owner, of(choices, DietChoice.Meal.class).map(DietChoice.Meal::savedMealId).distinct().toList());
        return choices.stream().map(choice -> switch (choice) {
            case DietChoice.Keep keep -> keep(kept.get(keep.itemId()), keep.quantity());
            case DietChoice.Food food -> new Item(null, food(foods.get(food.food()), food), null);
            case DietChoice.Meal meal -> new Item(null, saved.get(meal.savedMealId()).content().withQuantity(meal.quantity()), saved.get(meal.savedMealId()).photo());
            case DietChoice.Quick quick -> new Item(null, DietItem.quick(quick.name(), quick.nutrition()), null);
        }).map(DietItems::checked).toList();
    }

    /** The photo that each saved meal has now, for the items that follow a plan. */
    Map<Long, PrivatePhoto> photos(Long owner, Collection<Long> savedMealIds) {
        if (savedMealIds.isEmpty()) return Collections.emptyMap();
        return meals.findByUserIdAndIdIn(owner, savedMealIds).stream().filter(meal -> meal.getPhoto() != null)
            .collect(toMap(SavedMeal::getId, SavedMeal::getPhoto));
    }

    /** The credits of every source behind the items, also those inside a saved meal. */
    static List<Attribution> attributions(Stream<Item> items) {
        return FoodAttributions.of(items.flatMap(item -> item.content().credits().stream()));
    }

    private Map<Long, Item> savedMeals(Long owner, List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        List<SavedMeal> found = meals.findByUserIdAndIdIn(owner, ids);
        if (found.size() < ids.size()) throw SavedMeals.missing();
        Map<Long, PrivatePhoto> photos = new HashMap<>();
        found.forEach(meal -> photos.put(meal.getId(), meal.getPhoto()));
        return savedMeals.views(owner, found).stream().collect(toMap(SavedMealView::id, meal -> new Item(null,
            DietItem.ofMeal(meal.id(), meal.name(), meal.nutrition(), meal.missing(), meal.attributions().stream().map(Attribution::source).toList(), BigDecimal.ONE),
            photos.get(meal.id()))));
    }

    private static DietItem food(FoodView food, DietChoice.Food choice) {
        return DietItem.ofFood(choice.food(), food.name(), food.brand(), food.unit(), food.nutrition(),
            FoodLibrary.portion(food, choice.portion(), "items"), choice.quantity());
    }

    private static Item keep(Item item, BigDecimal quantity) {
        if (item == null) throw new WorkDomainException("NOT_FOUND", null, "Este item não está mais na refeição. Recarregue antes de salvar.");
        return quantity == null ? item : new Item(item.id(), item.content().withQuantity(quantity), item.photo());
    }

    private static Item checked(Item item) {
        if (!item.content().isWithinLimits())
            throw new WorkDomainException("INVALID_REQUEST", "items", "A quantidade de “" + item.content().name() + "” é grande demais.");
        return item;
    }

    private static <T extends DietChoice> Stream<T> of(List<DietChoice> choices, Class<T> type) {
        return choices.stream().filter(type::isInstance).map(type::cast);
    }
}
