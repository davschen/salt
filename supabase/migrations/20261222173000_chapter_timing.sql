-- How long a step takes and waits, for timers and the schedule in cook mode. Null: no timing,
-- the step is just its video and words. The shape is `Timing` in src/data/types.ts.
-- Covered by the table's existing grants and by its row rules (paid steps stay paid).
alter table public.chapters add column timing jsonb
  check (timing is null or jsonb_typeof(timing) = 'object');
