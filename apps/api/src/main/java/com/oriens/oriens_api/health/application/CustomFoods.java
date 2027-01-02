package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.FoodViews.CustomFoodView;
import com.oriens.oriens_api.health.domain.CustomFood;
import com.oriens.oriens_api.health.domain.Nutrition;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;

/** The foods an account creates. A saved meal follows them: an edit changes its calories. */
@Service
@Transactional
@RequiredArgsConstructor
public class CustomFoods {
    private final CustomFoodRepository foods;
    private final SavedMealItemRepository items;
    private final HealthWrites writes;
    private final Clock clock;

    /** By name. */
    @Transactional(readOnly = true)
    public PageResponse<CustomFoodView> page(Long owner, int page, int size) {
        PageRequest request = HealthPages.request(page, size);
        Page<CustomFood> found = foods.findByUserIdOrderBySearchTextAscIdAsc(owner, request);
        return PageResponse.of(found.map(CustomFoods::view).getContent(), request, found.getTotalElements());
    }

    @Transactional(readOnly = true)
    public CustomFoodView get(Long owner, Long id) {
        return view(owned(owner, id));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return foods.existsByIdAndUserId(id, owner);
    }

    public CustomFoodView create(Long owner, String name, String portion, Nutrition nutrition) {
        writes.lock(owner);
        return view(foods.saveAndFlush(new CustomFood(owner, name, portion, nutrition, clock.instant())));
    }

    public CustomFoodView edit(Long owner, Long id, long expectedVersion, String name, String portion, Nutrition nutrition) {
        CustomFood food = locked(owner, id, expectedVersion);
        food.describe(name, portion, nutrition);
        return view(foods.saveAndFlush(food));
    }

    /** Refused while a saved meal has it: the meal would lose a food, and maybe the only one, without the person noticing. */
    public void delete(Long owner, Long id, long expectedVersion) {
        CustomFood food = locked(owner, id, expectedVersion);
        List<String> meals = items.mealsWithCustomFood(owner, id);
        if (!meals.isEmpty())
            throw new WorkDomainException("FOOD_IN_USE", null, "Este alimento está em “" + meals.getFirst() + "”"
                + switch (meals.size()) {
                    case 1 -> "";
                    case 2 -> " e em mais 1 refeição salva";
                    default -> " e em mais " + (meals.size() - 1) + " refeições salvas";
                } + ". Tire-o de lá antes de excluir.");
        foods.delete(food);
        foods.flush();
    }

    private CustomFood locked(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        CustomFood food = owned(owner, id);
        HealthWrites.checkVersion(food.getVersion(), expectedVersion);
        return food;
    }

    private CustomFood owned(Long owner, Long id) {
        return foods.findByIdAndUserId(id, owner).orElseThrow(FoodLibrary::missing);
    }

    private static CustomFoodView view(CustomFood food) {
        return new CustomFoodView(food.getId(), food.getVersion(), food.getName(), food.getPortion(), food.getNutrition());
    }
}
