package com.oriens.oriens_api.service;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entity.Goal;
import com.oriens.oriens_api.entity.Milestone;
import com.oriens.oriens_api.entity.Task;
import com.oriens.oriens_api.entity.dto.statistics.HabitViews.Pause;
import com.oriens.oriens_api.entity.dto.statistics.HabitViews.Schedule;
import com.oriens.oriens_api.entity.dto.work.GoalViews.*;
import com.oriens.oriens_api.entity.dto.work.PatchGoal;
import com.oriens.oriens_api.entity.dto.work.PatchMilestone;
import com.oriens.oriens_api.entity.enums.ObjectiveStatus;
import com.oriens.oriens_api.entity.enums.Status;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.GoalRepository;
import com.oriens.oriens_api.repository.MilestoneRepository;
import com.oriens.oriens_api.repository.TaskRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Domain service for Goals and Milestones.
 * Ownership is enforced on every query and mutation; reads use bounded batch queries without N+1.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class GoalService {
    public static final Set<String> ALLOWED_ICONS = Set.of(
        "target", "code", "cloud", "database", "briefcase", "book",
        "heart", "dumbbell", "wallet", "globe", "rocket", "award"
    );

    private static final int MAX_WINDOW_DAYS = 365;
    private static final int MAX_ATTENTION_DAYS = 90;
    private static final int MAX_TEXT_LENGTH = 10_000;

    private final GoalRepository goals;
    private final MilestoneRepository milestones;
    private final TaskRepository tasks;
    private final JdbcTemplate db;
    private final EntityManager em;
    private final Clock clock;

    private record LinkedHabitRow(
        Long id, String name, LocalDate createdOn, LocalDate start, LocalDate end,
        LocalDate archived, long version, Long goalId, Long milestoneId
    ) {}

    private record ComputedHabit(
        LinkedHabitRow row,
        GoalHabitView view,
        HabitCalendar calendar,
        boolean activeToday
    ) {}

    private LocalDate today() {
        return LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
    }

    public boolean goalExists(Long ownerId, Long goalId) {
        return goals.existsByIdAndUserId(goalId, ownerId);
    }

    public boolean milestoneExists(Long ownerId, Long goalId, Long milestoneId) {
        return milestones.existsByIdAndGoalIdAndUserId(milestoneId, goalId, ownerId);
    }

    public GoalView createGoal(Long ownerId, CreateGoal command) {
        if (command == null) throw invalid("goal", "Informe os dados da meta.");
        String title = validateTitle(command.title());
        String description = validateText(command.description(), "description");
        String criteria = validateText(command.completionCriteria(), "completionCriteria");
        String category = validateCategory(command.category());
        String icon = validateIcon(command.icon());
        validatePeriod(command.startDate(), command.dueDate());
        ObjectiveStatus status = command.status() == null ? ObjectiveStatus.PENDING : command.status();
        int nextPos = goals.maxPosition(ownerId) + 1;
        Goal saved = goals.saveAndFlush(Goal.builder()
            .userId(ownerId)
            .title(title)
            .description(description)
            .completionCriteria(criteria)
            .category(category)
            .icon(icon)
            .startDate(command.startDate())
            .dueDate(command.dueDate())
            .status(status)
            .position(nextPos)
            .build());
        return GoalView.of(saved);
    }

    public GoalView patchGoal(Long ownerId, Long goalId, Long expectedVersion, PatchGoal command) {
        if (command == null) throw invalid("goal", "Informe os campos a atualizar.");
        Goal goal = goals.lockOwned(goalId, ownerId).orElseThrow(GoalService::notFound);
        checkVersion(goal.getVersion(), expectedVersion);
        if (command.has("title")) goal.setTitle(validateTitle(command.getTitle()));
        if (command.has("description")) goal.setDescription(validateText(command.getDescription(), "description"));
        if (command.has("completionCriteria")) {
            goal.setCompletionCriteria(validateText(command.getCompletionCriteria(), "completionCriteria"));
        }
        if (command.has("category")) goal.setCategory(validateCategory(command.getCategory()));
        if (command.has("icon")) goal.setIcon(validateIcon(command.getIcon()));
        if (command.has("startDate")) goal.setStartDate(command.getStartDate());
        if (command.has("dueDate")) goal.setDueDate(command.getDueDate());
        if (command.has("status")) {
            if (command.getStatus() == null) throw invalid("status", "Informe um status válido.");
            goal.setStatus(command.getStatus());
        }
        validatePeriod(goal.getStartDate(), goal.getDueDate());
        em.flush();
        return GoalView.of(goal);
    }

    public GoalDeletion deleteGoal(Long ownerId, Long goalId, Long expectedVersion) {
        Goal goal = goals.lockOwned(goalId, ownerId).orElseThrow(GoalService::notFound);
        checkVersion(goal.getVersion(), expectedVersion);
        List<Milestone> goalMilestones = milestones.findByGoalIdAndUserIdOrderByPositionAscIdAsc(goalId, ownerId);
        int detachedHabits = db.update(
            "update habits set goal_id = null, milestone_id = null where user_id = ? and goal_id = ?",
            ownerId, goalId
        );
        int detachedTasks = detachTasksForMilestones(ownerId, goalMilestones);
        if (!goalMilestones.isEmpty()) {
            milestones.deleteAll(goalMilestones);
            em.flush();
        }
        goals.delete(goal);
        em.flush();
        return new GoalDeletion(goalId, goalMilestones.size(), detachedHabits, detachedTasks);
    }

    public MilestoneView createMilestone(Long ownerId, Long goalId, CreateMilestone command) {
        if (command == null) throw invalid("milestone", "Informe os dados do marco.");
        Goal goal = goals.lockOwned(goalId, ownerId).orElseThrow(GoalService::notFound);
        String title = validateTitle(command.title());
        String description = validateText(command.description(), "description");
        String criteria = validateText(command.completionCriteria(), "completionCriteria");
        validatePeriod(command.startDate(), command.dueDate());
        ObjectiveStatus status = command.status() == null ? ObjectiveStatus.PENDING : command.status();
        int nextPos = milestones.maxPosition(goalId, ownerId) + 1;
        Milestone saved = milestones.saveAndFlush(Milestone.builder()
            .goalId(goal.getId())
            .userId(ownerId)
            .title(title)
            .description(description)
            .completionCriteria(criteria)
            .startDate(command.startDate())
            .dueDate(command.dueDate())
            .status(status)
            .position(nextPos)
            .build());
        return MilestoneView.of(saved, isOutOfGoalRange(goal, saved));
    }

    public MilestoneView patchMilestone(Long ownerId, Long goalId, Long milestoneId, Long expectedVersion, PatchMilestone command) {
        if (command == null) throw invalid("milestone", "Informe os campos a atualizar.");
        Goal goal = goals.findByIdAndUserId(goalId, ownerId).orElseThrow(GoalService::notFound);
        Milestone milestone = milestones.lockOwned(milestoneId, goalId, ownerId).orElseThrow(GoalService::notFound);
        checkVersion(milestone.getVersion(), expectedVersion);
        if (command.has("title")) milestone.setTitle(validateTitle(command.getTitle()));
        if (command.has("description")) milestone.setDescription(validateText(command.getDescription(), "description"));
        if (command.has("completionCriteria")) {
            milestone.setCompletionCriteria(validateText(command.getCompletionCriteria(), "completionCriteria"));
        }
        if (command.has("startDate")) milestone.setStartDate(command.getStartDate());
        if (command.has("dueDate")) milestone.setDueDate(command.getDueDate());
        if (command.has("status")) {
            if (command.getStatus() == null) throw invalid("status", "Informe um status válido.");
            milestone.setStatus(command.getStatus());
        }
        validatePeriod(milestone.getStartDate(), milestone.getDueDate());
        em.flush();
        return MilestoneView.of(milestone, isOutOfGoalRange(goal, milestone));
    }

    public MilestoneDeletion deleteMilestone(Long ownerId, Long goalId, Long milestoneId, Long expectedVersion) {
        goals.lockOwned(goalId, ownerId).orElseThrow(GoalService::notFound);
        Milestone milestone = milestones.lockOwned(milestoneId, goalId, ownerId).orElseThrow(GoalService::notFound);
        checkVersion(milestone.getVersion(), expectedVersion);
        int detachedHabits = db.update(
            "update habits set milestone_id = null where user_id = ? and milestone_id = ?",
            ownerId, milestoneId
        );
        List<Task> linkedTasks = tasks.findByUserIdAndMilestoneId(ownerId, milestoneId);
        for (Task t : linkedTasks) t.setMilestoneId(null);
        em.flush();
        milestones.delete(milestone);
        em.flush();
        return new MilestoneDeletion(goalId, milestoneId, detachedHabits, linkedTasks.size());
    }

    public record ReorderedMilestones(List<MilestoneView> milestones, long goalVersion) {}

    public ReorderedMilestones orderMilestones(Long ownerId, Long goalId, Long expectedGoalVersion, OrderMilestones command) {
        if (command == null || command.milestoneIds() == null) {
            throw invalid("milestoneIds", "Informe todos os marcos da meta uma única vez.");
        }
        Goal goal = goals.lockOwned(goalId, ownerId).orElseThrow(GoalService::notFound);
        checkVersion(goal.getVersion(), expectedGoalVersion);
        List<Milestone> existing = milestones.findByGoalIdAndUserIdOrderByPositionAscIdAsc(goalId, ownerId);
        List<Long> ids = command.milestoneIds();
        Set<Long> expectedIds = existing.stream().map(Milestone::getId).collect(Collectors.toSet());
        if (ids.size() != existing.size() || new HashSet<>(ids).size() != ids.size() || !expectedIds.equals(new HashSet<>(ids))) {
            throw invalid("milestoneIds", "Informe todos os marcos da meta uma única vez.");
        }
        Map<Long, Integer> order = new HashMap<>();
        for (int i = 0; i < ids.size(); i++) order.put(ids.get(i), i);
        for (Milestone m : existing) m.setPosition(order.get(m.getId()));
        em.flush();
        em.lock(goal, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        em.flush();
        List<MilestoneView> views = existing.stream()
            .sorted(Comparator.comparingInt(Milestone::getPosition).thenComparing(Milestone::getId))
            .map(m -> MilestoneView.of(m, isOutOfGoalRange(goal, m)))
            .toList();
        return new ReorderedMilestones(views, goal.getVersion());
    }

    @Transactional(readOnly = true)
    public GoalTreeResponse tree(Long ownerId, int windowDays) {
        validateWindowDays(windowDays);
        LocalDate now = today();
        List<Goal> ownerGoals = goals.findByUserIdOrderByPositionAscIdAsc(ownerId);
        if (ownerGoals.isEmpty()) {
            return new GoalTreeResponse(windowDays, ProductClockConfiguration.ZONE.getId(), List.of());
        }
        List<Milestone> ownerMilestones = milestones.findByUserIdOrderByPositionAscIdAsc(ownerId);
        List<Task> milestoneTasks = tasks.findByUserIdAndMilestoneIdIsNotNullOrderByIdAsc(ownerId);
        List<ComputedHabit> linkedHabits = loadComputedHabits(ownerId, now, windowDays);

        Map<Long, List<Milestone>> milestonesByGoal = ownerMilestones.stream()
            .collect(Collectors.groupingBy(Milestone::getGoalId, LinkedHashMap::new, Collectors.toList()));
        Map<Long, List<Task>> tasksByMilestone = milestoneTasks.stream()
            .collect(Collectors.groupingBy(Task::getMilestoneId, LinkedHashMap::new, Collectors.toList()));
        Map<Long, List<ComputedHabit>> habitsByGoal = linkedHabits.stream()
            .collect(Collectors.groupingBy(h -> h.row().goalId(), LinkedHashMap::new, Collectors.toList()));

        List<GoalTreeNode> nodes = ownerGoals.stream()
            .map(g -> buildGoalTreeNode(
                g,
                milestonesByGoal.getOrDefault(g.getId(), List.of()),
                tasksByMilestone,
                habitsByGoal.getOrDefault(g.getId(), List.of())
            ))
            .toList();
        return new GoalTreeResponse(windowDays, ProductClockConfiguration.ZONE.getId(), nodes);
    }

    @Transactional(readOnly = true)
    public GoalSummaryResponse summary(Long ownerId, int windowDays, int attentionDays, Long goalId) {
        validateWindowDays(windowDays);
        validateAttentionDays(attentionDays);
        LocalDate now = today();
        List<Goal> ownerGoals = goals.findByUserIdOrderByPositionAscIdAsc(ownerId);
        List<Goal> scopedGoals = filterScopedGoals(ownerGoals, goalId);
        List<Milestone> ownerMilestones = milestones.findByUserIdOrderByPositionAscIdAsc(ownerId);
        List<ComputedHabit> linkedHabits = loadComputedHabits(ownerId, now, windowDays);

        Set<Long> scopedGoalIds = scopedGoals.stream().map(Goal::getId).collect(Collectors.toSet());
        List<Milestone> scopedMilestones = ownerMilestones.stream()
            .filter(m -> scopedGoalIds.contains(m.getGoalId()))
            .toList();
        Map<Long, List<Milestone>> milestonesByGoal = scopedMilestones.stream()
            .collect(Collectors.groupingBy(Milestone::getGoalId, LinkedHashMap::new, Collectors.toList()));
        Map<Long, List<ComputedHabit>> habitsByGoal = linkedHabits.stream()
            .filter(h -> scopedGoalIds.contains(h.row().goalId()))
            .collect(Collectors.groupingBy(h -> h.row().goalId(), LinkedHashMap::new, Collectors.toList()));

        WeeklyPulse pulse = buildWeeklyPulse(now, scopedGoals, scopedMilestones, habitsByGoal);
        List<GoalConsistencyItem> consistency = buildConsistency(scopedGoals, habitsByGoal);
        List<AttentionItem> attention = buildAttention(now, attentionDays, scopedGoals, milestonesByGoal, habitsByGoal);
        return new GoalSummaryResponse(
            windowDays, attentionDays, ProductClockConfiguration.ZONE.getId(), goalId,
            pulse, consistency, attention
        );
    }

    private GoalTreeNode buildGoalTreeNode(
        Goal goal,
        List<Milestone> goalMilestones,
        Map<Long, List<Task>> tasksByMilestone,
        List<ComputedHabit> goalHabits
    ) {
        Map<Long, List<ComputedHabit>> habitsByMilestone = goalHabits.stream()
            .filter(h -> h.row().milestoneId() != null)
            .collect(Collectors.groupingBy(h -> h.row().milestoneId(), LinkedHashMap::new, Collectors.toList()));

        List<MilestoneTreeNode> milestoneNodes = goalMilestones.stream()
            .map(m -> buildMilestoneTreeNode(
                goal,
                m,
                tasksByMilestone.getOrDefault(m.getId(), List.of()),
                habitsByMilestone.getOrDefault(m.getId(), List.of())
            ))
            .toList();

        List<GoalHabitView> directHabits = goalHabits.stream()
            .filter(h -> h.row().milestoneId() == null)
            .map(ComputedHabit::view)
            .toList();

        long completedMilestones = goalMilestones.stream().filter(m -> m.getStatus() == ObjectiveStatus.CONCLUDED).count();
        long nonCancelledMilestones = goalMilestones.stream().filter(m -> m.getStatus() != ObjectiveStatus.CANCELLED).count();
        long consistencyCompleted = goalHabits.stream().filter(ComputedHabit::activeToday).mapToLong(h -> h.view().completed()).sum();
        long consistencyExpected = goalHabits.stream().filter(ComputedHabit::activeToday).mapToLong(h -> h.view().expected()).sum();
        long linkedTasksCount = milestoneNodes.stream().mapToLong(MilestoneTreeNode::linkedTasksCount).sum();

        return new GoalTreeNode(
            goal.getId(), goal.getTitle(), goal.getDescription(), goal.getCompletionCriteria(),
            goal.getCategory(), goal.getIcon(), goal.getStartDate(), goal.getDueDate(),
            goal.getStatus(), goal.getPosition(), goal.getVersion(),
            completedMilestones, nonCancelledMilestones,
            consistencyCompleted, consistencyExpected, rate(consistencyCompleted, consistencyExpected),
            goalHabits.size(), linkedTasksCount,
            milestoneNodes, directHabits
        );
    }

    private MilestoneTreeNode buildMilestoneTreeNode(
        Goal goal,
        Milestone milestone,
        List<Task> milestoneTasks,
        List<ComputedHabit> milestoneHabits
    ) {
        long completedTasks = milestoneTasks.stream().filter(t -> t.getStatus() == Status.CONCLUDED).count();
        long nonCancelledTasks = milestoneTasks.stream().filter(t -> t.getStatus() != Status.CANCELLED).count();
        List<MilestoneTaskView> taskViews = milestoneTasks.stream()
            .map(t -> new MilestoneTaskView(
                t.getId(), t.getTitle(), t.getStatus(), t.getPriority(),
                t.getPlannedDate(), t.getDueDate(), t.getProjectId(), t.getVersion()
            ))
            .toList();
        List<GoalHabitView> habitViews = milestoneHabits.stream().map(ComputedHabit::view).toList();
        return new MilestoneTreeNode(
            milestone.getId(), milestone.getGoalId(), milestone.getTitle(),
            milestone.getDescription(), milestone.getCompletionCriteria(),
            milestone.getStartDate(), milestone.getDueDate(),
            milestone.getStatus(), milestone.getPosition(), milestone.getVersion(),
            isOutOfGoalRange(goal, milestone),
            completedTasks, nonCancelledTasks,
            milestoneHabits.size(), milestoneTasks.size(),
            taskViews, habitViews
        );
    }

    private List<Goal> filterScopedGoals(List<Goal> ownerGoals, Long goalId) {
        if (goalId == null) return ownerGoals;
        return ownerGoals.stream()
            .filter(g -> g.getId().equals(goalId))
            .findFirst()
            .map(List::of)
            .orElseThrow(GoalService::notFound);
    }

    private WeeklyPulse buildWeeklyPulse(
        LocalDate now,
        List<Goal> scopedGoals,
        List<Milestone> scopedMilestones,
        Map<Long, List<ComputedHabit>> habitsByGoal
    ) {
        LocalDate weekStart = now.with(DayOfWeek.MONDAY);
        LocalDate weekEnd = now.with(DayOfWeek.SUNDAY);
        long completed = 0;
        long expected = 0;
        for (Goal g : scopedGoals) {
            if (!g.getStatus().isActive()) continue;
            for (ComputedHabit h : habitsByGoal.getOrDefault(g.getId(), List.of())) {
                if (!h.activeToday()) continue;
                for (LocalDate d = weekStart; !d.isAfter(now); d = d.plusDays(1)) {
                    String state = h.calendar().state(d);
                    if ("DONE".equals(state)) completed++;
                    if (HabitCalendar.EXPECTED.contains(state)) expected++;
                }
            }
        }
        long activeGoals = scopedGoals.stream().filter(g -> g.getStatus().isActive()).count();
        long inProgressMilestones = scopedMilestones.stream().filter(m -> m.getStatus() == ObjectiveStatus.ON_DOING).count();
        long concludedMilestones = scopedMilestones.stream().filter(m -> m.getStatus() == ObjectiveStatus.CONCLUDED).count();
        return new WeeklyPulse(
            weekStart, weekEnd, completed, expected, rate(completed, expected),
            activeGoals, inProgressMilestones, concludedMilestones
        );
    }

    private List<GoalConsistencyItem> buildConsistency(
        List<Goal> scopedGoals,
        Map<Long, List<ComputedHabit>> habitsByGoal
    ) {
        List<GoalConsistencyItem> items = new ArrayList<>();
        for (Goal g : scopedGoals) {
            if (!g.getStatus().isActive()) continue;
            List<ComputedHabit> active = habitsByGoal.getOrDefault(g.getId(), List.of()).stream()
                .filter(ComputedHabit::activeToday)
                .toList();
            long completed = active.stream().mapToLong(h -> h.view().completed()).sum();
            long expected = active.stream().mapToLong(h -> h.view().expected()).sum();
            items.add(new GoalConsistencyItem(
                g.getId(), g.getTitle(), g.getIcon(), g.getCategory(),
                completed, expected, rate(completed, expected)
            ));
        }
        return items;
    }

    private List<AttentionItem> buildAttention(
        LocalDate now,
        int attentionDays,
        List<Goal> scopedGoals,
        Map<Long, List<Milestone>> milestonesByGoal,
        Map<Long, List<ComputedHabit>> habitsByGoal
    ) {
        LocalDate attentionStart = now.minusDays(attentionDays - 1L);
        List<AttentionItem> items = new ArrayList<>();
        for (Goal g : scopedGoals) {
            if (!g.getStatus().isActive()) continue;
            if (g.getDueDate() != null && g.getDueDate().isBefore(now)) {
                items.add(new AttentionItem(
                    "GOAL_OVERDUE", g.getId(), g.getTitle(),
                    null, null, null, null, g.getDueDate(), null, null
                ));
            }
            appendOverdueMilestones(items, g, milestonesByGoal.getOrDefault(g.getId(), List.of()), now);
            appendMissedHabits(items, g, milestonesByGoal.getOrDefault(g.getId(), List.of()),
                habitsByGoal.getOrDefault(g.getId(), List.of()), attentionStart, now);
        }
        return items;
    }

    private void appendOverdueMilestones(List<AttentionItem> items, Goal g, List<Milestone> list, LocalDate now) {
        for (Milestone m : list) {
            if (m.getStatus().isActive() && m.getDueDate() != null && m.getDueDate().isBefore(now)) {
                items.add(new AttentionItem(
                    "MILESTONE_OVERDUE", g.getId(), g.getTitle(),
                    m.getId(), m.getTitle(), null, null, m.getDueDate(), null, null
                ));
            }
        }
    }

    private void appendMissedHabits(
        List<AttentionItem> items,
        Goal g,
        List<Milestone> goalMilestones,
        List<ComputedHabit> goalHabits,
        LocalDate attentionStart,
        LocalDate now
    ) {
        Map<Long, String> milestoneTitles = goalMilestones.stream()
            .collect(Collectors.toMap(Milestone::getId, Milestone::getTitle));
        for (ComputedHabit h : goalHabits) {
            if (!h.activeToday()) continue;
            int missed = 0;
            LocalDate lastMissed = null;
            for (LocalDate d = attentionStart; !d.isAfter(now); d = d.plusDays(1)) {
                if ("MISSED".equals(h.calendar().state(d))) {
                    missed++;
                    lastMissed = d;
                }
            }
            if (missed > 0) {
                Long mId = h.row().milestoneId();
                items.add(new AttentionItem(
                    "HABIT_MISSED", g.getId(), g.getTitle(),
                    mId, mId == null ? null : milestoneTitles.get(mId),
                    h.row().id(), h.row().name(), null, missed, lastMissed
                ));
            }
        }
    }

    private List<ComputedHabit> loadComputedHabits(Long ownerId, LocalDate now, int windowDays) {
        List<LinkedHabitRow> rows = db.query(
            "select id,name,created_on,start_date,end_date,archived_on,version,goal_id,milestone_id " +
            "from habits where user_id=? and goal_id is not null order by archived_on nulls first,lower(name),id",
            (r, i) -> new LinkedHabitRow(
                r.getLong(1), r.getString(2), r.getObject(3, LocalDate.class),
                r.getObject(4, LocalDate.class), r.getObject(5, LocalDate.class),
                r.getObject(6, LocalDate.class), r.getLong(7),
                r.getObject(8, Long.class), r.getObject(9, Long.class)
            ),
            ownerId
        );
        if (rows.isEmpty()) return List.of();
        Map<Long, List<Schedule>> schedules = loadSchedules(ownerId);
        Map<Long, List<Pause>> pauses = loadPauses(ownerId);
        Map<Long, Set<LocalDate>> executions = loadExecutions(ownerId, now.with(DayOfWeek.SUNDAY));
        LocalDate windowStart = now.minusDays(windowDays - 1L);
        return rows.stream()
            .map(row -> computeHabit(
                row,
                schedules.getOrDefault(row.id(), List.of()),
                pauses.getOrDefault(row.id(), List.of()),
                executions.getOrDefault(row.id(), Set.of()),
                windowStart, now
            ))
            .toList();
    }

    private ComputedHabit computeHabit(
        LinkedHabitRow row,
        List<Schedule> schedules,
        List<Pause> pauses,
        Set<LocalDate> executions,
        LocalDate windowStart,
        LocalDate now
    ) {
        LocalDate from = row.start().isBefore(row.createdOn()) ? row.createdOn() : row.start();
        LocalDate until = effectiveUntil(row.end(), row.archived());
        HabitCalendar calendar = new HabitCalendar(from, until, schedules, pauses, executions, now);
        long completed = 0;
        long expected = 0;
        for (LocalDate d = windowStart; !d.isAfter(now); d = d.plusDays(1)) {
            String state = calendar.state(d);
            if ("DONE".equals(state)) completed++;
            if (HabitCalendar.EXPECTED.contains(state)) expected++;
        }
        HabitCalendar.Streak streak = calendar.streak();
        Schedule activeSchedule = activeSchedule(schedules, now);
        boolean activeToday = row.archived() == null || row.archived().isAfter(now);
        GoalHabitView view = new GoalHabitView(
            row.id(), row.name(), row.goalId(), row.milestoneId(),
            activeSchedule == null ? null : activeSchedule.startTime(),
            activeSchedule == null ? List.of() : activeSchedule.weekdays(),
            activeSchedule == null ? null : activeSchedule.weeklyTarget(),
            row.archived(), row.version(),
            completed, expected, streak.current(), streak.longest()
        );
        return new ComputedHabit(row, view, calendar, activeToday);
    }

    private Map<Long, List<Schedule>> loadSchedules(Long ownerId) {
        Map<Long, List<Schedule>> result = new HashMap<>();
        db.query(
            "select habit_id,start_date,end_date,weekdays,weekly_target,start_time " +
            "from habit_schedules where user_id=? order by start_date",
            r -> {
                result.computeIfAbsent(r.getLong(1), k -> new ArrayList<>()).add(new Schedule(
                    r.getObject(2, LocalDate.class), r.getObject(3, LocalDate.class),
                    weekdays(r.getInt(4)), r.getObject(5, Integer.class), r.getObject(6, LocalTime.class)
                ));
            },
            ownerId
        );
        return result;
    }

    private Map<Long, List<Pause>> loadPauses(Long ownerId) {
        Map<Long, List<Pause>> result = new HashMap<>();
        db.query(
            "select habit_id,start_date,end_date from habit_pauses where user_id=? order by start_date",
            r -> {
                result.computeIfAbsent(r.getLong(1), k -> new ArrayList<>()).add(new Pause(
                    r.getObject(2, LocalDate.class), r.getObject(3, LocalDate.class)
                ));
            },
            ownerId
        );
        return result;
    }

    private Map<Long, Set<LocalDate>> loadExecutions(Long ownerId, LocalDate upTo) {
        Map<Long, Set<LocalDate>> result = new HashMap<>();
        db.query(
            "select habit_id,execution_date from habit_executions where user_id=? and execution_date<=?",
            r -> {
                result.computeIfAbsent(r.getLong(1), k -> new HashSet<>()).add(r.getObject(2, LocalDate.class));
            },
            ownerId, upTo
        );
        return result;
    }

    private int detachTasksForMilestones(Long ownerId, List<Milestone> goalMilestones) {
        if (goalMilestones.isEmpty()) return 0;
        List<Long> milestoneIds = goalMilestones.stream().map(Milestone::getId).toList();
        List<Task> linkedTasks = tasks.findByUserIdAndMilestoneIdIn(ownerId, milestoneIds);
        for (Task t : linkedTasks) t.setMilestoneId(null);
        if (!linkedTasks.isEmpty()) em.flush();
        return linkedTasks.size();
    }

    static boolean isOutOfGoalRange(Goal goal, Milestone milestone) {
        if (goal.getStartDate() != null) {
            if (milestone.getStartDate() != null && milestone.getStartDate().isBefore(goal.getStartDate())) return true;
            if (milestone.getDueDate() != null && milestone.getDueDate().isBefore(goal.getStartDate())) return true;
        }
        if (goal.getDueDate() != null) {
            if (milestone.getStartDate() != null && milestone.getStartDate().isAfter(goal.getDueDate())) return true;
            if (milestone.getDueDate() != null && milestone.getDueDate().isAfter(goal.getDueDate())) return true;
        }
        return false;
    }

    private static LocalDate effectiveUntil(LocalDate end, LocalDate archived) {
        if (archived == null) return end;
        LocalDate lastActive = archived.minusDays(1);
        return end == null || lastActive.isBefore(end) ? lastActive : end;
    }

    private static Schedule activeSchedule(List<Schedule> schedules, LocalDate date) {
        if (schedules.isEmpty()) return null;
        for (Schedule s : schedules) {
            if (!date.isBefore(s.startDate()) && (s.endDate() == null || !date.isAfter(s.endDate()))) return s;
        }
        return schedules.get(schedules.size() - 1);
    }

    private static List<Integer> weekdays(int mask) {
        return IntStream.rangeClosed(1, 7).filter(d -> (mask & (1 << (d - 1))) != 0).boxed().toList();
    }

    private static Double rate(long completed, long expected) {
        return expected == 0 ? null : (double) completed / expected;
    }

    private static String validateTitle(String value) {
        if (value == null || value.strip().isEmpty() || value.strip().length() > 200
                || value.chars().anyMatch(Character::isISOControl)) {
            throw invalid("title", "Informe um título entre 1 e 200 caracteres.");
        }
        return value.strip();
    }

    private static String validateText(String value, String field) {
        if (value == null) return null;
        if (value.length() > MAX_TEXT_LENGTH) {
            throw invalid(field, "Use até " + MAX_TEXT_LENGTH + " caracteres.");
        }
        return value;
    }

    private static String validateCategory(String value) {
        if (value == null) return null;
        String trimmed = value.strip();
        if (trimmed.isEmpty()) return null;
        if (trimmed.length() > 60 || trimmed.chars().anyMatch(Character::isISOControl)) {
            throw invalid("category", "Use até 60 caracteres para a categoria.");
        }
        return trimmed;
    }

    private static String validateIcon(String value) {
        if (value == null) return null;
        if (!ALLOWED_ICONS.contains(value)) {
            throw invalid("icon", "Escolha um ícone do catálogo permitido.");
        }
        return value;
    }

    private static void validatePeriod(LocalDate startDate, LocalDate dueDate) {
        if (startDate != null && dueDate != null && dueDate.isBefore(startDate)) {
            throw invalid("dueDate", "O término deve ser igual ou posterior ao início.");
        }
    }

    private static void validateWindowDays(int windowDays) {
        if (windowDays < 1 || windowDays > MAX_WINDOW_DAYS) {
            throw invalid("windowDays", "Informe uma janela entre 1 e " + MAX_WINDOW_DAYS + " dias.");
        }
    }

    private static void validateAttentionDays(int attentionDays) {
        if (attentionDays < 1 || attentionDays > MAX_ATTENTION_DAYS) {
            throw invalid("attentionDays", "Informe uma janela de atenção entre 1 e " + MAX_ATTENTION_DAYS + " dias.");
        }
    }

    private static void checkVersion(long current, Long expected) {
        if (expected == null) throw new WorkDomainException("PRECONDITION_REQUIRED", "If-Match", "Informe a versão lida em If-Match.");
        if (expected < 0) throw invalid("If-Match", "Versão inválida.");
        if (current != expected) {
            throw new WorkDomainException("VERSION_CONFLICT", "version", "Os dados mudaram. Recarregue antes de salvar.");
        }
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }

    private static WorkDomainException notFound() {
        return new WorkDomainException("NOT_FOUND", null, "Recurso não encontrado.");
    }
}
