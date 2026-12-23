package com.oriens.oriens_api.entertainment.domain;

import java.util.List;

/** The works related to an item, in the order they are shown, and its trailers; both may be empty. */
public record RelatedContent(List<RelatedWork> works, List<Trailer> trailers) {
    public static final RelatedContent NONE = new RelatedContent(List.of(), List.of());

    public RelatedContent {
        works = List.copyOf(works);
        trailers = List.copyOf(trailers);
    }
}
