package com.oriens.oriens_api.service;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entity.dto.statistics.HabitViews.*;
import com.oriens.oriens_api.entity.dto.statistics.StatisticsViews.DayCount;
import com.oriens.oriens_api.entity.dto.statistics.StatisticsViews.Period;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.*;

/** Habit lifecycle (fixed weekdays or a weekly target). Four bounded batch reads; never a query per day or habit. */
@Service @RequiredArgsConstructor @Transactional
public class HabitService {
    private final JdbcTemplate db;
    private final Clock clock;
    private record Row(Long id,String name,LocalDate createdOn,LocalDate start,LocalDate end,LocalDate archived,long version,
                       Long goalId,String goalTitle,Long milestoneId,String milestoneTitle) {}
    private static final int MAX_OCCURRENCE_DAYS = 31;
    private LocalDate today() {return LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));}
    private void lock(Long owner) {
        // Align with WorkCreationService: FOR NO KEY UPDATE avoids lock inversion with the financial scheduler.
        db.queryForObject("select id from users where id=? for no key update",Long.class,owner);
    }
    private Row owned(Long owner,Long id) {
        return db.query(
            "select h.id,h.name,h.created_on,h.start_date,h.end_date,h.archived_on,h.version,h.goal_id,g.title,h.milestone_id,m.title " +
            "from habits h " +
            "left join goals g on g.id=h.goal_id and g.user_id=h.user_id " +
            "left join goal_milestones m on m.id=h.milestone_id and m.user_id=h.user_id " +
            "where h.user_id=? and h.id=?",
            (r,i)->rowFrom(r),owner,id)
            .stream().findFirst().orElseThrow(()->fail("NOT_FOUND","habit","Hábito não encontrado."));
    }
    private static Row rowFrom(java.sql.ResultSet r) throws java.sql.SQLException {
        return new Row(r.getLong(1),r.getString(2),r.getObject(3,LocalDate.class),r.getObject(4,LocalDate.class),
            r.getObject(5,LocalDate.class),r.getObject(6,LocalDate.class),r.getLong(7),
            r.getObject(8,Long.class),r.getString(9),r.getObject(10,Long.class),r.getString(11));
    }
    private static GoalRef goalRef(Row h) {return h.goalId==null?null:new GoalRef(h.goalId,h.goalTitle);}
    private static MilestoneRef milestoneRef(Row h) {return h.milestoneId==null?null:new MilestoneRef(h.milestoneId,h.milestoneTitle);}
    private void validateGoalAndMilestone(Long owner,Long goalId,Long milestoneId) {
        if(milestoneId!=null && goalId==null) {
            throw fail("INVALID_REQUEST","goalId","Informe a meta ao vincular um marco.");
        }
        if(goalId!=null) {
            Long count=db.queryForObject("select count(*) from goals where user_id=? and id=?",Long.class,owner,goalId);
            if(count==null || count==0) throw fail("NOT_FOUND","goalId","Meta não encontrada.");
        }
        if(milestoneId!=null) {
            List<Long> milestoneGoals=db.query("select goal_id from goal_milestones where user_id=? and id=?",
                (r,i)->r.getLong(1),owner,milestoneId);
            if(milestoneGoals.isEmpty()) throw fail("NOT_FOUND","milestoneId","Marco não encontrado.");
            if(!goalId.equals(milestoneGoals.get(0))) {
                throw fail("INVALID_REQUEST","milestoneId","O marco selecionado não pertence à meta informada.");
            }
        }
    }
    public boolean exists(Long owner,Long id) {return db.queryForObject("select count(*) from habits where user_id=? and id=?",Long.class,owner,id)>0;}
    private void version(Row h,Long v) {
        if(v==null) throw fail("PRECONDITION_REQUIRED","version","Informe a versão do hábito.");
        if(v!=h.version)throw fail("VERSION_CONFLICT","version","O hábito mudou. Recarregue antes de salvar.");
    }
    private String name(String name) {
        if(name==null || name.strip().isEmpty() || name.strip().length()>100 || name.chars().anyMatch(Character::isISOControl))
            throw fail("INVALID_REQUEST","name","Informe um nome de até 100 caracteres.");
        return name.strip();
    }
    private static final int EVERY_DAY=127;
    /** Fixed weekdays become their mask; a weekly target makes every weekday eligible. */
    private int mask(List<Integer> weekdays,Integer weeklyTarget) {
        if(weeklyTarget!=null) {
            if(weekdays!=null && !weekdays.isEmpty())throw fail("INVALID_REQUEST","weeklyTarget","Escolha dias fixos ou uma meta semanal, não ambos.");
            if(weeklyTarget<1 || weeklyTarget>7)throw fail("INVALID_REQUEST","weeklyTarget","A meta semanal deve ficar entre 1 e 7 vezes.");
            return EVERY_DAY;
        }
        if(weekdays==null || weekdays.isEmpty() || weekdays.stream().anyMatch(d->d==null || d<1 || d>7)
                || new HashSet<>(weekdays).size()!=weekdays.size())throw fail("INVALID_REQUEST","weekdays","Escolha dias da semana distintos.");
        return weekdays.stream().mapToInt(d->1<<(d-1)).reduce(0,(a,b)->a|b);
    }
    private List<Integer> weekdays(int mask) {return IntStream.rangeClosed(1,7).filter(d->(mask & (1<<(d-1)))!=0).boxed().toList();}
    public Habit create(Long owner,Input input) {
        lock(owner);String name=name(input.name());int days=mask(input.weekdays(),input.weeklyTarget());
        if(input.startDate()==null || input.startDate().isBefore(today()) || (input.endDate()!=null && input.endDate().isBefore(input.startDate())))
            throw fail("INVALID_REQUEST","startDate","O hábito deve começar hoje ou no futuro; o fim não pode anteceder o início.");
        validateGoalAndMilestone(owner,input.goalId(),input.milestoneId());
        Long id=db.queryForObject("insert into habits(user_id,name,created_on,start_date,end_date,goal_id,milestone_id) values(?,?,?,?,?,?,?) returning id",
            Long.class,owner,name,today(),input.startDate(),input.endDate(),input.goalId(),input.milestoneId());
        db.update("insert into habit_schedules(habit_id,user_id,start_date,weekdays,weekly_target,start_time) values(?,?,?,?,?,?)",id,owner,input.startDate(),days,input.weeklyTarget(),input.startTime());
        return current(owner,id);
    }
    public Habit update(Long owner,Long id,Update input) {
        lock(owner);Row h=owned(owner,id);version(h,input.version());
        if(h.archived!=null)throw fail("INVALID_REQUEST","habit","Hábitos arquivados preservam seu histórico.");
        int days=mask(input.weekdays(),input.weeklyTarget());String name=name(input.name());
        validateGoalAndMilestone(owner,input.goalId(),input.milestoneId());
        LocalDate effective=today().plusDays(1).isAfter(h.start)?today().plusDays(1):h.start;
        // Replace only a not-yet-effective revision. Past definitions remain unchanged.
        db.update("delete from habit_schedules where habit_id=? and user_id=? and start_date>=?",id,owner,effective);
        db.update("update habit_schedules set end_date=? where habit_id=? and user_id=? and (end_date is null or end_date>=?)",effective.minusDays(1),id,owner,effective);
        db.update("insert into habit_schedules(habit_id,user_id,start_date,weekdays,weekly_target,start_time) values(?,?,?,?,?,?)",id,owner,effective,days,input.weeklyTarget(),input.startTime());
        db.update("update habits set name=?,goal_id=?,milestone_id=?,version=version+1 where user_id=? and id=?",name,input.goalId(),input.milestoneId(),owner,id);
        return current(owner,id);
    }
    public Habit execute(Long owner,Long id,LocalDate date,Execution input) {
        lock(owner);
        Row h=owned(owner,id);
        version(h,input.version());
        LocalDate now=today();
        if(date==null || date.isAfter(now) || date.isBefore(h.createdOn)) {
            throw fail("INVALID_REQUEST","date","Escolha uma data programada, desde o cadastro até hoje.");
        }
        String state=singleCalendar(owner,h,date,date,now).state(date);
        if(!HabitCalendar.EXECUTABLE.contains(state)) {
            throw fail("INVALID_REQUEST","date","Este dia não possui uma ocorrência prevista.");
        }
        boolean already=state.equals("DONE");
        if(already!=input.completed()) {
            if(input.completed()) {
                db.update("insert into habit_executions(habit_id,user_id,execution_date) values(?,?,?) on conflict do nothing",id,owner,date);
            } else {
                db.update("delete from habit_executions where habit_id=? and user_id=? and execution_date=?",id,owner,date);
            }
            db.update("update habits set version=version+1 where user_id=? and id=?",owner,id);
        }
        return current(owner,id);
    }
    public Habit pause(Long owner,Long id,PauseInput input) {
        lock(owner);Row h=owned(owner,id);version(h,input.version());
        LocalDate start=input.startDate(),end=input.endDate();
        if(start==null || end==null || start.isBefore(today()) || end.isBefore(start) || h.archived!=null
                || start.isBefore(h.start) || (h.end!=null && end.isAfter(h.end)))throw fail("INVALID_REQUEST","startDate","Pause a partir de hoje, dentro da vigência do hábito.");
        if(db.queryForObject("select count(*) from habit_pauses where habit_id=? and start_date<=? and end_date>=?",Long.class,id,end,start)>0)
            throw fail("INVALID_REQUEST","startDate","Já existe uma pausa nesse intervalo.");
        if(db.queryForObject("select count(*) from habit_executions where habit_id=? and execution_date between ? and ?",Long.class,id,start,end)>0)
            throw fail("INVALID_REQUEST","startDate","Desmarque a execução de hoje antes de pausar esse dia.");
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,?,?)",id,owner,start,end);
        db.update("update habits set version=version+1 where user_id=? and id=?",owner,id);
        return current(owner,id);
    }
    /**
     * Ends an active pause starting today or removes a future pause without rewriting past days.
     * A pause starting today or in the future is deleted; a pause that already started in the past
     * and covers today has its {@code end_date} truncated to yesterday.
     */
    public Habit resumePause(Long owner,Long id,LocalDate startDate,Long expected) {
        lock(owner);Row h=owned(owner,id);version(h,expected);
        if(h.archived!=null)throw fail("INVALID_REQUEST","habit","Hábitos arquivados preservam seu histórico.");
        Pause pause=db.query("select start_date,end_date from habit_pauses where habit_id=? and user_id=? and start_date=?",
            (r,i)->new Pause(r.getObject(1,LocalDate.class),r.getObject(2,LocalDate.class)),id,owner,startDate)
            .stream().findFirst().orElseThrow(()->fail("NOT_FOUND","pause","Pausa não encontrada."));
        LocalDate now=today();
        if(pause.endDate()!=null && pause.endDate().isBefore(now)) {
            throw fail("INVALID_REQUEST","startDate","Não é possível encerrar uma pausa que já terminou.");
        }
        if(!pause.startDate().isBefore(now)) {
            db.update("delete from habit_pauses where habit_id=? and user_id=? and start_date=?",id,owner,startDate);
        } else {
            db.update("update habit_pauses set end_date=? where habit_id=? and user_id=? and start_date=?",now.minusDays(1),id,owner,startDate);
        }
        db.update("update habits set version=version+1 where user_id=? and id=?",owner,id);
        return current(owner,id);
    }
    public Habit archive(Long owner,Long id,Long expected) {
        lock(owner);Row h=owned(owner,id);version(h,expected);
        if(h.archived==null)db.update("update habits set archived_on=?,version=version+1 where user_id=? and id=?",today().plusDays(1),owner,id);
        return current(owner,id);
    }
    /**
     * Reactivates an archived habit from today onward without turning past archived days into {@code MISSED}.
     * Any uncovered days in {@code [max(from, archived_on), yesterday]} become automatic pauses so prior history
     * and consistency remain preserved.
     */
    public Habit unarchive(Long owner,Long id,Long expected) {
        lock(owner);Row h=owned(owner,id);version(h,expected);
        if(h.archived==null) return current(owner,id);
        LocalDate now=today();
        if(h.end!=null && h.end.isBefore(now)) {
            throw fail("INVALID_REQUEST","habit","Não é possível desarquivar um hábito cujo prazo já terminou.");
        }
        LocalDate from=h.start.isBefore(h.createdOn)?h.createdOn:h.start;
        LocalDate gapStart=h.archived.isBefore(from)?from:h.archived;
        LocalDate gapEnd=now.minusDays(1);
        if(!gapStart.isAfter(gapEnd)) {
            insertArchivePauses(owner,id,gapStart,gapEnd);
        }
        db.update("update habits set archived_on=null,version=version+1 where user_id=? and id=?",owner,id);
        return current(owner,id);
    }
    /** Permanently deletes a habit and its child history rows in FK-safe order while keeping linked goals intact. */
    public void delete(Long owner,Long id,Long expected) {
        lock(owner);Row h=owned(owner,id);version(h,expected);
        db.update("delete from habit_executions where habit_id=? and user_id=?",id,owner);
        db.update("delete from habit_pauses where habit_id=? and user_id=?",id,owner);
        db.update("delete from habit_schedules where habit_id=? and user_id=?",id,owner);
        db.update("delete from habits where id=? and user_id=?",id,owner);
    }
    private void insertArchivePauses(Long owner,Long id,LocalDate gapStart,LocalDate gapEnd) {
        List<Pause> existing=loadHabitPauses(owner,id);
        Set<LocalDate> executions=loadHabitExecutions(owner,id,gapStart,gapEnd);
        List<Pause> gaps=uncoveredArchiveGaps(gapStart,gapEnd,existing,executions);
        if(gaps.isEmpty()) return;
        db.batchUpdate("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,?,?)",
            gaps.stream().map(g->new Object[]{id,owner,g.startDate(),g.endDate()}).toList());
    }
    static List<Pause> uncoveredArchiveGaps(LocalDate rangeStart,LocalDate rangeEnd,List<Pause> existingPauses,Set<LocalDate> executions) {
        if(rangeStart.isAfter(rangeEnd)) return List.of();
        List<Pause> blocked=blockedIntervals(rangeStart,rangeEnd,existingPauses,executions);
        List<Pause> gaps=new ArrayList<>();
        LocalDate cursor=rangeStart;
        for(Pause b:blocked) {
            if(b.startDate().isAfter(cursor)) gaps.add(new Pause(cursor,b.startDate().minusDays(1)));
            LocalDate next=b.endDate().plusDays(1);
            if(next.isAfter(cursor)) cursor=next;
            if(cursor.isAfter(rangeEnd)) break;
        }
        if(!cursor.isAfter(rangeEnd)) gaps.add(new Pause(cursor,rangeEnd));
        return gaps;
    }
    private static List<Pause> blockedIntervals(LocalDate rangeStart,LocalDate rangeEnd,List<Pause> existingPauses,Set<LocalDate> executions) {
        List<Pause> blocked=new ArrayList<>();
        for(Pause p:existingPauses) {
            if(!p.endDate().isBefore(rangeStart) && !p.startDate().isAfter(rangeEnd)) {
                LocalDate s=p.startDate().isBefore(rangeStart)?rangeStart:p.startDate();
                LocalDate e=p.endDate().isAfter(rangeEnd)?rangeEnd:p.endDate();
                blocked.add(new Pause(s,e));
            }
        }
        for(LocalDate d:executions) {
            if(!d.isBefore(rangeStart) && !d.isAfter(rangeEnd)) blocked.add(new Pause(d,d));
        }
        blocked.sort(Comparator.comparing(Pause::startDate).thenComparing(Pause::endDate));
        return blocked;
    }
    private Habit current(Long owner,Long id) {
        LocalDate now=today();
        Row h=owned(owner,id);
        LocalDate yesterday=now.minusDays(1);
        List<Schedule> ss=loadHabitSchedules(owner,id);
        List<Pause> ps=loadHabitPauses(owner,id);
        Set<LocalDate> execs=loadAllHabitExecutions(owner,id,now.with(DayOfWeek.SUNDAY));
        HabitCalendar calendar=calendar(h,ss,ps,execs,now);
        HabitCalendar.Streak streak=calendar.streak();
        String todayState=calendar.state(now);
        String prevState=calendar.state(yesterday);
        long completed=todayState.equals("DONE")?1:0;
        long expected=HabitCalendar.EXPECTED.contains(todayState)?1:0;
        long previousCompleted=prevState.equals("DONE")?1:0;
        long previousExpected=HabitCalendar.EXPECTED.contains(prevState)?1:0;
        return new Habit(h.id,h.name,h.createdOn,h.start,h.end,h.archived,h.version,activeStartTime(ss,now),ss,ps,
            List.of(new Day(now,todayState)),completed,expected,previousCompleted,previousExpected,streak.current(),streak.longest(),
            goalRef(h),milestoneRef(h));
    }
    private HabitCalendar singleCalendar(Long owner,Row h,LocalDate start,LocalDate end,LocalDate now) {
        List<Schedule> ss=loadHabitSchedules(owner,h.id);
        List<Pause> ps=loadHabitPauses(owner,h.id);
        Set<LocalDate> execs=loadHabitExecutions(owner,h.id,start.with(DayOfWeek.MONDAY),end.with(DayOfWeek.SUNDAY));
        return calendar(h,ss,ps,execs,now);
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public List<Occurrence> occurrences(Long owner,LocalDate startDate,LocalDate endDate) {
        if(startDate==null || endDate==null || endDate.isBefore(startDate)
                || ChronoUnit.DAYS.between(startDate,endDate)>=MAX_OCCURRENCE_DAYS) {
            throw fail("INVALID_REQUEST","endDate","Escolha um intervalo de até 31 dias, com início anterior ou igual ao fim.");
        }
        LocalDate now=today();
        List<Row> rows=loadHabits(owner);
        if(rows.isEmpty()) return List.of();
        Map<Long,List<Schedule>> schedules=loadSchedules(owner);
        Map<Long,List<Pause>> pauses=loadPauses(owner);
        Map<Long,Set<LocalDate>> executions=loadExecutions(owner,startDate.with(DayOfWeek.MONDAY),endDate.with(DayOfWeek.SUNDAY));
        List<HabitCalendar> calendars=rows.stream()
            .map(h->calendar(h,schedules.getOrDefault(h.id,List.of()),pauses.getOrDefault(h.id,List.of()),
                executions.getOrDefault(h.id,Set.of()),now))
            .toList();
        List<Occurrence> result=new ArrayList<>();
        for(LocalDate d=startDate;!d.isAfter(endDate);d=d.plusDays(1)) {
            appendDayOccurrences(result,rows,calendars,d);
        }
        return result;
    }
    private void appendDayOccurrences(List<Occurrence> result,List<Row> rows,List<HabitCalendar> calendars,LocalDate day) {
        for(int i=0;i<rows.size();i++) {
            Row h=rows.get(i);
            calendars.get(i).occurrence(day).ifPresent(occ->
                result.add(new Occurrence(h.id,h.name,day,occ.state(),occ.startTime(),occ.weeklyTarget(),occ.weekDone(),h.version,
                    goalRef(h),milestoneRef(h))));
        }
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Summary summary(Long owner,LocalDate start,LocalDate end) {
        Period p=Period.of(start,end,clock);
        List<Row> rows=loadHabits(owner);
        Map<Long,List<Schedule>> schedules=loadSchedules(owner);
        Map<Long,List<Pause>> pauses=loadPauses(owner);
        // Full history up to the queried end / today's ISO week so streaks cover the entire habit lifetime in one batch read.
        LocalDate execBound=end.isAfter(p.today())?end.with(DayOfWeek.SUNDAY):p.today().with(DayOfWeek.SUNDAY);
        Map<Long,Set<LocalDate>> executions=loadAllExecutions(owner,execBound);
        Map<LocalDate,Long> totals=new HashMap<>();List<Habit> values=new ArrayList<>();
        for(Row h:rows) {
            List<Schedule> ss=schedules.getOrDefault(h.id,List.of());List<Pause> ps=pauses.getOrDefault(h.id,List.of());
            List<Day> days=new ArrayList<>();long completed=0,expected=0,previousCompleted=0,previousExpected=0;
            HabitCalendar calendar=calendar(h,ss,ps,executions.getOrDefault(h.id,Set.of()),p.today());
            HabitCalendar.Streak streak=calendar.streak();
            for(LocalDate d=p.previousStartDate();!d.isAfter(end);d=d.plusDays(1)) {
                String state=calendar.state(d);
                boolean done=state.equals("DONE"),planned=HabitCalendar.EXPECTED.contains(state);
                if(done)totals.merge(d,1L,Long::sum);
                if(!d.isBefore(start)) {days.add(new Day(d,state));if(done)completed++;if(planned)expected++;}
                else {if(done)previousCompleted++;if(planned)previousExpected++;}
            }
            values.add(new Habit(h.id,h.name,h.createdOn,h.start,h.end,h.archived,h.version,activeStartTime(ss,end),ss,ps,days,completed,expected,previousCompleted,previousExpected,streak.current(),streak.longest(),goalRef(h),milestoneRef(h)));
        }
        LocalDate coverage=db.queryForObject("select greatest(c.started_on,u.statistics_started_on) from statistics_coverage c cross join users u where c.id=1 and u.id=?",LocalDate.class,owner);
        return new Summary(p,coverage,values,counts(start,end,totals),counts(p.previousStartDate(),p.previousEndDate(),totals),
            values.stream().mapToLong(Habit::completed).sum(),values.stream().mapToLong(Habit::expected).sum(),
            values.stream().mapToLong(Habit::previousCompleted).sum(),values.stream().mapToLong(Habit::previousExpected).sum());
    }
    private List<Row> loadHabits(Long owner) {
        return db.query(
            "select h.id,h.name,h.created_on,h.start_date,h.end_date,h.archived_on,h.version,h.goal_id,g.title,h.milestone_id,m.title " +
            "from habits h " +
            "left join goals g on g.id=h.goal_id and g.user_id=h.user_id " +
            "left join goal_milestones m on m.id=h.milestone_id and m.user_id=h.user_id " +
            "where h.user_id=? order by h.archived_on nulls first,lower(h.name),h.id",
            (r,i)->rowFrom(r),owner);
    }
    private Map<Long,List<Schedule>> loadSchedules(Long owner) {
        Map<Long,List<Schedule>> schedules=new HashMap<>();
        db.query("select habit_id,start_date,end_date,weekdays,weekly_target,start_time from habit_schedules where user_id=? order by start_date",r->{
            schedules.computeIfAbsent(r.getLong(1),k->new ArrayList<>()).add(new Schedule(r.getObject(2,LocalDate.class),r.getObject(3,LocalDate.class),weekdays(r.getInt(4)),r.getObject(5,Integer.class),r.getObject(6,LocalTime.class)));},owner);
        return schedules;
    }
    private Map<Long,List<Pause>> loadPauses(Long owner) {
        Map<Long,List<Pause>> pauses=new HashMap<>();
        db.query("select habit_id,start_date,end_date from habit_pauses where user_id=? order by start_date",r->{
            pauses.computeIfAbsent(r.getLong(1),k->new ArrayList<>()).add(new Pause(r.getObject(2,LocalDate.class),r.getObject(3,LocalDate.class)));},owner);
        return pauses;
    }
    private Map<Long,Set<LocalDate>> loadExecutions(Long owner,LocalDate from,LocalDate to) {
        Map<Long,Set<LocalDate>> executions=new HashMap<>();
        db.query("select habit_id,execution_date from habit_executions where user_id=? and execution_date between ? and ?",r->{
            executions.computeIfAbsent(r.getLong(1),k->new HashSet<>()).add(r.getObject(2,LocalDate.class));},owner,from,to);
        return executions;
    }
    private Map<Long,Set<LocalDate>> loadAllExecutions(Long owner,LocalDate to) {
        Map<Long,Set<LocalDate>> executions=new HashMap<>();
        db.query("select habit_id,execution_date from habit_executions where user_id=? and execution_date<=?",r->{
            executions.computeIfAbsent(r.getLong(1),k->new HashSet<>()).add(r.getObject(2,LocalDate.class));},owner,to);
        return executions;
    }
    private List<Schedule> loadHabitSchedules(Long owner,Long habitId) {
        return db.query("select start_date,end_date,weekdays,weekly_target,start_time from habit_schedules where user_id=? and habit_id=? order by start_date",(r,i)->
            new Schedule(r.getObject(1,LocalDate.class),r.getObject(2,LocalDate.class),weekdays(r.getInt(3)),r.getObject(4,Integer.class),r.getObject(5,LocalTime.class)),owner,habitId);
    }
    private static LocalTime activeStartTime(List<Schedule> schedules,LocalDate date) {
        if(schedules.isEmpty()) return null;
        for(Schedule s:schedules) {
            if(!date.isBefore(s.startDate()) && (s.endDate()==null || !date.isAfter(s.endDate()))) return s.startTime();
        }
        return schedules.get(schedules.size()-1).startTime();
    }
    private List<Pause> loadHabitPauses(Long owner,Long habitId) {
        return db.query("select start_date,end_date from habit_pauses where user_id=? and habit_id=? order by start_date",(r,i)->
            new Pause(r.getObject(1,LocalDate.class),r.getObject(2,LocalDate.class)),owner,habitId);
    }
    private Set<LocalDate> loadHabitExecutions(Long owner,Long habitId,LocalDate from,LocalDate to) {
        return new HashSet<>(db.query("select execution_date from habit_executions where user_id=? and habit_id=? and execution_date between ? and ?",(r,i)->
            r.getObject(1,LocalDate.class),owner,habitId,from,to));
    }
    private Set<LocalDate> loadAllHabitExecutions(Long owner,Long habitId,LocalDate to) {
        return new HashSet<>(db.query("select execution_date from habit_executions where user_id=? and habit_id=? and execution_date<=?",(r,i)->
            r.getObject(1,LocalDate.class),owner,habitId,to));
    }
    private List<DayCount> counts(LocalDate start,LocalDate end,Map<LocalDate,Long> counts) {
        return start.datesUntil(end.plusDays(1)).map(d->new DayCount(d,counts.getOrDefault(d,0L))).toList();
    }
    private HabitCalendar calendar(Row h,List<Schedule> schedules,List<Pause> pauses,Set<LocalDate> executions,LocalDate today) {
        LocalDate from=h.start.isBefore(h.createdOn)?h.createdOn:h.start;
        LocalDate until=h.archived==null?h.end:(h.end==null || h.archived.minusDays(1).isBefore(h.end)?h.archived.minusDays(1):h.end);
        return new HabitCalendar(from,until,schedules,pauses,executions,today);
    }
    private static WorkDomainException fail(String code,String field,String message){return new WorkDomainException(code,field,message);}
}
