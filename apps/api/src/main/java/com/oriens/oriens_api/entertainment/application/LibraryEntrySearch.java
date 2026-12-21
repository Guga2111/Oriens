package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entertainment.domain.LibraryEntry;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Minha lista in Postgres: the owner's entries joined to their item, latest cycle and latest rated cycle (the card's
 * rating, so filtering and ordering by rating read what the card shows), filtered and ordered by fixed
 * fragments. Pinned entries always lead, most recently pinned first. Values travel only as parameters.
 */
@Component
@RequiredArgsConstructor
class LibraryEntrySearch {
    private static final String FROM = """
         from LibraryEntry e join MediaItem m on m.id = e.mediaItemId
         left join ConsumptionCycle c on c.entryId = e.id and c.userId = e.userId
           and c.number = (select max(o.number) from ConsumptionCycle o where o.entryId = e.id)
         left join ConsumptionCycle rc on rc.entryId = e.id and rc.userId = e.userId
           and rc.number = (select max(o.number) from ConsumptionCycle o where o.entryId = e.id and o.rating is not null)
        """;

    private final EntityManager em;

    Page<LibraryEntry> page(Long owner, LibraryFilter filter, Pageable page) {
        Map<String, Object> params = new LinkedHashMap<>();
        String where = where(owner, filter, params);
        TypedQuery<LibraryEntry> rows = em.createQuery("select e" + FROM + where + order(filter), LibraryEntry.class)
            .setFirstResult((int) page.getOffset()).setMaxResults(page.getPageSize());
        TypedQuery<Long> count = em.createQuery("select count(e)" + FROM + where, Long.class);
        params.forEach((name, value) -> { rows.setParameter(name, value); count.setParameter(name, value); });
        return new PageImpl<>(rows.getResultList(), page, count.getSingleResult());
    }

    private static String where(Long owner, LibraryFilter f, Map<String, Object> params) {
        StringBuilder where = new StringBuilder(" where e.userId = :owner");
        params.put("owner", owner);
        if (!f.types().isEmpty()) { where.append(" and m.type in :types"); params.put("types", f.types()); }
        if (!f.statuses().isEmpty()) { where.append(" and e.status in :statuses"); params.put("statuses", f.statuses()); }
        if (f.favorite()) where.append(" and e.favorite = true");
        if (f.pinned()) where.append(" and e.pinnedAt is not null");
        if (f.ratingMin() != null) { where.append(" and rc.rating >= :ratingMin"); params.put("ratingMin", f.ratingMin()); }
        if (f.ratingMax() != null) { where.append(" and rc.rating <= :ratingMax"); params.put("ratingMax", f.ratingMax()); }
        if (f.startedFrom() != null) { where.append(" and c.startedOn >= :startedFrom"); params.put("startedFrom", f.startedFrom()); }
        if (f.startedTo() != null) { where.append(" and c.startedOn <= :startedTo"); params.put("startedTo", f.startedTo()); }
        if (f.finishedFrom() != null) { where.append(" and c.finishedOn >= :finishedFrom"); params.put("finishedFrom", f.finishedFrom()); }
        if (f.finishedTo() != null) { where.append(" and c.finishedOn <= :finishedTo"); params.put("finishedTo", f.finishedTo()); }
        if (f.activeSince() != null) {
            where.append(" and e.lastActivityAt >= :activeSince");
            params.put("activeSince", f.activeSince().atStartOfDay(ProductClockConfiguration.ZONE).toInstant());
        }
        if (f.collectionId() != null) {
            where.append(" and exists (select 1 from CollectionItem i where i.collectionId = :collection and i.userId = e.userId and i.entryId = e.id)");
            params.put("collection", f.collectionId());
        }
        if (f.query() != null) {
            where.append(" and (lower(m.title) like :query escape '\\' or lower(coalesce(m.originalTitle, '')) like :query escape '\\')");
            params.put("query", "%" + escapeLike(f.query().toLowerCase(Locale.ROOT)) + "%");
        }
        return where.toString();
    }

    private static String order(LibraryFilter f) {
        String direction = f.direction() == Sort.Direction.ASC ? "asc" : "desc";
        String byType = f.sort() == LibrarySort.PROGRESS ? "m.type, " : "";
        return " order by case when e.pinnedAt is null then 1 else 0 end, e.pinnedAt desc, " + byType
            + f.sort().expression + " " + direction + " nulls last, e.id desc";
    }

    static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
