-- Creators can read salt's fee but never set it. Every row should read ok = true.
select 'the fee isn''t theirs to set' as step,
  not has_column_privilege('authenticated', 'public.profiles', 'fee_percent', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.profiles', 'fee_until', 'UPDATE')
  and not has_function_privilege('authenticated', 'private.make_founding(uuid,date)', 'EXECUTE') as ok
union all
select 'their free trial is', has_column_privilege('authenticated', 'public.profiles', 'trial_days', 'UPDATE');
