package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.ExerciseRef;
import com.oriens.oriens_api.health.domain.ExerciseSearchText;
import com.oriens.oriens_api.health.domain.ExerciseSource;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Finds the exercises of the library in Postgres: the shared catalogue and the owner's own, never another account's.
 * Values travel only as parameters.
 */
@Component
@RequiredArgsConstructor
class ExerciseSearch {
    private static final String FROM = """
         from (
            select 'CATALOG' as source, id, search_text, primary_muscle, secondary_muscles, equipment from health_exercise_catalog
            union all
            select 'CUSTOM', id, search_text, primary_muscle, secondary_muscles, equipment from health_custom_exercise
            where user_id = :owner and deleted_at is null
         ) e where true
        """;
    private static final String FOCUS = "e.primary_muscle = :muscle";
    private static final String SUPPORT = "e.secondary_muscles @> to_jsonb(cast(:muscle as text))";

    private final EntityManager em;

    /** With a muscle, the exercises that focus on it come first. Then by name. */
    Page<ExerciseRef> page(Long owner, ExerciseFilter filter, Pageable page) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("owner", owner);
        String where = where(filter, params);
        String focusFirst = filter.muscle() == null ? "" : "case when " + FOCUS + " then 0 else 1 end, ";
        Query rows = em.createNativeQuery("select e.source as source, e.id as id" + FROM + where
            + " order by " + focusFirst + "e.search_text collate \"C\", e.source, e.id", Tuple.class);
        Query count = em.createNativeQuery("select count(*)" + FROM + where, Long.class);
        params.forEach((name, value) -> { rows.setParameter(name, value); count.setParameter(name, value); });
        @SuppressWarnings("unchecked")
        List<Tuple> found = rows.setFirstResult((int) page.getOffset()).setMaxResults(page.getPageSize()).getResultList();
        return new PageImpl<>(found.stream().map(row -> ExerciseRef.of(ExerciseSource.valueOf(row.get("source", String.class)),
            row.get("id", Number.class).longValue())).toList(), page, (Long) count.getSingleResult());
    }

    private static String where(ExerciseFilter filter, Map<String, Object> params) {
        StringBuilder where = new StringBuilder();
        if (filter.muscle() != null) {
            params.put("muscle", filter.muscle().name());
            where.append(" and ").append(switch (filter.role()) {
                case PRIMARY -> FOCUS;
                case SECONDARY -> SUPPORT;
                case null -> "(" + FOCUS + " or " + SUPPORT + ")";
            });
        }
        if (filter.equipment() != null) {
            params.put("equipment", filter.equipment().name());
            where.append(" and e.equipment = :equipment");
        }
        List<String> terms = ExerciseSearchText.terms(filter.query());
        for (int i = 0; i < terms.size(); i++) {
            params.put("term" + i, "%" + escapeLike(terms.get(i)) + "%");
            where.append(" and e.search_text like :term").append(i).append(" escape '\\'");
        }
        return where.toString();
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
