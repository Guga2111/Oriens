package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.DietItems.Item;
import com.oriens.oriens_api.health.application.DietViews.*;
import com.oriens.oriens_api.health.domain.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.IntStream;

import static com.oriens.oriens_api.configuration.ProductClockConfiguration.ZONE;

/**
 * The food diary. A meal without an answer follows the plan of its day; the first answer or change copies the foods to the
 * day, and from then on only the person changes them. Only an EATEN meal counts.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class DietDiary {
    /** How far back the unanswered meals are looked for, today included. */
    static final int PENDING_DAYS = 30;
    /** How far ahead a day can be opened. */
    private static final int DAYS_AHEAD = 366;

    private final DietDays days;
    private final DietItems items;
    private final MealPlanRepository plans;
    private final MealDayRepository rows;
    private final NutritionEntryRepository entries;
    private final DailyGoals goals;
    private final WaterLogs water;
    private final MealPhotoFiles files;
    private final MealPhotoLinks links;
    private final HealthWrites writes;
    private final EntityManager em;
    private final Clock clock;

    /** What an addition answers: the day and the row of the meal, which outlives its items. */
    public record Added(DietDayView day, Long mealDayId) {}

    @Transactional(readOnly = true)
    public DietDayView day(Long owner, LocalDate date) {
        checkOpenable(date);
        return view(owner, days.find(owner, date));
    }

    @Transactional(readOnly = true)
    public boolean hasMeal(Long owner, Long mealDayId) {
        return rows.existsByIdAndUserId(mealDayId, owner);
    }

    /** Another plan, or none with null, only for this day. The answered meals stay as they are. */
    public DietDayView choosePlan(Long owner, LocalDate date, long expectedVersion, Long planId) {
        writes.lock(owner);
        checkOpenable(date);
        DietDays.Day day = days.find(owner, date);
        HealthWrites.checkVersion(day.version(), expectedVersion);
        List<MealPlan> all = plans.findByUserIdOrderById(owner);
        // An earlier day can go back to its own plan even after that plan was deleted.
        boolean usual = Objects.equals(planId, day.usual() == null ? null : day.usual().planId());
        if (!usual && planId != null && all.stream().noneMatch(plan -> plan.isInUse() && plan.getId().equals(planId)))
            throw MealPlans.missing();

        MealPlan plan = usual ? day.usual() : planId == null ? null : new MealPlanCalendar(all).chosen(planId, date);
        Optional<Map<MealSlot, List<Item>>> copy = copyOf(owner, plan, date);
        for (DietDays.Meal meal : day.meals()) {
            MealDay row = rowOf(owner, day, meal);
            if (usual) row.followWeekday();
            else row.choosePlan(planId);
            if (row.getStatus() == MealStatus.PENDING) backToPlan(meal, row, copy);
            else rows.saveAndFlush(row);
        }
        return view(owner, days.find(owner, date));
    }

    /** Sending the answer that the meal already has changes nothing, whatever the version. */
    public DietDayView answer(Long owner, LocalDate date, MealSlot slot, long expectedVersion, MealStatus status) {
        DietDays.Day day = open(owner, date);
        DietDays.Meal meal = day.meal(slot);
        if (meal.status() == status) return view(owner, day);
        HealthWrites.checkVersion(meal.version(), expectedVersion);

        MealDay row = rowOf(owner, day, meal);
        if (status == MealStatus.PENDING) uncheck(owner, day, meal, row);
        else {
            if (status == MealStatus.EATEN && meal.items().isEmpty())
                throw new WorkDomainException("MEAL_EMPTY", null, "Adicione um alimento antes de marcar a refeição.");
            boolean copied = row.isDetached();
            row.answer(status);
            if (copied) rows.saveAndFlush(row);
            else write(meal, row, meal.items());
        }
        return view(owner, days.find(owner, date));
    }

    /**
     * The whole meal, only in this day: what does not come is taken out. Without any item, it becomes "Não comi". Foods in
     * a meal that was empty or skipped are what the person ate.
     */
    public DietDayView adjust(Long owner, LocalDate date, MealSlot slot, long expectedVersion, List<DietChoice> choices) {
        DietDays.Day day = open(owner, date);
        DietDays.Meal meal = day.meal(slot);
        HealthWrites.checkVersion(meal.version(), expectedVersion);
        change(owner, day, meal, items.resolve(owner, choices, meal.items()));
        return view(owner, days.find(owner, date));
    }

    /** Puts one more item in the meal. In a skipped one, it takes the place of what the person did not eat. */
    public Added add(Long owner, LocalDate date, MealSlot slot, DietChoice choice) {
        DietDays.Day day = open(owner, date);
        DietDays.Meal meal = day.meal(slot);
        List<Item> next = new ArrayList<>(meal.status() == MealStatus.SKIPPED ? List.of() : meal.items());
        if (next.size() >= DietItems.MAX_PER_MEAL)
            throw new WorkDomainException("MEAL_ITEM_LIMIT", null, "Uma refeição tem até " + DietItems.MAX_PER_MEAL + " itens.");
        next.addAll(items.resolve(owner, List.of(choice), List.of()));
        MealDay row = change(owner, day, meal, next);
        return new Added(view(owner, days.find(owner, date)), row.getId());
    }

    /** Reads only, so the notice of the header can ask as often as it needs. */
    @Transactional(readOnly = true)
    public PendingMealsView pending(Long owner) {
        LocalDateTime now = LocalDateTime.now(clock.withZone(ZONE));
        List<PendingDayView> found = days.find(owner, now.toLocalDate().minusDays(PENDING_DAYS - 1), now.toLocalDate()).reversed().stream()
            .map(day -> new PendingDayView(day.date(), day.meals().stream()
                .filter(meal -> meal.status() == MealStatus.PENDING && !meal.items().isEmpty() && meal.slot().isOverIn(day.date(), now))
                .map(meal -> new PendingMealView(meal.slot(), meal.slot().getEndsAt(), intake(meal))).toList()))
            .filter(day -> !day.meals().isEmpty()).toList();
        return new PendingMealsView(found.stream().mapToInt(day -> day.meals().size()).sum(), found);
    }

    /** What was eaten or drunk is of today or of an earlier day. */
    static void checkRecordable(LocalDate date, LocalDate today) {
        if (date.isAfter(today)) throw new WorkDomainException("DATE_IN_FUTURE", "date", "A data não pode ser futura.");
        if (date.isBefore(HealthPeriod.EARLIEST)) throw new WorkDomainException("INVALID_REQUEST", "date", "Informe uma data a partir de 1900.");
    }

    private void checkOpenable(LocalDate date) {
        LocalDate last = WeightLogs.today(clock).plusDays(DAYS_AHEAD);
        if (date.isBefore(HealthPeriod.EARLIEST) || date.isAfter(last))
            throw new WorkDomainException("INVALID_REQUEST", "date", "Informe uma data de 1900 até daqui a um ano.");
    }

    private DietDays.Day open(Long owner, LocalDate date) {
        writes.lock(owner);
        checkRecordable(date, WeightLogs.today(clock));
        return days.find(owner, date);
    }

    /** Choosing a plan for the day writes the five rows, so a missing one always follows the day of the week. */
    private static MealDay rowOf(Long owner, DietDays.Day day, DietDays.Meal meal) {
        return meal.row() != null ? meal.row() : new MealDay(owner, day.date(), meal.slot());
    }

    private MealDay change(Long owner, DietDays.Day day, DietDays.Meal meal, List<Item> next) {
        MealDay row = rowOf(owner, day, meal);
        boolean ate = meal.items().isEmpty() || meal.status() == MealStatus.SKIPPED;
        row.adjust(next.isEmpty() ? MealStatus.SKIPPED : ate ? MealStatus.EATEN : meal.status());
        write(meal, row, next);
        return row;
    }

    /**
     * What the person changed stays, and so does the copy of a plan that began after the day. A meal that lost all its
     * foods has nothing to wait for but the plan.
     */
    private void uncheck(Long owner, DietDays.Day day, DietDays.Meal meal, MealDay row) {
        Optional<Map<MealSlot, List<Item>>> copy = copyOf(owner, day.plan(), day.date());
        boolean stays = row.isAdjusted() ? !meal.items().isEmpty() : copy.isPresent();
        if (!stays) backToPlan(meal, row, copy);
        else {
            row.answer(MealStatus.PENDING);
            rows.saveAndFlush(row);
        }
    }

    /** A plan has no history before it began, so an earlier day takes a copy of all its meals, which a later edit does not reach. */
    private Optional<Map<MealSlot, List<Item>>> copyOf(Long owner, MealPlan plan, LocalDate date) {
        if (plan == null || !plan.getValidFrom().isAfter(date)) return Optional.empty();
        return Optional.of(days.ofPlans(owner, List.of(plan.getId())).getOrDefault(plan.getId(), Map.of()));
    }

    /** Forgets the answer and the foods of the meal, which follows the plan of the day or has the {@code copy} of it. */
    private void backToPlan(DietDays.Meal meal, MealDay row, Optional<Map<MealSlot, List<Item>>> copy) {
        boolean detached = row.isDetached();
        row.follow();
        if (copy.isPresent()) row.detach();
        if (detached || copy.isPresent()) write(meal, row, copy.map(plan -> plan.get(meal.slot())).orElse(List.of()));
        else rows.saveAndFlush(row);
    }

    /**
     * Saves the row, already as it must be, and puts {@code next} in the place of its foods. The version moves once, also
     * when only the foods change. The photos that leave the day go with it, unless another row still shows them.
     */
    private void write(DietDays.Meal meal, MealDay row, List<Item> next) {
        boolean created = row.getId() == null;
        long prior = row.getVersion();
        rows.saveAndFlush(row);
        if (!created && row.getVersion() == prior) em.lock(row, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        if (!created) entries.deleteByMeal(row.getUserId(), row.getId());
        insert(row, next);
        Set<PrivatePhoto> kept = new HashSet<>(next.stream().map(Item::photo).toList());
        meal.items().stream().map(Item::photo).distinct().filter(photo -> !kept.contains(photo)).forEach(files::releaseAfterCommit);
    }

    private void insert(MealDay row, List<Item> next) {
        entries.saveAllAndFlush(IntStream.range(0, next.size())
            .mapToObj(i -> new NutritionEntry(row.getUserId(), row.getId(), i, next.get(i).content(), next.get(i).photo())).toList());
    }

    private DietDayView view(Long owner, DietDays.Day day) {
        List<DayMealView> meals = day.meals().stream().map(meal -> new DayMealView(meal.slot(), meal.slot().getEndsAt(), meal.version(), meal.status(),
            meal.adjusted(), intake(meal), meal.items().stream().map(item -> DietItemView.of(item, links.issue(owner, item.photo()))).toList())).toList();
        DayPlanView plan = day.plan() == null ? null : new DayPlanView(day.plan().planId(), day.plan().getName(), day.planChosen());
        return new DietDayView(day.date(), day.version(), plan, GoalView.of(goals.of(owner).on(day.date())), Intake.of(day.eaten()), meals,
            water.of(owner, day.date()), DietItems.attributions(day.meals().stream().flatMap(meal -> meal.items().stream())));
    }

    private static Intake intake(DietDays.Meal meal) {
        return Intake.of(meal.items().stream().map(Item::content).toList());
    }
}
