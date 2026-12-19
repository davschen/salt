alter table public.recipes add column if not exists credit text check (char_length(credit) <= 200);
comment on column public.recipes.credit is 'Who made the video when it is not the creator''s own (licensed demo clips).';
