package com.oriens.oriens_api.health.adapter.openfoodfacts;

import com.oriens.oriens_api.health.application.FoodCatalogProvider;
import com.oriens.oriens_api.health.application.FoodSourceException;
import com.oriens.oriens_api.health.domain.FoodUnit;
import com.oriens.oriens_api.health.domain.Nutrition;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.regex.Pattern;

/**
 * The products of Open Food Facts sold in Brazil, by name, brand or barcode, from the search service that it points to for
 * full text. Only data, under the ODbL: no image nor its address is asked for. The words go in the body of the
 * request, so they are in no URL, and no message of this class carries them. Never retried here.
 */
class OpenFoodFactsBrProvider implements FoodCatalogProvider {
    static final int PAGE = 20;
    /** Far above what 20 products take. */
    static final int MAX_BYTES = 512 * 1024;
    private static final int NAME_MAX = 200;
    private static final int BRAND_MAX = 100;
    private static final BigDecimal KCAL_MAX = new BigDecimal(900);
    private static final BigDecimal HUNDRED = new BigDecimal(100);
    private static final BigDecimal SERVING_MAX = new BigDecimal(5000);
    private static final Pattern NOT_A_WORD = Pattern.compile("[^\\p{L}\\p{M}\\p{N}]+");
    private static final Pattern BARCODE = Pattern.compile("[0-9]{4,24}");
    /** The brands come as tags of a language: "xx:vigor". */
    private static final Pattern TAG = Pattern.compile("^[a-z]{2}:");
    private static final List<String> FIELDS = List.of("code", "product_name", "product_name_pt", "brands", "serving_quantity",
        "serving_quantity_unit", "product_quantity_unit", "nutrition_data_per", "nutriments");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final RestClient http;
    private final OpenFoodFactsLimit limit;

    OpenFoodFactsBrProvider(RestClient http, OpenFoodFactsLimit limit) {
        this.http = http;
        this.limit = limit;
    }

    @Override
    public List<Product> search(String query) {
        // In lower case and without symbols, nothing the person types is an operator of the query language.
        String words = NOT_A_WORD.matcher(query.toLowerCase(Locale.ROOT)).replaceAll(" ").strip();
        if (words.isEmpty()) return List.of();
        limit.start();
        try {
            JsonNode answer = post(Map.of("q", "countries:\"en:brazil\" AND (" + words + ")", "langs", List.of("pt"), "page_size", PAGE, "fields", FIELDS));
            if (!answer.path("hits").isArray() || answer.path("timed_out").asBoolean(false))
                throw new FoodSourceException("Open Food Facts gave an incomplete answer");
            Map<String, Product> products = new LinkedHashMap<>();
            for (JsonNode hit : answer.path("hits")) product(hit).ifPresent(product -> products.putIfAbsent(product.barcode(), product));
            return List.copyOf(products.values());
        } catch (FoodSourceException e) {
            limit.failed();
            throw e;
        }
    }

    private JsonNode post(Map<String, Object> body) {
        try {
            return http.post().uri("/search").contentType(MediaType.APPLICATION_JSON).body(JSON.writeValueAsString(body)).exchange((request, response) -> {
                if (response.getStatusCode().value() != HttpStatus.OK.value())
                    throw new FoodSourceException("Open Food Facts answered " + response.getStatusCode().value());
                byte[] content = response.getBody().readNBytes(MAX_BYTES + 1);
                if (content.length > MAX_BYTES) throw new FoodSourceException("Open Food Facts answered more than " + MAX_BYTES + " bytes");
                return JSON.readTree(content);
            });
        } catch (RestClientException | JacksonException e) {
            // The cause is not kept: its message could quote the answer.
            throw new FoodSourceException("Open Food Facts could not be read: " + e.getClass().getSimpleName());
        }
    }

    /** Empty without a barcode, a name, the calories and the three macronutrients, or with values that no food has. */
    static Optional<Product> product(JsonNode hit) {
        String barcode = text(hit.path("code"), Integer.MAX_VALUE), name = name(hit);
        JsonNode nutriments = hit.path("nutriments");
        Nutrition nutrition = new Nutrition(value(nutriments, "energy-kcal_100g", KCAL_MAX), value(nutriments, "proteins_100g", HUNDRED),
            value(nutriments, "carbohydrates_100g", HUNDRED), value(nutriments, "fat_100g", HUNDRED), value(nutriments, "fiber_100g", HUNDRED));
        if (barcode == null || !BARCODE.matcher(barcode).matches() || name == null || !complete(nutrition)) return Optional.empty();
        FoodUnit unit = unit(hit);
        return Optional.of(new Product(barcode, name, brand(hit.path("brands")), unit, nutrition, serving(hit, unit)));
    }

    /** The source leaves the fibre out of most products, so only its absence is accepted. */
    private static boolean complete(Nutrition n) {
        return n.kcal() != null && n.proteinG() != null && n.carbsG() != null && n.fatG() != null;
    }

    private static String name(JsonNode hit) {
        String portuguese = text(hit.path("product_name_pt"), NAME_MAX);
        return portuguese != null ? portuguese : text(hit.path("product_name"), NAME_MAX);
    }

    /** "100g" is what the source says of most drinks too, so any amount of the product in millilitres tells one. */
    private static FoodUnit unit(JsonNode hit) {
        boolean liquid = "100ml".equalsIgnoreCase(hit.path("nutrition_data_per").asString(""))
            || isMillilitres(hit.path("product_quantity_unit")) || isMillilitres(hit.path("serving_quantity_unit"));
        return liquid ? FoodUnit.ML : FoodUnit.G;
    }

    private static boolean isMillilitres(JsonNode unit) { return "ml".equalsIgnoreCase(unit.asString("")); }

    /** Only in the unit of the product: grams never become millilitres. */
    private static BigDecimal serving(JsonNode hit, FoodUnit unit) {
        if (!unit.name().equalsIgnoreCase(hit.path("serving_quantity_unit").asString(""))) return null;
        BigDecimal amount = number(hit.path("serving_quantity"));
        if (amount == null) return null;
        amount = amount.setScale(2, RoundingMode.HALF_UP);
        return amount.signum() > 0 && amount.compareTo(SERVING_MAX) <= 0 ? amount : null;
    }

    private static String brand(JsonNode brands) {
        JsonNode first = brands.isArray() ? brands.path(0) : brands;
        String brand = text(first, BRAND_MAX);
        return brand == null ? null : text(TAG.matcher(brand).replaceFirst(""), BRAND_MAX);
    }

    /** Null when the source does not tell the value or tells an impossible one: never zero in its place. */
    private static BigDecimal value(JsonNode nutriments, String name, BigDecimal max) {
        BigDecimal value = number(nutriments.path(name));
        return value == null || value.signum() < 0 || value.compareTo(max) > 0 ? null : value.setScale(1, RoundingMode.HALF_UP);
    }

    /** Null also for a number out of range, as 1e400, that would otherwise take the whole answer down. */
    private static BigDecimal number(JsonNode value) { return value.isNumber() ? value.decimalValueOpt().orElse(null) : null; }

    private static String text(JsonNode value, int max) { return value.isString() ? text(value.asString(), max) : null; }

    /** What anyone may have typed there, as one line. */
    private static String text(String value, int max) {
        String line = value.replaceAll("[\\p{C}\\p{Z}\\s]+", " ").strip();
        if (line.codePointCount(0, line.length()) > max) line = line.substring(0, line.offsetByCodePoints(0, max)).strip();
        return line.isEmpty() ? null : line;
    }
}
