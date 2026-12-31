package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.FoodViews.FoodView;
import com.oriens.oriens_api.health.application.FoodViews.MealItemView;
import com.oriens.oriens_api.health.application.FoodViews.SavedMealView;
import com.oriens.oriens_api.health.domain.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static java.util.stream.Collectors.*;

/**
 * The meals an account saves, each with at least one food and maybe a private photo. Calories and nutrients are always
 * the sum of the foods as they are now; a day on record keeps its own copy.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class SavedMeals {
    private final SavedMealRepository meals;
    private final SavedMealItemRepository items;
    private final FoodLibrary library;
    private final MealPhotoFiles files;
    private final MealPhotoLinks links;
    private final HealthWrites writes;
    private final TransactionTemplate tx;
    private final EntityManager em;
    private final Clock clock;

    public record Photo(Resource file, String contentType) {}

    /** By name. */
    @Transactional(readOnly = true)
    public PageResponse<SavedMealView> page(Long owner, int page, int size) {
        PageRequest request = HealthPages.request(page, size);
        Page<SavedMeal> found = meals.findByUserIdOrderBySearchTextAscIdAsc(owner, request);
        return PageResponse.of(views(owner, found.getContent()), request, found.getTotalElements());
    }

    @Transactional(readOnly = true)
    public SavedMealView get(Long owner, Long id) {
        return view(owned(owner, id));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return meals.existsByIdAndUserId(id, owner);
    }

    public SavedMealView create(Long owner, SavedMealDraft draft) {
        writes.lock(owner);
        List<FoodPortion> portions = portions(owner, draft);
        SavedMeal meal = meals.saveAndFlush(new SavedMeal(owner, draft.name(), clock.instant()));
        write(meal, draft, portions);
        return view(meal);
    }

    /** Replaces everything but the photo, which has its own route. */
    public SavedMealView edit(Long owner, Long id, long expectedVersion, SavedMealDraft draft) {
        SavedMeal meal = locked(owner, id, expectedVersion);
        List<FoodPortion> portions = portions(owner, draft);
        items.deleteByMeal(owner, id);
        write(meal, draft, portions);
        meal.rename(draft.name());
        em.lock(meal, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        em.flush();
        return view(meal);
    }

    public void delete(Long owner, Long id, long expectedVersion) {
        SavedMeal meal = locked(owner, id, expectedVersion);
        meals.delete(meal);
        meals.flush();
        files.releaseAfterCommit(meal.getPhoto());
    }

    /**
     * Puts the photo in the place of the current one. The new photo is committed to the record before its file exists, in a
     * transaction of its own that ends before the next one starts: an upload never holds two connections. The second one
     * checks everything again, as the meal may have changed in between.
     */
    @Transactional(propagation = Propagation.NEVER)
    public SavedMealView putPhoto(Long owner, Long id, long expectedVersion, MultipartFile file) {
        PrivatePhoto photo = tx.execute(status -> {
            locked(owner, id, expectedVersion);
            return files.register(file);
        });
        return tx.execute(status -> {
            SavedMeal meal = locked(owner, id, expectedVersion);
            files.write(photo, file);
            return replace(meal, photo);
        });
    }

    public SavedMealView removePhoto(Long owner, Long id, long expectedVersion) {
        SavedMeal meal = locked(owner, id, expectedVersion);
        if (meal.getPhoto() == null) throw missingPhoto();
        return replace(meal, null);
    }

    /** The link stands for the session, but the photo must still belong to its owner. */
    @Transactional(readOnly = true)
    public Photo photo(Long owner, UUID photo, Long expires, String signature) {
        if (!links.allows(owner, photo, expires, signature)) throw missingPhoto();
        PrivatePhoto found = files.find(owner, photo).orElseThrow(SavedMeals::missingPhoto);
        return new Photo(files.read(photo).orElseThrow(SavedMeals::missingPhoto), found.contentType());
    }

    private SavedMealView replace(SavedMeal meal, PrivatePhoto photo) {
        PrivatePhoto old = meal.getPhoto();
        meal.place(photo);
        meals.saveAndFlush(meal);
        files.releaseAfterCommit(old);
        return view(meal);
    }

    /** The portion of each item, null for one in grams or millilitres. Every food must be one that the account can use. */
    private List<FoodPortion> portions(Long owner, SavedMealDraft draft) {
        Map<FoodRef, FoodView> foods = library.require(owner, draft.items().stream().map(SavedMealDraft.Item::food).toList());
        List<FoodPortion> chosen = new ArrayList<>();
        for (int i = 0; i < draft.items().size(); i++) {
            SavedMealDraft.Item item = draft.items().get(i);
            chosen.add(portion(foods.get(item.food()), item.portion(), "items[" + i + "].portion"));
        }
        return chosen;
    }

    private static FoodPortion portion(FoodView food, String name, String field) {
        if (name == null) {
            if (food.unit() == FoodUnit.PORTION)
                throw new WorkDomainException("INVALID_REQUEST", field, "Escolha a porção de “" + food.name() + "”.");
            return null;
        }
        return food.portions().stream().filter(portion -> portion.name().equals(name)).findFirst()
            .orElseThrow(() -> new WorkDomainException("INVALID_REQUEST", field, "“" + food.name() + "” não tem mais essa porção. Escolha outra."));
    }

    private void write(SavedMeal meal, SavedMealDraft draft, List<FoodPortion> portions) {
        List<SavedMealItem> rows = new ArrayList<>();
        for (int i = 0; i < portions.size(); i++) {
            SavedMealDraft.Item item = draft.items().get(i);
            rows.add(new SavedMealItem(meal.getUserId(), meal.getId(), i, item.food(), item.quantity(), portions.get(i)));
        }
        items.saveAllAndFlush(rows);
    }

    private SavedMeal locked(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        SavedMeal meal = owned(owner, id);
        HealthWrites.checkVersion(meal.getVersion(), expectedVersion);
        return meal;
    }

    private SavedMeal owned(Long owner, Long id) {
        return meals.findByIdAndUserId(id, owner)
            .orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "Refeição não encontrada."));
    }

    private static WorkDomainException missingPhoto() {
        return new WorkDomainException("NOT_FOUND", null, "Foto não encontrada.");
    }

    private SavedMealView view(SavedMeal meal) {
        return views(meal.getUserId(), List.of(meal)).getFirst();
    }

    /** One query for the items of all the meals and one per source for their foods. */
    List<SavedMealView> views(Long owner, List<SavedMeal> source) {
        if (source.isEmpty()) return List.of();
        List<SavedMealItem> rows = items.findByUserIdAndMealIdInOrderByPosition(owner, source.stream().map(SavedMeal::getId).toList());
        Map<FoodRef, FoodView> foods = library.find(owner, rows.stream().map(SavedMealItem::getFood).distinct().toList());
        Map<Long, List<MealItemView>> itemsOf = rows.stream()
            .collect(groupingBy(SavedMealItem::getMealId, mapping(row -> item(row, foods.get(row.getFood())), toList())));
        return source.stream().map(meal -> {
            List<MealItemView> own = itemsOf.getOrDefault(meal.getId(), List.of());
            List<Nutrition> parts = own.stream().map(MealItemView::nutrition).toList();
            return new SavedMealView(meal.getId(), meal.getVersion(), meal.getName(), links.issue(owner, meal.getPhoto()), Nutrition.sum(parts),
                Nutrition.missing(parts), own, FoodAttributions.of(own.stream().map(MealItemView::source)));
        }).toList();
    }

    /** The portion of a food of the person goes by its name of now; the others keep the one chosen. */
    private static MealItemView item(SavedMealItem row, FoodView food) {
        String portion = food.unit() == FoodUnit.PORTION ? food.portions().getFirst().name() : row.getPortionName();
        return new MealItemView(food.source(), food.id(), food.name(), food.brand(), food.unit(), row.getQuantity(), portion, row.getPortionAmount(),
            food.nutrition().of(row.amount(), food.baseAmount()));
    }
}
