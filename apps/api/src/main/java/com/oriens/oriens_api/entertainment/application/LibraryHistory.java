package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionRecord;
import com.oriens.oriens_api.entertainment.domain.MediaItem;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Histórico: the owner's records joined to their cycle, entry and item in one query per page, newest first. Every
 * join repeats the owner, so a record of another account never shows up. Values travel only as parameters.
 */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LibraryHistory {
    private static final String FROM = """
         from ConsumptionRecord r join ConsumptionCycle c on c.id = r.cycleId and c.userId = r.userId
         join LibraryEntry e on e.id = c.entryId and e.userId = r.userId join MediaItem m on m.id = e.mediaItemId
        """;
    private static final String ROW = "select new com.oriens.oriens_api.entertainment.application.LibraryHistory$Row(e.id, c.id, c.number, c.version, m, r)";

    private final EntityManager em;

    record Row(Long entryId, Long cycleId, int cycleNumber, long cycleVersion, MediaItem item, ConsumptionRecord record) {
        HistoryRecordView view() {
            return new HistoryRecordView(entryId, LibraryViews.summary(item), cycleId, cycleNumber, cycleVersion,
                LibraryEntryView.Event.of(record));
        }
    }

    public PageResponse<HistoryRecordView> page(Long owner, HistoryFilter filter, int page, int size) {
        PageRequest request = LibraryViews.pageRequest(page, size);
        Map<String, Object> params = new LinkedHashMap<>();
        String where = where(owner, filter, params);
        TypedQuery<Row> rows = em.createQuery(ROW + FROM + where + " order by r.occurredOn desc, r.createdAt desc, r.id desc", Row.class)
            .setFirstResult((int) request.getOffset()).setMaxResults(request.getPageSize());
        TypedQuery<Long> count = em.createQuery("select count(r)" + FROM + where, Long.class);
        params.forEach((name, value) -> { rows.setParameter(name, value); count.setParameter(name, value); });
        return PageResponse.of(rows.getResultList().stream().map(Row::view).toList(), request, count.getSingleResult());
    }

    /** One of the owner's records as the Histórico shows it; 404 for a record of another account. */
    public HistoryRecordView record(Long owner, Long recordId) {
        return em.createQuery(ROW + FROM + " where r.userId = :owner and r.id = :id", Row.class)
            .setParameter("owner", owner).setParameter("id", recordId)
            .getResultStream().findFirst().map(Row::view).orElseThrow(LibraryHistory::missing);
    }

    private static String where(Long owner, HistoryFilter f, Map<String, Object> params) {
        StringBuilder where = new StringBuilder(" where r.userId = :owner");
        params.put("owner", owner);
        if (f.from() != null) { where.append(" and r.occurredOn >= :from"); params.put("from", f.from()); }
        if (f.to() != null) { where.append(" and r.occurredOn <= :to"); params.put("to", f.to()); }
        if (!f.types().isEmpty()) { where.append(" and m.type in :types"); params.put("types", f.types()); }
        if (f.query() != null) {
            where.append(" and (lower(m.title) like :query escape '\\' or lower(coalesce(m.originalTitle, '')) like :query escape '\\')");
            params.put("query", "%" + LibraryEntrySearch.escapeLike(f.query().toLowerCase(Locale.ROOT)) + "%");
        }
        return where.toString();
    }

    static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Registro não encontrado.");
    }
}
