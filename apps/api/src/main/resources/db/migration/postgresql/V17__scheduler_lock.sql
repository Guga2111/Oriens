-- D104: ShedLock keeps each scheduled job on a single instance. Schema only; no existing data changes.
CREATE TABLE shedlock (
  name       varchar(64)  NOT NULL PRIMARY KEY,
  lock_until timestamptz  NOT NULL,
  locked_at  timestamptz  NOT NULL,
  locked_by  varchar(255) NOT NULL
);
