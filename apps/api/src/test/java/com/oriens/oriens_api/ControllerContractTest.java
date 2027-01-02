package com.oriens.oriens_api;

import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.MappedSuperclass;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.MethodParameter;
import org.springframework.core.ResolvableType;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.data.domain.Slice;
import org.springframework.http.HttpEntity;
import org.springframework.util.ClassUtils;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.*;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Controllers exchange DTOs and records only: no JPA entity and no Spring Data Page/Slice in a response or
 * request body, at any depth. Untyped bodies (Object or wildcard) hide what is serialized, so each one must be
 * justified below. A body that is itself a list must be a PageResponse or be listed in UNPAGED.
 *
 * <p>Limits: only methods declared on @RestController classes; only return values and @RequestBody (not
 * @ModelAttribute or @RequestPart); UNTYPED matches by method name, so an overload shares the exemption; a generic
 * permitted subtype of a sealed type is read without its type arguments (reported as untyped); interfaces and
 * abstract classes that are not sealed are checked only through their own getters; UNPAGED covers the body itself,
 * not a list inside a view, and also matches by method name.
 */
class ControllerContractTest {
    private static final String ROOT = "com.oriens.oriens_api";

    /** Untyped on purpose: on an idempotent replay the creation body is the stored JSON, not a view. */
    private static final Set<String> UNTYPED = Set.of(
        "GoalController#create", "GoalController#createMilestone",
        "HabitController#create", "InvestmentController#create", "InvestmentController#patch",
        "InvestmentController#addValuation", "InvestmentController#replaceValuation",
        "InvestmentController#addMovement", "InvestmentController#replaceMovement",
        "ProjectController#create", "ProjectController#objective", "ProjectController#column",
        "TaskController#create", "TaskLabelController#create", "WorkHomeController#create",
        "EntertainmentLibraryController#add", "EntertainmentLibraryController#addGameSession",
        "EntertainmentLibraryController#addReadingSession", "EntertainmentCollectionController#create",
        "EntertainmentQuoteController#create", "HealthWeightController#create",
        "HealthCustomExerciseController#create", "HealthRoutineController#create", "HealthSessionController#start",
        "HealthSessionController#addExercises", "HealthSessionController#addSet",
        "HealthFoodController#create", "HealthSavedMealController#create",
        "HealthMealPlanController#create", "HealthDiaryController#add", "HealthDiaryController#drink",
        // Audit rows read with JDBC into maps; no entity involved.
        "McpController#events",
        // OAuth protected-resource metadata and the client setup document are built as JSON maps.
        "McpMetadataController#resource", "McpController#setup");

    /**
     * Embeddables allowed in views and commands: value objects with no identity or lazy state. Location is part of
     * the work views and commands by design, and Nutrition of the food views. Any other @Embeddable must be mapped to a view first.
     */
    private static final Set<Class<?>> VALUE_EMBEDDABLES = Set.of(com.oriens.oriens_api.entity.embeddable.Location.class,
        com.oriens.oriens_api.health.domain.Nutrition.class);

    /** Bodies that are a plain list on purpose, each with what keeps it short. Anything else returns PageResponse. */
    private static final Map<String, String> UNPAGED = Map.ofEntries(
        Map.entry("FinancialEntryController#getRecurringEntries", "recurring entries the user registered by hand; one screen shows them all"),
        Map.entry("GoalController#orderMilestones", "milestones of one goal, returned in the order just saved"),
        Map.entry("HabitController#occurrences", "one row per habit and day, in a window of at most 31 days"),
        Map.entry("NotificationController#getLast5Notifications", "the query returns at most 5"),
        Map.entry("ProjectController#sidebar", "navigation needs every active project at once"),
        Map.entry("TagController#getAllTags", "categories feed selectors that need all of them"),
        Map.entry("TagController#getDefaultTags", "fixed set created with the account"),
        Map.entry("TagController#getCustomTags", "categories feed selectors that need all of them"),
        Map.entry("TaskLabelController#list", "labels feed selectors that need all of them"),
        Map.entry("WorkHomeController#links", "an account keeps at most 20 quick links"),
        Map.entry("WorkHomeController#recents", "the query returns at most 10"),
        Map.entry("EntertainmentCatalogController#discoverSources", "one entry per media type"),
        Map.entry("HealthMealPlanController#list", "an account keeps at most 20 plans; the editor shows them all"),
        Map.entry("HealthRoutineController#list", "an account keeps at most 20 routines; one screen shows them all"),
        Map.entry("HealthRoutineController#suggestions", "the three routines that come with the app"));

    @Test
    void controllersNeitherExposeNorReceiveEntitiesOrPages() throws Exception {
        assertThat(violations()).isEmpty();
    }

    /** Both ways: a new list without pagination fails, and so does an exemption that no route needs any more. */
    @Test
    void listsArePagedUnlessExempted() throws Exception {
        var lists = new TreeSet<String>();
        for (Method method : routes()) if (isList(ResolvableType.forMethodReturnType(method))) lists.add(name(method));
        assertThat(lists).isEqualTo(new TreeSet<>(UNPAGED.keySet()));
    }

    @Test
    void detectsListsInsideTheResponseWrapper() throws Exception {
        for (String sample : List.of("list", "wrapped", "array", "stream"))
            assertThat(isList(ResolvableType.forMethodReturnType(Lists.class.getDeclaredMethod(sample)))).as(sample).isTrue();
        for (String sample : List.of("paged", "view"))
            assertThat(isList(ResolvableType.forMethodReturnType(Lists.class.getDeclaredMethod(sample)))).as(sample).isFalse();
    }

    @SuppressWarnings("unused")
    private static class Lists {
        Set<String> list() { return null; }
        org.springframework.http.ResponseEntity<List<String>> wrapped() { return null; }
        String[] array() { return null; }
        Optional<java.util.stream.Stream<String>> stream() { return null; }
        org.springframework.http.ResponseEntity<com.oriens.oriens_api.entity.dto.PageResponse<String>> paged() { return null; }
        String view() { return null; }
    }

    @Test
    void detectsPagesEntitiesAndUntypedValuesAtAnyDepth() throws Exception {
        List<String> problems = new ArrayList<>();
        for (String sample : List.of("page", "nested", "untyped", "computed", "sealed", "embedded", "location"))
            walk(ResolvableType.forMethodReturnType(Samples.class.getDeclaredMethod(sample)), new HashSet<>(), problems);
        assertThat(problems.stream().distinct()).containsExactly("PageImpl", "Task", "untyped", "Project", "Objective", "UserPreferences");
    }

    @SuppressWarnings("unused")
    private static class Samples {
        record Holder(List<String> names, List<com.oriens.oriens_api.entity.Task> tasks) {}
        org.springframework.http.ResponseEntity<Map<String, List<org.springframework.data.domain.PageImpl<String>>>> page() { return null; }
        Optional<Holder> nested() { return null; }
        Map<String, Object> untyped() { return null; }
        Computed computed() { return null; }
        Choice sealed() { return null; }
        com.oriens.oriens_api.entity.embeddable.UserPreferences embedded() { return null; }
        com.oriens.oriens_api.entity.embeddable.Location location() { return null; }
    }

    sealed interface Choice permits Plain, WithObjective {}
    record Plain(String name) implements Choice {}
    record WithObjective(com.oriens.oriens_api.entity.Objective objective) implements Choice {}

    @SuppressWarnings("unused")
    static class Computed {
        public com.oriens.oriens_api.entity.Project getProject() { return null; }
    }

    /** The response body, out of ResponseEntity or Optional, is a collection, a stream or an array other than bytes. */
    private static boolean isList(ResolvableType type) {
        Class<?> raw = type.resolve(Object.class);
        if (HttpEntity.class.isAssignableFrom(raw) || raw == Optional.class) return isList(type.getGeneric(0));
        return Iterable.class.isAssignableFrom(raw) || java.util.stream.BaseStream.class.isAssignableFrom(raw)
            || raw.isArray() && raw != byte[].class;
    }

    private static String name(Method method) { return method.getDeclaringClass().getSimpleName() + "#" + method.getName(); }

    private static List<Method> routes() throws ClassNotFoundException {
        var scanner = new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        // Conditional controllers (MCP) are skipped unless their condition matches in the scanner's environment.
        scanner.setEnvironment(new org.springframework.mock.env.MockEnvironment().withProperty("oriens.mcp.enabled", "true"));
        List<Method> routes = new ArrayList<>();
        for (var candidate : scanner.findCandidateComponents(ROOT)) {
            Class<?> controller = ClassUtils.forName(candidate.getBeanClassName(), null);
            for (Method method : controller.getDeclaredMethods()) {
                if (AnnotatedElementUtils.hasAnnotation(method, RequestMapping.class)) routes.add(method);
            }
        }
        return routes;
    }

    private static List<String> violations() throws ClassNotFoundException {
        List<String> found = new ArrayList<>();
        for (Method method : routes()) {
            String name = name(method);
            inspect(ResolvableType.forMethodReturnType(method), name, name + " returns ", found);
            for (int i = 0; i < method.getParameterCount(); i++) {
                if (new MethodParameter(method, i).hasParameterAnnotation(RequestBody.class))
                    inspect(ResolvableType.forMethodParameter(method, i), name, name + " receives ", found);
            }
        }
        return found.stream().distinct().toList();
    }

    private static void inspect(ResolvableType type, String method, String prefix, List<String> found) {
        List<String> problems = new ArrayList<>();
        walk(type, new HashSet<>(), problems);
        for (String problem : problems) {
            if (problem.equals("untyped") && UNTYPED.contains(method)) continue;
            found.add(prefix + problem);
        }
    }

    private static void walk(ResolvableType type, Set<String> seen, List<String> problems) {
        Class<?> raw = type.resolve();
        if (raw == null || raw == Object.class) { problems.add("untyped"); return; }
        if (raw.isAnnotationPresent(Entity.class) || raw.isAnnotationPresent(MappedSuperclass.class)
            || (raw.isAnnotationPresent(Embeddable.class) && !VALUE_EMBEDDABLES.contains(raw))) { problems.add(raw.getSimpleName()); return; }
        if (Slice.class.isAssignableFrom(raw)) { problems.add(raw.getSimpleName()); return; }
        if (raw.isArray()) { walk(type.getComponentType(), seen, problems); return; }
        if (!seen.add(type.toString())) return;
        for (ResolvableType generic : type.getGenerics()) walk(generic, seen, problems);
        if (!raw.getName().startsWith(ROOT) || raw.isEnum()) return;
        // A sealed type serializes as one of its permitted subtypes.
        if (raw.isSealed()) for (Class<?> subtype : raw.getPermittedSubclasses()) walk(ResolvableType.forClass(subtype), seen, problems);
        for (Class<?> c = raw; c != null && c != Object.class; c = c.getSuperclass()) {
            for (var field : c.getDeclaredFields()) {
                if (!Modifier.isStatic(field.getModifiers())) walk(ResolvableType.forField(field, type), seen, problems);
            }
        }
        // Getters serialize too, including computed ones with no backing field.
        for (var property : BeanUtils.getPropertyDescriptors(raw)) {
            Method getter = property.getReadMethod();
            if (getter != null && getter.getDeclaringClass() != Object.class)
                walk(ResolvableType.forType(getter.getGenericReturnType(), type), seen, problems);
        }
    }
}
