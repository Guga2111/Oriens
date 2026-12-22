package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.application.LibraryPick;
import com.oriens.oriens_api.entertainment.application.LibraryPickView;
import com.oriens.oriens_api.entertainment.application.PickFilter;
import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.security.WorkOwner;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

/**
 * Escolher o que consumir over the signed-in account's library only. Repeat {@code type}, {@code status}, {@code genre},
 * {@code platform} and {@code exclude} to send several; {@code maxMinutes} turns the duration filter on, and
 * {@code collection} keeps the entries of one of the account's collections (another account's is 404).
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment/pick")
public class EntertainmentPickController {
    private final LibraryPick pick;
    private final WorkOwner owner;

    /** How many entries the filters leave, with the count each chip option would leave. */
    @GetMapping("/pool")
    public LibraryPickView.Pool pool(Authentication auth,
                                     @RequestParam(required = false) List<MediaType> type,
                                     @RequestParam(required = false) List<ConsumptionStatus> status,
                                     @RequestParam(required = false) List<String> genre,
                                     @RequestParam(required = false) Integer maxMinutes,
                                     @RequestParam(required = false) BigDecimal minRating,
                                     @RequestParam(required = false) Integer yearFrom,
                                     @RequestParam(required = false) Integer yearTo,
                                     @RequestParam(required = false) List<String> platform,
                                     @RequestParam(required = false) Long collection) {
        return pick.pool(owner.id(auth), new PickFilter(type, status, genre, maxMinutes, minRating, yearFrom, yearTo, platform, collection));
    }

    /** One entry drawn uniformly among the eligible ones, avoiding the entries in {@code exclude} (up to 20). */
    @GetMapping
    public LibraryPickView.Pick pick(Authentication auth,
                                     @RequestParam(required = false) List<MediaType> type,
                                     @RequestParam(required = false) List<ConsumptionStatus> status,
                                     @RequestParam(required = false) List<String> genre,
                                     @RequestParam(required = false) Integer maxMinutes,
                                     @RequestParam(required = false) BigDecimal minRating,
                                     @RequestParam(required = false) Integer yearFrom,
                                     @RequestParam(required = false) Integer yearTo,
                                     @RequestParam(required = false) List<String> platform,
                                     @RequestParam(required = false) Long collection,
                                     @RequestParam(required = false) List<Long> exclude) {
        return pick.pick(owner.id(auth), new PickFilter(type, status, genre, maxMinutes, minRating, yearFrom, yearTo, platform, collection), exclude);
    }
}
