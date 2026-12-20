package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.exception.WorkDomainException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/**
 * Writes of the personal library. Every write that touches records locks the entry and then its cycle
 * (order user → entry → cycle; creations with Idempotency-Key already hold the user row) and recalculates the
 * cycle's progress from its records in the same transaction.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class LibraryTracking {
    static final int NOTES_MAX = 10_000;
    static final int PLATFORM_MAX = 100;
    static final int PAGES_MAX = 100_000;

    private final LibraryEntryRepository entries;
    private final ConsumptionCycleRepository cycles;
    private final ConsumptionRecordRepository records;
    private final MediaItemRepository items;
    private final LibraryViews views;
    private final EntityManager em;
    private final Clock clock;

    /** A write that created a record: the entry after it and the record id (the Idempotency-Key resource). */
    public record Logged(LibraryEntryView entry, Long recordId) {}

    /** The locked entry, its item and its latest cycle (absent until the first progress or state change). */
    private static final class Tracked {
        final LibraryEntry entry;
        final MediaItem item;
        ConsumptionCycle cycle;

        Tracked(LibraryEntry entry, MediaItem item, ConsumptionCycle cycle) {
            this.entry = entry;
            this.item = item;
            this.cycle = cycle;
        }
    }

    public LibraryEntryView add(Long owner, Long mediaItemId) {
        if (!items.existsById(mediaItemId)) throw new WorkDomainException("NOT_FOUND", "mediaItemId", "Item do catálogo não encontrado.");
        if (entries.existsByUserIdAndMediaItemId(owner, mediaItemId))
            throw new WorkDomainException("ALREADY_IN_LIBRARY", "mediaItemId", "Este item já está na sua biblioteca.");
        LibraryEntry entry = entries.saveAndFlush(new LibraryEntry(owner, mediaItemId, clock.instant()));
        return views.view(owner, entry);
    }

    public boolean entryExists(Long owner, Long entryId) {
        return entries.existsByIdAndUserId(entryId, owner);
    }

    public boolean recordExists(Long owner, Long recordId) {
        return records.existsByIdAndUserId(recordId, owner);
    }

    /** Favorite, pin and state. A state other than PLANNED on an entry without a cycle starts cycle 1 today. */
    public LibraryEntryView patchEntry(Long owner, Long entryId, long expectedVersion, PatchLibraryEntry command) {
        if (command == null) throw invalid(null, "Informe os campos a atualizar.");
        Tracked t = open(owner, entryId);
        checkVersion(t.entry.getVersion(), expectedVersion);
        Instant now = clock.instant();
        if (command.has("favorite")) t.entry.setFavorite(required(command.getFavorite(), "favorite"));
        if (command.has("pinned")) t.entry.pin(required(command.getPinned(), "pinned"), now);
        if (command.has("completionType") && !command.has("status"))
            throw invalid("completionType", "Informe o tipo de conclusão junto com o estado.");
        if (command.has("status")) {
            ConsumptionStatus to = required(command.getStatus(), "status");
            CompletionType completion = completion(t.item, to, command.getCompletionType());
            LocalDate today = today();
            if (t.cycle != null || to != ConsumptionStatus.PLANNED) {
                if (t.cycle == null) t.cycle = startCycle(t, today, now);
                move(t, to, completion, today, now);
            }
        }
        return saved(owner, t);
    }

    /**
     * Reassistir, Rejogar or Reler: opens cycle N+1 from zero (no episodes, sessions or pages) once the latest cycle is
     * completed or dropped, and the entry follows it. The entry lock and its version make a repeated call answer 409
     * instead of opening a second cycle. A book keeps the edition's page count of the previous cycle.
     */
    public LibraryEntryView startCycle(Long owner, Long entryId, long expectedVersion) {
        Tracked t = open(owner, entryId);
        checkVersion(t.entry.getVersion(), expectedVersion);
        if (t.cycle == null)
            throw rule("CYCLE_NOT_STARTED", null, "O primeiro ciclo começa no primeiro registro de progresso.");
        if (!t.cycle.getStatus().ended())
            throw rule("CYCLE_IN_PROGRESS", null, "Conclua ou abandone o ciclo atual antes de abrir outro.");
        LocalDate today = today();
        Instant now = clock.instant();
        t.cycle = startCycle(t, today, now);
        move(t, ConsumptionStatus.IN_PROGRESS, null, today, now);
        return saved(owner, t);
    }

    /**
     * Discards the latest cycle opened by Reassistir, with its records, and the entry goes back to the previous cycle
     * as it was. Cycle 1 is never discarded here: removing the entry is the way to start over.
     */
    public LibraryEntryView discardCycle(Long owner, Long entryId, Long cycleId, long expectedVersion) {
        Tracked t = open(owner, entryId);
        if (t.cycle == null || !t.cycle.getId().equals(cycleId)) {
            cycles.lockOwned(cycleId, entryId, owner).orElseThrow(LibraryViews::missing);
            checkVersion(t.entry.getVersion(), expectedVersion);
            throw rule("CYCLE_NOT_LATEST", null, "Só o ciclo mais recente pode ser descartado.");
        }
        checkVersion(t.entry.getVersion(), expectedVersion);
        if (t.cycle.getNumber() == 1)
            throw rule("CYCLE_NOT_DISCARDABLE", null, "O 1º ciclo não pode ser descartado.");
        cycles.delete(t.cycle);
        em.flush();
        t.cycle = cycles.lockLatest(owner, entryId).orElseThrow(LibraryViews::missing);
        em.lock(t.entry, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        t.entry.follow(t.cycle.getStatus(), clock.instant());
        return saved(owner, t);
    }

    public void deleteEntry(Long owner, Long entryId, long expectedVersion) {
        LibraryEntry entry = entries.lockOwned(entryId, owner).orElseThrow(LibraryViews::missing);
        checkVersion(entry.getVersion(), expectedVersion);
        entries.delete(entry);
        entries.flush();
    }

    /** Rating, notes, dates, edition pages, platform and completion type of one cycle of the entry. */
    public LibraryEntryView patchCycle(Long owner, Long entryId, Long cycleId, long expectedVersion, PatchConsumptionCycle command) {
        if (command == null) throw invalid(null, "Informe os campos a atualizar.");
        LibraryEntry entry = entries.lockOwned(entryId, owner).orElseThrow(LibraryViews::missing);
        ConsumptionCycle cycle = cycles.lockOwned(cycleId, entryId, owner).orElseThrow(LibraryViews::missing);
        checkVersion(cycle.getVersion(), expectedVersion);
        MediaItem item = item(entry);
        LocalDate today = today();
        Instant now = clock.instant();
        if (command.has("rating")) rate(cycle, command.getRating(), today, now);
        if (command.has("notes")) cycle.setNotes(text(command.getNotes(), NOTES_MAX, "notes"));
        if (command.has("platform")) cycle.setPlatform(text(command.getPlatform(), PLATFORM_MAX, "platform"));
        editDates(cycle, command, today);
        if (command.has("totalPages")) {
            requireType(item, MediaType.BOOK, "totalPages");
            cycle.setTotalPages(totalPages(cycle, command.getTotalPages()));
        }
        if (command.has("completionType")) {
            if (cycle.getStatus() != ConsumptionStatus.COMPLETED)
                throw rule("CYCLE_NOT_FINISHED", "completionType", "Só um jogo zerado tem tipo de conclusão.");
            cycle.setCompletionType(completion(item, ConsumptionStatus.COMPLETED, command.getCompletionType()));
        }
        return saved(owner, new Tracked(entry, item, cycle));
    }

    /** A changed rating leaves a RATING record; clearing it records a null rating. */
    private void rate(ConsumptionCycle cycle, Integer rating, LocalDate today, Instant now) {
        if (rating != null && (rating < 1 || rating > 10)) throw invalid("rating", "A nota vai de 1 a 10.");
        if (Objects.equals(rating, cycle.getRating())) return;
        cycle.setRating(rating);
        records.save(ConsumptionRecord.rating(cycle, rating, today, now));
    }

    private static void editDates(ConsumptionCycle cycle, PatchConsumptionCycle command, LocalDate today) {
        if (command.has("startedOn")) cycle.setStartedOn(notFuture(command.getStartedOn(), today, "startedOn"));
        if (command.has("finishedOn")) {
            if (command.getFinishedOn() != null && !cycle.getStatus().ended())
                throw rule("CYCLE_NOT_FINISHED", "finishedOn", "Só um ciclo concluído ou abandonado tem data de conclusão.");
            cycle.setFinishedOn(notFuture(command.getFinishedOn(), today, "finishedOn"));
        }
        if (cycle.getStartedOn() != null && cycle.getFinishedOn() != null && cycle.getFinishedOn().isBefore(cycle.getStartedOn()))
            throw rule("INVALID_PERIOD", "finishedOn", "A conclusão não pode ser antes do início.");
    }

    /** The edition's page count, never below the page already reached. */
    private static Integer totalPages(ConsumptionCycle cycle, Integer pages) {
        if (pages != null && (pages < 1 || pages > PAGES_MAX)) throw invalid("totalPages", "Informe de 1 a " + PAGES_MAX + " páginas.");
        if (pages != null && pages < cycle.getCurrentPage())
            throw rule("PAGE_OUT_OF_RANGE", "totalPages", "O total não pode ser menor que a página atual (" + cycle.getCurrentPage() + ").");
        return pages;
    }

    /** Marks the exact episodes sent; already marked ones are kept as they are, so repeating the call is harmless. */
    public LibraryEntryView markEpisodes(Long owner, Long entryId, Collection<EpisodeRef> requested, LocalDate watchedOn) {
        Tracked t = open(owner, entryId);
        requireEpisodic(t.item);
        LocalDate today = today();
        LocalDate on = date(watchedOn, today, "watchedOn");
        EpisodeSchedule schedule = EpisodeSchedule.of(t.item, today);
        SortedSet<EpisodeRef> episodes = new TreeSet<>(requested);
        for (EpisodeRef e : episodes)
            if (!schedule.released(e))
                throw rule("EPISODE_NOT_RELEASED", "episodes", "O episódio T" + e.season() + "E" + e.episode() + " ainda não foi lançado.");
        Instant now = clock.instant();
        ConsumptionCycle cycle = progressCycle(t, on, now);
        Set<EpisodeRef> seen = new HashSet<>();
        records.episodes(owner, List.of(cycle.getId())).forEach(w -> seen.add(new EpisodeRef(w.season(), w.episode())));
        for (EpisodeRef e : episodes)
            if (!seen.contains(e)) records.save(ConsumptionRecord.episode(cycle, e, on, now));
        recalculate(t, on, now, true);
        return saved(owner, t);
    }

    public LibraryEntryView unmarkEpisode(Long owner, Long entryId, EpisodeRef episode) {
        Tracked t = open(owner, entryId);
        requireEpisodic(t.item);
        if (t.cycle != null) {
            records.findByCycleIdAndUserIdAndTypeAndSeasonAndEpisode(t.cycle.getId(), owner, RecordType.EPISODE,
                episode.season(), episode.episode()).ifPresent(records::delete);
            recalculate(t, today(), clock.instant(), false);
        }
        return saved(owner, t);
    }

    public Logged addGameSession(Long owner, Long entryId, int minutes, String platform, LocalDate playedOn) {
        Tracked t = open(owner, entryId);
        requireType(t.item, MediaType.GAME, "minutes");
        LocalDate on = date(playedOn, today(), "playedOn");
        Instant now = clock.instant();
        ConsumptionCycle cycle = progressCycle(t, on, now);
        ConsumptionRecord session = records.save(ConsumptionRecord.gameSession(cycle, minutes, text(platform, PLATFORM_MAX, "platform"), on, now));
        recalculate(t, on, now, false);
        return new Logged(saved(owner, t), session.getId());
    }

    public Logged addReadingSession(Long owner, Long entryId, int startPage, int endPage, LocalDate readOn) {
        if (endPage <= startPage) throw invalid("endPage", "A página final precisa ser maior que a inicial.");
        Tracked t = open(owner, entryId);
        requireType(t.item, MediaType.BOOK, "endPage");
        LocalDate on = date(readOn, today(), "readOn");
        Integer total = t.cycle == null ? t.item.getPageCount() : t.cycle.getTotalPages();
        if (total != null && endPage > total)
            throw rule("PAGE_OUT_OF_RANGE", "endPage", "A página final passa do total do livro (" + total + ").");
        Instant now = clock.instant();
        ConsumptionCycle cycle = progressCycle(t, on, now);
        ConsumptionRecord session = records.save(ConsumptionRecord.readingSession(cycle, startPage, endPage, on, now));
        recalculate(t, on, now, true);
        return new Logged(saved(owner, t), session.getId());
    }

    /** Marks the movie as watched; one watch per cycle, so repeating the call is harmless. */
    public LibraryEntryView watch(Long owner, Long entryId, LocalDate watchedOn) {
        Tracked t = open(owner, entryId);
        requireType(t.item, MediaType.MOVIE, "watchedOn");
        LocalDate on = date(watchedOn, today(), "watchedOn");
        Instant now = clock.instant();
        ConsumptionCycle cycle = progressCycle(t, on, now);
        if (!cycle.isWatched()) records.save(ConsumptionRecord.watch(cycle, on, now));
        recalculate(t, on, now, true);
        return saved(owner, t);
    }

    /** Removes a progress record (a correction) and recalculates; the state is kept, and can be changed by hand. */
    public LibraryEntryView deleteRecord(Long owner, Long entryId, Long recordId) {
        Tracked t = open(owner, entryId);
        ConsumptionRecord record = records.findOwned(recordId, entryId, owner).orElseThrow(() ->
            new WorkDomainException("NOT_FOUND", null, "Registro não encontrado."));
        if (!record.getType().progress())
            throw rule("RECORD_NOT_REMOVABLE", null, "Registros de estado e de nota não podem ser removidos.");
        records.delete(record);
        if (t.cycle != null && t.cycle.getId().equals(record.getCycleId())) recalculate(t, today(), clock.instant(), false);
        return saved(owner, t);
    }

    /**
     * Histórico: moves a progress record to another day. The cycle starts no later than its earliest record, and the
     * Resumo reads the new day. {@code expectedVersion} is the version of the record's cycle.
     */
    public void redateRecord(Long owner, Long recordId, long expectedVersion, LocalDate on) {
        Correction c = correct(owner, recordId, expectedVersion);
        LocalDate day = notFuture(required(on, "occurredOn"), today(), "occurredOn");
        c.record.redate(day);
        ConsumptionCycle cycle = c.tracked.cycle;
        if (cycle.getStartedOn() == null || day.isBefore(cycle.getStartedOn())) cycle.setStartedOn(day);
        recalculate(c.tracked, today(), clock.instant(), false);
        em.flush();
    }

    /**
     * Histórico: removes a progress record of any cycle and recalculates that cycle; the state is kept, and can be
     * changed by hand. {@code expectedVersion} is the version of the record's cycle.
     */
    public void removeRecord(Long owner, Long recordId, long expectedVersion) {
        Correction c = correct(owner, recordId, expectedVersion);
        records.delete(c.record);
        recalculate(c.tracked, today(), clock.instant(), false);
        em.flush();
    }

    private record Correction(Tracked tracked, ConsumptionRecord record) {}

    /**
     * Locks the record's entry and then its cycle (the usual order), checks the cycle version and bumps it, so a
     * second correction made from a stale Histórico answers 409 even when the progress did not move.
     */
    private Correction correct(Long owner, Long recordId, long expectedVersion) {
        ConsumptionRecordRepository.Location at = records.locate(recordId, owner).orElseThrow(LibraryHistory::missing);
        LibraryEntry entry = entries.lockOwned(at.entryId(), owner).orElseThrow(LibraryHistory::missing);
        ConsumptionCycle cycle = cycles.lockOwned(at.cycleId(), at.entryId(), owner).orElseThrow(LibraryHistory::missing);
        checkVersion(cycle.getVersion(), expectedVersion);
        ConsumptionRecord record = records.findOwned(recordId, at.entryId(), owner).orElseThrow(LibraryHistory::missing);
        if (!record.getType().progress())
            throw rule("RECORD_NOT_EDITABLE", null, "Registros de estado e de nota não podem ser corrigidos.");
        em.lock(cycle, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        return new Correction(new Tracked(entry, item(entry), cycle), record);
    }

    private Tracked open(Long owner, Long entryId) {
        LibraryEntry entry = entries.lockOwned(entryId, owner).orElseThrow(LibraryViews::missing);
        return new Tracked(entry, item(entry), cycles.lockLatest(owner, entryId).orElse(null));
    }

    private MediaItem item(LibraryEntry entry) {
        return items.findById(entry.getMediaItemId()).orElseThrow(LibraryViews::missing);
    }

    /** The cycle a progress record goes to: cycle 1 is born on the first one, and a progress record resumes the cycle. */
    private ConsumptionCycle progressCycle(Tracked t, LocalDate on, Instant now) {
        if (t.cycle == null) t.cycle = startCycle(t, on, now);
        if (t.cycle.getStartedOn() == null || on.isBefore(t.cycle.getStartedOn())) t.cycle.setStartedOn(on);
        if (t.cycle.getStatus() == ConsumptionStatus.PLANNED || t.cycle.getStatus() == ConsumptionStatus.DROPPED)
            move(t, ConsumptionStatus.IN_PROGRESS, null, on, now);
        return t.cycle;
    }

    /** The next cycle of the entry: cycle 1 takes the book's page count, a later one the previous cycle's edition. */
    private ConsumptionCycle startCycle(Tracked t, LocalDate on, Instant now) {
        ConsumptionCycle previous = t.cycle;
        Integer pages = t.item.getType() != MediaType.BOOK ? null
            : previous == null ? t.item.getPageCount() : previous.getTotalPages();
        int number = previous == null ? 1 : previous.getNumber() + 1;
        return cycles.saveAndFlush(new ConsumptionCycle(t.entry, number, on, pages, now));
    }

    /** Changes the cycle state, leaves a STATUS record and moves the entry along. */
    private void move(Tracked t, ConsumptionStatus to, CompletionType completion, LocalDate on, Instant now) {
        ConsumptionCycle cycle = t.cycle;
        if (cycle.getStatus() == to && Objects.equals(cycle.getCompletionType(), completion)) return;
        if (cycle.getStatus() != to) records.save(ConsumptionRecord.status(cycle, cycle.getStatus(), to, on, now));
        cycle.moveTo(to, completion, on);
        if (to == ConsumptionStatus.IN_PROGRESS && cycle.getStartedOn() == null) cycle.setStartedOn(on);
        t.entry.follow(to, now);
    }

    /**
     * Recomputes the cycle's progress from its records. With {@code mayComplete}, the last episode of a finished work,
     * the last page of the book or a watched movie completes the cycle; games only complete by hand.
     */
    private void recalculate(Tracked t, LocalDate on, Instant now, boolean mayComplete) {
        em.flush();
        ConsumptionCycle cycle = t.cycle;
        RecordTotals totals = records.totals(cycle.getId(), cycle.getUserId()).totals();
        cycle.recalculated(totals);
        t.entry.follow(t.entry.getStatus(), now);
        if (!mayComplete || cycle.getStatus() == ConsumptionStatus.COMPLETED) return;
        boolean done = switch (t.item.getType()) {
            case SERIES, ANIME -> EpisodeSchedule.of(t.item, today()).finishedBy(totals.regularEpisodes());
            case BOOK -> cycle.getTotalPages() != null && totals.lastPage() >= cycle.getTotalPages();
            case MOVIE -> totals.watched();
            case GAME -> false;
        };
        if (done) move(t, ConsumptionStatus.COMPLETED, null, on, now);
    }

    private LibraryEntryView saved(Long owner, Tracked t) {
        em.flush();
        return views.view(owner, t.entry);
    }

    /** A game completes as MAIN or FULL; no other case takes a completion type. */
    private static CompletionType completion(MediaItem item, ConsumptionStatus to, CompletionType type) {
        boolean game = item.getType() == MediaType.GAME;
        if (game && to == ConsumptionStatus.COMPLETED) {
            if (type == null) throw invalid("completionType", "Escolha se zerou a história principal (MAIN) ou tudo (FULL).");
            return type;
        }
        if (type != null) throw invalid("completionType", "Só um jogo zerado tem tipo de conclusão.");
        return null;
    }

    private static void requireEpisodic(MediaItem item) {
        if (!LibraryViews.episodic(item)) throw rule("WRONG_MEDIA_TYPE", "episodes", "Só séries e animes têm episódios.");
    }

    private static void requireType(MediaItem item, MediaType type, String field) {
        if (item.getType() != type) throw rule("WRONG_MEDIA_TYPE", field, "Esta ação não vale para este tipo de mídia.");
    }

    private LocalDate today() {
        return LibraryViews.today(clock);
    }

    private static LocalDate date(LocalDate value, LocalDate today, String field) {
        return value == null ? today : notFuture(value, today, field);
    }

    private static LocalDate notFuture(LocalDate value, LocalDate today, String field) {
        if (value != null && value.isAfter(today)) throw rule("DATE_IN_FUTURE", field, "A data não pode ser futura.");
        return value;
    }

    private static String text(String value, int max, String field) {
        if (value == null || value.isBlank()) return null;
        String text = value.strip();
        if (text.length() > max) throw invalid(field, "Use até " + max + " caracteres.");
        return text;
    }

    private static <T> T required(T value, String field) {
        if (value == null) throw invalid(field, "Informe um valor.");
        return value;
    }

    private static void checkVersion(long current, long expected) {
        if (current != expected) throw new WorkDomainException("VERSION_CONFLICT", "version", "Os dados mudaram. Recarregue antes de salvar.");
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }

    private static WorkDomainException rule(String code, String field, String message) {
        return new WorkDomainException(code, field, message);
    }
}
