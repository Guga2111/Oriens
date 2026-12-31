package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import org.springframework.data.domain.PageRequest;

/** The page of a Health list, within the limits of all of them. */
final class HealthPages {
    private static final int MAX = 100;

    private HealthPages() {}

    static PageRequest request(int page, int size) {
        if (page < 0 || size < 1 || size > MAX || (long) page * size > Integer.MAX_VALUE)
            throw new WorkDomainException("INVALID_REQUEST", "page", "Paginação inválida (size: 1–" + MAX + ").");
        return PageRequest.of(page, size);
    }
}
