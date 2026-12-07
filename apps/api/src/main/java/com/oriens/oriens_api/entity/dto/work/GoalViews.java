package com.oriens.oriens_api.entity.dto.work;

import com.oriens.oriens_api.entity.Goal;
import com.oriens.oriens_api.entity.Milestone;
import com.oriens.oriens_api.entity.enums.ObjectiveStatus;
import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.Status;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** Explicit wire contracts for Goals and Milestones. */
public final class GoalViews {
    private GoalViews() {}

    @Schema(name = "CreateGoal")
    public record CreateGoal(
        String title,
        String description,
        String completionCriteria,
        String category,
        String icon,
        LocalDate startDate,
        LocalDate dueDate,
        ObjectiveStatus status
    ) {}

    @Schema(name = "CreateMilestone")
    public record CreateMilestone(
        String title,
        String description,
        String completionCriteria,
        LocalDate startDate,
        LocalDate dueDate,
        ObjectiveStatus status
    ) {}

    @Schema(name = "OrderMilestones")
    public record OrderMilestones(List<Long> milestoneIds) {}

    @Schema(name = "GoalLink")
    public record GoalLink(Long id, String title) {}

    @Schema(name = "MilestoneLink")
    public record MilestoneLink(Long id, String title) {}

    @Schema(name = "GoalView")
    public record GoalView(
        Long id,
        String title,
        String description,
        String completionCriteria,
        String category,
        String icon,
        LocalDate startDate,
        LocalDate dueDate,
        ObjectiveStatus status,
        int position,
        long version
    ) {
        public static GoalView of(Goal g) {
            return new GoalView(
                g.getId(), g.getTitle(), g.getDescription(), g.getCompletionCriteria(),
                g.getCategory(), g.getIcon(), g.getStartDate(), g.getDueDate(),
                g.getStatus(), g.getPosition(), g.getVersion()
            );
        }
    }

    @Schema(name = "MilestoneView")
    public record MilestoneView(
        Long id,
        Long goalId,
        String title,
        String description,
        String completionCriteria,
        LocalDate startDate,
        LocalDate dueDate,
        ObjectiveStatus status,
        int position,
        long version,
        boolean outOfGoalRange
    ) {
        public static MilestoneView of(Milestone m, boolean outOfGoalRange) {
            return new MilestoneView(
                m.getId(), m.getGoalId(), m.getTitle(), m.getDescription(), m.getCompletionCriteria(),
                m.getStartDate(), m.getDueDate(), m.getStatus(), m.getPosition(), m.getVersion(), outOfGoalRange
            );
        }
    }

    @Schema(name = "MilestoneTaskView")
    public record MilestoneTaskView(
        Long id,
        String title,
        Status status,
        Priority priority,
        LocalDate plannedDate,
        LocalDate dueDate,
        Long projectId,
        long version
    ) {}

    @Schema(name = "GoalHabitView")
    public record GoalHabitView(
        Long id,
        String name,
        Long goalId,
        Long milestoneId,
        LocalTime startTime,
        List<Integer> weekdays,
        Integer weeklyTarget,
        LocalDate archivedOn,
        long version,
        long completed,
        long expected,
        int currentStreak,
        int longestStreak
    ) {}

    @Schema(name = "MilestoneTreeNode")
    public record MilestoneTreeNode(
        Long id,
        Long goalId,
        String title,
        String description,
        String completionCriteria,
        LocalDate startDate,
        LocalDate dueDate,
        ObjectiveStatus status,
        int position,
        long version,
        boolean outOfGoalRange,
        long completedTasks,
        long nonCancelledTasks,
        long linkedHabitsCount,
        long linkedTasksCount,
        List<MilestoneTaskView> tasks,
        List<GoalHabitView> habits
    ) {}

    @Schema(name = "GoalTreeNode")
    public record GoalTreeNode(
        Long id,
        String title,
        String description,
        String completionCriteria,
        String category,
        String icon,
        LocalDate startDate,
        LocalDate dueDate,
        ObjectiveStatus status,
        int position,
        long version,
        long completedMilestones,
        long nonCancelledMilestones,
        long consistencyCompleted,
        long consistencyExpected,
        Double consistencyRate,
        long linkedHabitsCount,
        long linkedTasksCount,
        List<MilestoneTreeNode> milestones,
        List<GoalHabitView> habits
    ) {}

    @Schema(name = "GoalTreeResponse")
    public record GoalTreeResponse(
        int windowDays,
        String timezone,
        List<GoalTreeNode> goals
    ) {}

    @Schema(name = "GoalWeeklyPulse")
    public record WeeklyPulse(
        LocalDate weekStart,
        LocalDate weekEnd,
        long habitCompleted,
        long habitExpected,
        Double habitRate,
        long activeGoals,
        long inProgressMilestones,
        long concludedMilestones
    ) {}

    @Schema(name = "GoalConsistencyItem")
    public record GoalConsistencyItem(
        Long goalId,
        String title,
        String icon,
        String category,
        long completed,
        long expected,
        Double rate
    ) {}

    @Schema(name = "GoalAttentionItem")
    public record AttentionItem(
        String kind,
        Long goalId,
        String goalTitle,
        Long milestoneId,
        String milestoneTitle,
        Long habitId,
        String habitName,
        LocalDate dueDate,
        Integer missedCount,
        LocalDate lastMissedDate
    ) {}

    @Schema(name = "GoalSummaryResponse")
    public record GoalSummaryResponse(
        int windowDays,
        int attentionDays,
        String timezone,
        Long goalId,
        WeeklyPulse weeklyPulse,
        List<GoalConsistencyItem> consistency,
        List<AttentionItem> attention
    ) {}

    @Schema(name = "GoalDeletion")
    public record GoalDeletion(
        Long id,
        long deletedMilestonesCount,
        long detachedHabitsCount,
        long detachedTasksCount
    ) {}

    @Schema(name = "MilestoneDeletion")
    public record MilestoneDeletion(
        Long goalId,
        Long milestoneId,
        long detachedHabitsCount,
        long detachedTasksCount
    ) {}
}
