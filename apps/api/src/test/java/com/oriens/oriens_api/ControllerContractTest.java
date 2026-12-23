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
 * justified below.
 *
 * <p>Limits: only methods declared on @RestController classes; only return values and @RequestBody (not
 * @ModelAttribute or @RequestPart); UNTYPED matches by method name, so an overload shares the exemption; a generic
 * permitted subtype of a sealed type is read without its type arguments (reported as untyped); interfaces and
 * abstract classes that are not sealed are checked only through their own getters.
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
        "EntertainmentQuoteController#create",
        // Audit rows read with JDBC into maps; no entity involved.
        "McpController#events",
        // OAuth protected-resource metadata and the client setup document are built as JSON maps.
        "McpController#resource", "McpController#setup",
        // Success is {"profileImageUrl"}; a storage failure answers a plain-text 500. Typing it would change that
        // error body, which waits for the Problem Details change (task #178, G2).
        "UserController#uploadProfileAvatar");

    /**
     * Embeddables allowed in views and commands: value objects with no identity or lazy state. Location is part of
     * the work views and commands by design. Any other @Embeddable must be mapped to a view first.
     */
    private static final Set<Class<?>> VALUE_EMBEDDABLES = Set.of(com.oriens.oriens_api.entity.embeddable.Location.class);

    @Test
    void controllersNeitherExposeNorReceiveEntitiesOrPages() throws Exception {
        assertThat(violations()).isEmpty();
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

    private static List<String> violations() throws ClassNotFoundException {
        var scanner = new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        // Conditional controllers (MCP) are skipped unless their condition matches in the scanner's environment.
        scanner.setEnvironment(new org.springframework.mock.env.MockEnvironment().withProperty("oriens.mcp.enabled", "true"));
        List<String> found = new ArrayList<>();
        for (var candidate : scanner.findCandidateComponents(ROOT)) {
            Class<?> controller = ClassUtils.forName(candidate.getBeanClassName(), null);
            for (Method method : controller.getDeclaredMethods()) {
                if (!AnnotatedElementUtils.hasAnnotation(method, RequestMapping.class)) continue;
                String name = controller.getSimpleName() + "#" + method.getName();
                inspect(ResolvableType.forMethodReturnType(method), name, name + " returns ", found);
                for (int i = 0; i < method.getParameterCount(); i++) {
                    if (new MethodParameter(method, i).hasParameterAnnotation(RequestBody.class))
                        inspect(ResolvableType.forMethodParameter(method, i), name, name + " receives ", found);
                }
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
