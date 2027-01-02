-- V35: load progression, supersets and drop sets (Oriens #332). Strictly additive: every column is nullable or has a
-- default, so the rows that exist have none of the three, and the previous version of the API keeps writing.

ALTER TABLE health_routine_exercise
    ADD COLUMN progression varchar(6) CHECK (progression IN ('LINEAR','DOUBLE')),
    ADD COLUMN progression_step_kg numeric(4,2) CHECK (progression_step_kg BETWEEN 0.5 AND 20),
    ADD COLUMN progression_min_rir integer CHECK (progression_min_rir BETWEEN 0 AND 3),
    -- Which of the sets are drop sets, and how many reductions each one has.
    ADD COLUMN drop_sets varchar(4) CHECK (drop_sets IN ('LAST','ALL')),
    ADD COLUMN drop_count integer CHECK (drop_count BETWEEN 1 AND 3),
    -- Neighbours with the same number are one superset.
    ADD COLUMN superset integer CHECK (superset >= 1),
    ADD CONSTRAINT ck_health_routine_exercise_progression CHECK (num_nulls(progression, progression_step_kg, progression_min_rir) IN (0, 3)),
    ADD CONSTRAINT ck_health_routine_exercise_drop CHECK (num_nulls(drop_sets, drop_count) IN (0, 2));

-- A copy of what the routine asked for, like the range of repetitions.
ALTER TABLE health_session_exercise
    ADD COLUMN planned_sets integer CHECK (planned_sets BETWEEN 1 AND 20),
    ADD COLUMN progression varchar(6) CHECK (progression IN ('LINEAR','DOUBLE')),
    ADD COLUMN progression_step_kg numeric(4,2) CHECK (progression_step_kg BETWEEN 0.5 AND 20),
    ADD COLUMN progression_min_rir integer CHECK (progression_min_rir BETWEEN 0 AND 3),
    ADD COLUMN superset integer CHECK (superset >= 1),
    ADD CONSTRAINT ck_health_session_exercise_progression CHECK (num_nulls(progression, progression_step_kg, progression_min_rir) IN (0, 3)),
    ADD CONSTRAINT ck_health_session_exercise_plan CHECK (progression IS NULL OR num_nulls(planned_sets, reps_min) = 0);

-- The reductions after the set, [{"weightKg":45,"reps":8}]: written and read only with their set, under its version.
-- No check ties them to the type or the weight of the set, as the previous version changes those without knowing them.
ALTER TABLE health_workout_set
    ADD COLUMN drops jsonb NOT NULL DEFAULT '[]'
        CONSTRAINT ck_health_workout_set_drops CHECK (jsonb_typeof(drops) = 'array' AND jsonb_array_length(drops) <= 3);
