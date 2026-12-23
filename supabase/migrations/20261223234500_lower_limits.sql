-- The owner, 2026-12-23: 20 videos a day for each person, not 60. Uploads stay at 60, because
-- opening a draft again uploads its video again, and that costs next to nothing.
update private.limits l set times = n.times
from (values ('hear', 20), ('look', 200), ('split', 35), ('recipe', 35), ('rework', 100), ('timing', 150)) as n (what, times)
where l.what = n.what;
