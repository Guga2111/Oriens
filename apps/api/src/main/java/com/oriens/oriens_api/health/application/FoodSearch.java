package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.FoodViews.FoodSearchView;
import com.oriens.oriens_api.health.application.FoodViews.FoodView;
import com.oriens.oriens_api.health.application.FoodViews.SavedMealView;
import com.oriens.oriens_api.health.domain.FoodSearchText;
import com.oriens.oriens_api.health.domain.OpenFoodFactsFood;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * One search over everything: the meals and foods of the person, then the TACO, then Open Food Facts. The local part
 * never depends on the external one, and no connection is held while it is awaited.
 */
@Service
public class FoodSearch {
    static final int QUERY_MIN = 2;
    static final int QUERY_MAX = 100;
    private static final int MEALS = 10;
    private static final int CUSTOM = 20;
    private static final int TACO = 30;
    private static final int PACKAGED = 20;
    private static final Pattern BARCODE = Pattern.compile("[0-9]{8,14}");
    private static final String NOTICE = "O Open Food Facts não respondeu agora. Mostrando o que já está no Oriens.";

    private final FoodSearchQueries queries;
    private final OpenFoodFactsFoodRepository packaged;
    private final SavedMeals meals;
    private final ExternalFoods external;
    private final TransactionTemplate read;

    private record Local(List<SavedMealView> meals, List<FoodView> foods) {}

    FoodSearch(FoodSearchQueries queries, OpenFoodFactsFoodRepository packaged, SavedMeals meals, ExternalFoods external, PlatformTransactionManager transactions) {
        this.queries = queries;
        this.packaged = packaged;
        this.meals = meals;
        this.external = external;
        this.read = new TransactionTemplate(transactions);
        this.read.setReadOnly(true);
    }

    /** With {@code askExternal} false, Open Food Facts is not called and only the products already kept are searched. */
    public FoodSearchView search(Long owner, String rawQuery, boolean askExternal) {
        String query = rawQuery == null ? "" : rawQuery.strip().replaceAll("\\s+", " ");
        List<String> words = FoodSearchText.terms(query);
        if (query.length() < QUERY_MIN || query.length() > QUERY_MAX || words.isEmpty())
            throw new WorkDomainException("INVALID_REQUEST", "q", "Digite de " + QUERY_MIN + " a " + QUERY_MAX + " caracteres para buscar.");

        // A barcode names one product: with it here, there is nothing to ask.
        boolean known = BARCODE.matcher(query).matches() && packaged.existsByBarcode(query);
        CompletableFuture<List<Long>> asked = askExternal && !known ? external.search(query) : CompletableFuture.completedFuture(List.of());
        Local local = read.execute(status -> new Local(meals.views(owner, queries.meals(owner, words, MEALS)),
            Stream.concat(queries.custom(owner, words, CUSTOM).stream().map(FoodLibrary::view),
                queries.taco(words, TACO).stream().map(FoodLibrary::view)).toList()));
        Optional<List<Long>> answer = external.await(asked);
        List<FoodView> products = read.execute(status -> products(answer.orElse(List.of()), words));

        List<FoodView> foods = Stream.concat(local.foods().stream(), products.stream()).toList();
        return new FoodSearchView(local.meals(), foods, answer.isEmpty(), answer.isEmpty() ? NOTICE : null,
            FoodAttributions.of(foods.stream().map(FoodView::source)));
    }

    /** What the source just found, in its order, and then what was kept from it before and also matches. */
    private List<FoodView> products(List<Long> found, List<String> words) {
        Map<Long, OpenFoodFactsFood> byId = new HashMap<>();
        packaged.findAllById(found).forEach(food -> byId.put(food.getId(), food));
        Map<Long, OpenFoodFactsFood> ranked = new LinkedHashMap<>();
        found.stream().map(byId::get).filter(Objects::nonNull).forEach(food -> ranked.put(food.getId(), food));
        queries.packaged(words, PACKAGED).forEach(food -> ranked.putIfAbsent(food.getId(), food));
        return ranked.values().stream().limit(PACKAGED).map(FoodLibrary::view).toList();
    }
}
