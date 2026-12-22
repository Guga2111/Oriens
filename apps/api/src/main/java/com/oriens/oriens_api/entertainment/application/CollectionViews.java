package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.CollectionItemRepository.Cover;
import com.oriens.oriens_api.entertainment.application.CollectionItemRepository.Tally;
import com.oriens.oriens_api.entertainment.domain.MediaCollection;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static java.util.stream.Collectors.groupingBy;

/** Batch projection of collections: the counts, types and covers of a whole page in two queries. */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class CollectionViews {
    static final int MOSAIC = 4;
    private static final Sort OLDEST_FIRST = Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id"));

    private final CollectionRepository collections;
    private final CollectionItemRepository items;
    private final LibraryViews library;

    public PageResponse<CollectionView> page(Long owner, int page, int size) {
        PageRequest request = LibraryViews.pageRequest(page, size).withSort(OLDEST_FIRST);
        Page<MediaCollection> found = collections.findByUserId(owner, request);
        return PageResponse.of(views(owner, found.getContent()), request, found.getTotalElements());
    }

    public CollectionView.Detail detail(Long owner, Long collectionId) {
        MediaCollection collection = collections.findByIdAndUserId(collectionId, owner).orElseThrow(CollectionViews::missing);
        return detail(owner, collection);
    }

    CollectionView.Detail detail(Long owner, MediaCollection collection) {
        return new CollectionView.Detail(view(owner, collection),
            library.views(owner, items.entriesOf(collection.getId(), owner)));
    }

    CollectionView view(Long owner, MediaCollection collection) {
        return views(owner, List.of(collection)).getFirst();
    }

    List<CollectionView> views(Long owner, List<MediaCollection> source) {
        if (source.isEmpty()) return List.of();
        List<Long> ids = source.stream().map(MediaCollection::getId).toList();
        Map<Long, List<Tally>> tallies = items.tallies(owner, ids).stream().collect(groupingBy(Tally::collectionId));
        Map<Long, List<Cover>> covers = items.covers(owner, ids, MOSAIC).stream().collect(groupingBy(Cover::collectionId));
        return source.stream().map(c -> of(c, tallies.getOrDefault(c.getId(), List.of()), covers.getOrDefault(c.getId(), List.of())))
            .toList();
    }

    private static CollectionView of(MediaCollection c, List<Tally> tallies, List<Cover> covers) {
        int count = (int) tallies.stream().mapToLong(Tally::items).sum();
        // The types in the order they first show up in the manual order, as the card reads them.
        List<MediaType> types = tallies.stream().sorted(Comparator.comparingInt(Tally::firstPosition)).map(Tally::type).toList();
        List<LibraryEntryView.Item> mosaic = covers.stream().sorted(Comparator.comparingInt(Cover::position))
            .map(cover -> LibraryViews.summary(cover.item())).toList();
        return new CollectionView(c.getId(), c.getVersion(), c.getName(), c.getDescription(), count, types, mosaic,
            c.getCreatedAt(), c.getUpdatedAt());
    }

    static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Coleção não encontrada.");
    }
}
