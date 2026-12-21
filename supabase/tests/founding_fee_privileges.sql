-- (also a quick way to re-run supabase-deploy: any change under supabase/ deploys)
-- Creators can read salt's fee but never set it. Run with the Supabase connector or SQL editor;
-- every column should read as shown (checked 2026-12-20).
select has_column_privilege('authenticated','public.profiles','fee_percent','UPDATE') as fee_percent_update, -- false
       has_column_privilege('authenticated','public.profiles','fee_until','UPDATE')   as fee_until_update,   -- false
       has_function_privilege('authenticated','private.make_founding(uuid,date)','EXECUTE') as make_founding, -- false
       has_column_privilege('authenticated','public.profiles','trial_days','UPDATE')  as trial_days_update;  -- true
-- 2026-12-21 re-deploy after the access token was replaced
