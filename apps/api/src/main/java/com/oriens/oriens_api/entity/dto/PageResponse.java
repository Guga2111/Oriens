package com.oriens.oriens_api.entity.dto;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import java.util.List;

/**
 * Paginated response body. Spring's {@link Page} has no stable JSON contract, so controllers return this
 * record instead; its fields reproduce the JSON the client already reads. Only paged requests are accepted:
 * Page wrote an unpaged request as the string "INSTANCE", which this shape cannot express.
 */
public record PageResponse<T>(List<T> content, PageableView pageable, boolean last, int totalPages, long totalElements,
                              int size, int number, boolean first, SortView sort, int numberOfElements, boolean empty) {

    public record PageableView(int pageNumber, int pageSize, SortView sort, long offset, boolean unpaged, boolean paged) {}

    public record SortView(boolean empty, boolean sorted, boolean unsorted) {
        static SortView of(Sort sort) { return new SortView(sort.isEmpty(), sort.isSorted(), sort.isUnsorted()); }
    }

    public static <T> PageResponse<T> of(List<T> content, Pageable pageable, long totalElements) {
        return of(new PageImpl<>(content, pageable, totalElements));
    }

    public static <T> PageResponse<T> of(Page<T> page) {
        Pageable pageable = page.getPageable();
        if (pageable.isUnpaged()) throw new IllegalArgumentException("PageResponse needs a paged request");
        var request = new PageableView(pageable.getPageNumber(), pageable.getPageSize(), SortView.of(pageable.getSort()),
            pageable.getOffset(), false, true);
        return new PageResponse<>(page.getContent(), request, page.isLast(), page.getTotalPages(), page.getTotalElements(),
            page.getSize(), page.getNumber(), page.isFirst(), SortView.of(page.getSort()), page.getNumberOfElements(), page.isEmpty());
    }
}
