package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.DietItems.Item;
import com.oriens.oriens_api.health.application.DietViews.DietItemView;
import com.oriens.oriens_api.health.application.DietViews.Intake;
import com.oriens.oriens_api.health.application.DietViews.MealPlanView;
import com.oriens.oriens_api.health.application.DietViews.PlanMealView;
import com.oriens.oriens_api.health.domain.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.*;

/**
 * The fixed menus of an account. Every change is valid from today on: how the plan was until yesterday stays aside, so the
 * earlier days keep it. A plan has a copy of its foods, which a later change in the food or in the saved meal does not reach.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class MealPlans {
    private static final int MAX_PER_ACCOUNT = 20;

    private final MealPlanRepository plans;
    private final MealPlanItemRepository items;
    private final DietDays days;
    private final DietItems dietItems;
    private final MealPhotoLinks links;
    private final HealthWrites writes;
    private final EntityManager em;
    private final Clock clock;

    /** In the order they were created. */
    @Transactional(readOnly = true)
    public List<MealPlanView> list(Long owner) {
        return views(owner, inUse(owner));
    }

    @Transactional(readOnly = true)
    public MealPlanView get(Long owner, Long id) {
        return view(owned(inUse(owner), id));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return inUse(owner).stream().anyMatch(plan -> plan.getId().equals(id));
    }

    /** Takes its days of the week from the plans that had them. */
    public MealPlanView create(Long owner, MealPlanDraft draft) {
        writes.lock(owner);
        List<MealPlan> current = inUse(owner);
        if (current.size() >= MAX_PER_ACCOUNT)
            throw new WorkDomainException("MEAL_PLAN_LIMIT", null, "Você já tem " + MAX_PER_ACCOUNT + " cardápios. Exclua um para criar outro.");
        List<Item> chosen = dietItems.resolve(owner, choices(draft), List.of());
        LocalDate today = WeightLogs.today(clock);
        release(owner, draft.weekdays(), current, today);
        MealPlan plan = plans.saveAndFlush(new MealPlan(owner, draft.name(), draft.weekdays(), today, clock.instant()));
        write(plan, draft, chosen);
        return view(plan);
    }

    /** The whole plan: what does not come is taken out. */
    public MealPlanView edit(Long owner, Long id, long expectedVersion, MealPlanDraft draft) {
        writes.lock(owner);
        List<MealPlan> current = inUse(owner);
        MealPlan plan = checked(current, id, expectedVersion);
        List<Item> own = days.ofPlans(owner, List.of(id)).getOrDefault(id, Map.of()).values().stream().flatMap(List::stream).toList();
        List<Item> chosen = dietItems.resolve(owner, choices(draft), own);

        LocalDate today = WeightLogs.today(clock);
        release(owner, draft.weekdays(), current.stream().filter(other -> other != plan).toList(), today);
        putAside(owner, List.of(plan), today);
        plan.change(draft.name(), draft.weekdays(), today);
        items.deleteByPlan(owner, id);
        write(plan, draft, chosen);
        em.lock(plan, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        em.flush();
        return view(plan);
    }

    /** Out of use from today on. The earlier days, and the meals already answered, keep what they have. */
    public void delete(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        checked(inUse(owner), id, expectedVersion).end(WeightLogs.today(clock));
        plans.flush();
    }

    /** Takes the days from the plans that have them, before another one gets them. */
    private void release(Long owner, List<Integer> weekdays, List<MealPlan> others, LocalDate today) {
        List<MealPlan> affected = others.stream().filter(other -> !Collections.disjoint(other.getWeekdays(), weekdays)).toList();
        putAside(owner, affected, today);
        affected.forEach(other -> other.change(other.getName(), other.getWeekdays().stream().filter(day -> !weekdays.contains(day)).toList(), today));
        plans.flush();
    }

    /** Keeps how the plans were until yesterday, for the days that had them. One that began today had none. */
    private void putAside(Long owner, List<MealPlan> changing, LocalDate today) {
        List<MealPlan> earlier = changing.stream().filter(plan -> plan.getValidFrom().isBefore(today)).toList();
        if (earlier.isEmpty()) return;
        Map<Long, MealPlan> revisions = new HashMap<>();
        plans.saveAllAndFlush(earlier.stream().map(plan -> plan.revisionUntil(today)).toList())
            .forEach(revision -> revisions.put(revision.getRevisionOf(), revision));
        items.saveAllAndFlush(items.findByUserIdAndPlanIdInOrderByPosition(owner, revisions.keySet()).stream()
            .map(item -> new MealPlanItem(owner, revisions.get(item.getPlanId()).getId(), item.getMeal(), item.getPosition(), item.getItem())).toList());
    }

    private void write(MealPlan plan, MealPlanDraft draft, List<Item> chosen) {
        Map<MealSlot, Integer> next = new EnumMap<>(MealSlot.class);
        List<MealPlanItem> rows = new ArrayList<>();
        for (int i = 0; i < chosen.size(); i++) {
            MealSlot meal = draft.items().get(i).meal();
            int position = next.merge(meal, 1, Integer::sum) - 1;
            rows.add(new MealPlanItem(plan.getUserId(), plan.getId(), meal, position, chosen.get(i).content()));
        }
        items.saveAllAndFlush(rows);
    }

    private static List<DietChoice> choices(MealPlanDraft draft) {
        return draft.items().stream().map(MealPlanDraft.Item::choice).toList();
    }

    private List<MealPlan> inUse(Long owner) {
        return plans.findByUserIdOrderById(owner).stream().filter(MealPlan::isInUse).toList();
    }

    private static MealPlan checked(List<MealPlan> inUse, Long id, long expectedVersion) {
        MealPlan plan = owned(inUse, id);
        HealthWrites.checkVersion(plan.getVersion(), expectedVersion);
        return plan;
    }

    private static MealPlan owned(List<MealPlan> inUse, Long id) {
        return inUse.stream().filter(plan -> plan.getId().equals(id)).findFirst().orElseThrow(MealPlans::missing);
    }

    static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Cardápio não encontrado.");
    }

    private MealPlanView view(MealPlan plan) {
        return views(plan.getUserId(), List.of(plan)).getFirst();
    }

    private List<MealPlanView> views(Long owner, List<MealPlan> source) {
        Map<Long, Map<MealSlot, List<Item>>> itemsOf = days.ofPlans(owner, source.stream().map(MealPlan::getId).toList());
        return source.stream().map(plan -> {
            Map<MealSlot, List<Item>> own = itemsOf.getOrDefault(plan.getId(), Map.of());
            List<Item> all = own.values().stream().flatMap(List::stream).toList();
            return new MealPlanView(plan.getId(), plan.getVersion(), plan.getName(), plan.getWeekdays(), intake(all),
                Arrays.stream(MealSlot.values()).map(slot -> meal(owner, slot, own.getOrDefault(slot, List.of()))).toList(), DietItems.attributions(all.stream()));
        }).toList();
    }

    private PlanMealView meal(Long owner, MealSlot slot, List<Item> own) {
        return new PlanMealView(slot, slot.getEndsAt(), intake(own), own.stream().map(item -> DietItemView.of(item, links.issue(owner, item.photo()))).toList());
    }

    private static Intake intake(List<Item> items) {
        return Intake.of(items.stream().map(Item::content).toList());
    }
}
