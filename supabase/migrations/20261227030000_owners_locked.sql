-- The one table without access rules. Nobody can reach this schema from outside, and now not through a mistake either.
alter table private.owners enable row level security;
