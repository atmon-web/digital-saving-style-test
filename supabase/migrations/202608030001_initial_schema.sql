create type public.content_dimension as enum (
  'collection',
  'organization',
  'retention',
  'revisiting'
);

create type public.scoring_direction as enum ('forward', 'reverse');
create type public.content_status as enum ('draft', 'published', 'archived');

create table public.saving_profiles (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[AB]{4}$'),
  content_version text not null check (length(btrim(content_version)) > 0),
  status public.content_status not null default 'draft',
  sort_order integer not null check (sort_order > 0),
  name_zh_cn text not null,
  name_en_gb text not null,
  tagline_zh_cn text not null,
  tagline_en_gb text not null,
  description_zh_cn text not null,
  description_en_gb text not null,
  strengths_zh_cn text[] not null check (cardinality(strengths_zh_cn) > 0),
  strengths_en_gb text[] not null check (cardinality(strengths_en_gb) > 0),
  challenges_zh_cn text[] not null check (cardinality(challenges_zh_cn) > 0),
  challenges_en_gb text[] not null check (cardinality(challenges_en_gb) > 0),
  advice_zh_cn text not null,
  advice_en_gb text not null,
  image_alt_zh_cn text not null,
  image_alt_en_gb text not null,
  original_image_path text not null,
  optimized_image_path text not null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (code, content_version)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  stable_key text not null check (length(btrim(stable_key)) > 0),
  display_order integer not null default 1 check (display_order > 0),
  text_zh_cn text not null default '',
  text_en_gb text not null default '',
  dimension public.content_dimension not null default 'collection',
  scoring_direction public.scoring_direction not null default 'forward',
  active boolean not null default true,
  question_version text not null default 'draft' check (length(btrim(question_version)) > 0),
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stable_key, question_version)
);

create table public.follow_up_questions (
  id uuid primary key default gen_random_uuid(),
  stable_key text not null check (length(btrim(stable_key)) > 0),
  dimension public.content_dimension not null,
  prompt_zh_cn text not null,
  prompt_en_gb text not null,
  option_a_zh_cn text not null,
  option_a_en_gb text not null,
  option_b_zh_cn text not null,
  option_b_en_gb text not null,
  active boolean not null default true,
  question_version text not null check (length(btrim(question_version)) > 0),
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stable_key, question_version)
);

create table public.test_settings (
  id uuid primary key default gen_random_uuid(),
  stable_key text not null default 'default' check (length(btrim(stable_key)) > 0),
  home_title_zh_cn text,
  home_title_en_gb text,
  home_description_zh_cn text,
  home_description_en_gb text,
  disclaimer_zh_cn text,
  disclaimer_en_gb text,
  a_threshold numeric(4, 2) not null check (a_threshold between 1 and 5),
  b_threshold numeric(4, 2) not null check (b_threshold between 1 and 5),
  check (a_threshold < b_threshold),
  dynamic_follow_up_enabled boolean not null default true,
  allow_anonymous_results boolean not null default false,
  maintenance_mode boolean not null default false,
  result_card_site_name_zh_cn text,
  result_card_site_name_en_gb text,
  default_language text not null default 'zh-CN' check (default_language in ('zh-CN', 'en-GB')),
  test_version text not null check (length(btrim(test_version)) > 0),
  question_version text not null check (length(btrim(question_version)) > 0),
  scoring_version text not null check (length(btrim(scoring_version)) > 0),
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stable_key, test_version)
);

create table public.anonymous_results (
  id uuid primary key default gen_random_uuid(),
  anonymous_session_id uuid not null unique,
  test_version text not null check (length(btrim(test_version)) > 0),
  question_version text not null check (length(btrim(question_version)) > 0),
  scoring_version text not null check (length(btrim(scoring_version)) > 0),
  language text not null check (language in ('zh-CN', 'en-GB')),
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  follow_up_answers jsonb not null default '{}'::jsonb check (jsonb_typeof(follow_up_answers) = 'object'),
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  result_code text not null check (result_code ~ '^[AB]{4}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index saving_profiles_one_published_per_code
  on public.saving_profiles (code)
  where status = 'published';
create index saving_profiles_status_version_idx
  on public.saving_profiles (status, content_version, sort_order);

create unique index questions_one_published_per_key
  on public.questions (stable_key)
  where status = 'published';
create index questions_status_version_order_idx
  on public.questions (status, question_version, display_order);
create index questions_dimension_active_idx
  on public.questions (dimension, active);

create unique index follow_up_questions_one_published_per_key
  on public.follow_up_questions (stable_key)
  where status = 'published';
create index follow_up_questions_status_version_idx
  on public.follow_up_questions (status, question_version, dimension);

create unique index test_settings_one_published_per_key
  on public.test_settings (stable_key)
  where status = 'published';
create index test_settings_versions_idx
  on public.test_settings (status, test_version, question_version, scoring_version);

create index anonymous_results_versions_idx
  on public.anonymous_results (test_version, question_version, scoring_version);
create index anonymous_results_created_at_idx
  on public.anonymous_results (created_at desc);
create index admin_profiles_active_idx
  on public.admin_profiles (user_id)
  where active;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger saving_profiles_set_updated_at
before update on public.saving_profiles
for each row execute function public.set_updated_at();

create trigger questions_set_updated_at
before update on public.questions
for each row execute function public.set_updated_at();

create trigger follow_up_questions_set_updated_at
before update on public.follow_up_questions
for each row execute function public.set_updated_at();

create trigger test_settings_set_updated_at
before update on public.test_settings
for each row execute function public.set_updated_at();

create trigger anonymous_results_set_updated_at
before update on public.anonymous_results
for each row execute function public.set_updated_at();

create trigger admin_profiles_set_updated_at
before update on public.admin_profiles
for each row execute function public.set_updated_at();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.admin_profiles
      where user_id = (select auth.uid())
        and active
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

create view public.published_saving_profiles
with (security_barrier = true)
as
select
  id,
  code,
  content_version,
  sort_order,
  name_zh_cn,
  name_en_gb,
  tagline_zh_cn,
  tagline_en_gb,
  description_zh_cn,
  description_en_gb,
  strengths_zh_cn,
  strengths_en_gb,
  challenges_zh_cn,
  challenges_en_gb,
  advice_zh_cn,
  advice_en_gb,
  image_alt_zh_cn,
  image_alt_en_gb,
  original_image_path,
  optimized_image_path,
  published_at,
  updated_at
from public.saving_profiles
where status = 'published';

create view public.published_questions
with (security_barrier = true)
as
select
  id,
  stable_key,
  display_order,
  text_zh_cn,
  text_en_gb,
  dimension,
  scoring_direction,
  active,
  question_version,
  published_at,
  updated_at
from public.questions
where status = 'published';

create view public.published_follow_up_questions
with (security_barrier = true)
as
select
  id,
  stable_key,
  dimension,
  prompt_zh_cn,
  prompt_en_gb,
  option_a_zh_cn,
  option_a_en_gb,
  option_b_zh_cn,
  option_b_en_gb,
  active,
  question_version,
  published_at,
  updated_at
from public.follow_up_questions
where status = 'published';

create view public.published_test_settings
with (security_barrier = true)
as
select
  id,
  stable_key,
  home_title_zh_cn,
  home_title_en_gb,
  home_description_zh_cn,
  home_description_en_gb,
  disclaimer_zh_cn,
  disclaimer_en_gb,
  a_threshold,
  b_threshold,
  dynamic_follow_up_enabled,
  allow_anonymous_results,
  maintenance_mode,
  result_card_site_name_zh_cn,
  result_card_site_name_en_gb,
  default_language,
  test_version,
  question_version,
  scoring_version,
  published_at,
  updated_at
from public.test_settings
where status = 'published';

revoke all on public.saving_profiles from anon, authenticated, service_role;
revoke all on public.questions from anon, authenticated, service_role;
revoke all on public.follow_up_questions from anon, authenticated, service_role;
revoke all on public.test_settings from anon, authenticated, service_role;
revoke all on public.anonymous_results from anon, authenticated, service_role;
revoke all on public.admin_profiles from anon, authenticated, service_role;

grant select, insert, update, delete on public.saving_profiles to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.follow_up_questions to authenticated;
grant select, insert, update, delete on public.test_settings to authenticated;
grant select, delete on public.anonymous_results to authenticated;
grant select, insert, update, delete on public.admin_profiles to authenticated;

grant select, insert, update on public.saving_profiles to service_role;
grant select, insert, update on public.questions to service_role;
grant select, insert, update on public.follow_up_questions to service_role;
grant select, insert, update on public.test_settings to service_role;
grant select on public.admin_profiles to service_role;

revoke all on public.published_saving_profiles from public;
revoke all on public.published_questions from public;
revoke all on public.published_follow_up_questions from public;
revoke all on public.published_test_settings from public;
grant select on public.published_saving_profiles to anon, authenticated, service_role;
grant select on public.published_questions to anon, authenticated, service_role;
grant select on public.published_follow_up_questions to anon, authenticated, service_role;
grant select on public.published_test_settings to anon, authenticated, service_role;

alter table public.saving_profiles enable row level security;
alter table public.questions enable row level security;
alter table public.follow_up_questions enable row level security;
alter table public.test_settings enable row level security;
alter table public.anonymous_results enable row level security;
alter table public.admin_profiles enable row level security;

create policy saving_profiles_admin_all
on public.saving_profiles
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy questions_admin_all
on public.questions
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy follow_up_questions_admin_all
on public.follow_up_questions
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy test_settings_admin_all
on public.test_settings
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy anonymous_results_admin_select
on public.anonymous_results
for select
to authenticated
using ((select public.is_admin()));

create policy anonymous_results_admin_delete
on public.anonymous_results
for delete
to authenticated
using ((select public.is_admin()));

create policy admin_profiles_admin_all
on public.admin_profiles
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create function public.submit_anonymous_result(
  p_consent boolean,
  p_anonymous_session_id uuid,
  p_test_version text,
  p_question_version text,
  p_scoring_version text,
  p_language text,
  p_answers jsonb,
  p_follow_up_answers jsonb,
  p_scores jsonb,
  p_result_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_id uuid;
begin
  if p_consent is distinct from true then
    raise exception using
      errcode = '42501',
      message = 'Explicit consent is required.';
  end if;

  if p_language not in ('zh-CN', 'en-GB')
     or p_result_code !~ '^[AB]{4}$'
     or pg_catalog.jsonb_typeof(p_answers) is distinct from 'object'
     or pg_catalog.jsonb_typeof(p_follow_up_answers) is distinct from 'object'
     or pg_catalog.jsonb_typeof(p_scores) is distinct from 'object' then
    raise exception using
      errcode = '22023',
      message = 'Invalid anonymous result payload.';
  end if;

  if not exists (
    select 1
    from public.test_settings
    where status = 'published'
      and allow_anonymous_results
      and test_version = p_test_version
      and question_version = p_question_version
      and scoring_version = p_scoring_version
  ) then
    raise exception using
      errcode = '42501',
      message = 'Anonymous result collection is not enabled for this version.';
  end if;

  insert into public.anonymous_results (
    anonymous_session_id,
    test_version,
    question_version,
    scoring_version,
    language,
    answers,
    follow_up_answers,
    scores,
    result_code
  ) values (
    p_anonymous_session_id,
    p_test_version,
    p_question_version,
    p_scoring_version,
    p_language,
    p_answers,
    p_follow_up_answers,
    p_scores,
    p_result_code
  )
  returning id into inserted_id;

  return inserted_id;
end;
$$;

revoke all on function public.submit_anonymous_result(
  boolean, uuid, text, text, text, text, jsonb, jsonb, jsonb, text
) from public;
grant execute on function public.submit_anonymous_result(
  boolean, uuid, text, text, text, text, jsonb, jsonb, jsonb, text
) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-images',
  'profile-images',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;

create policy profile_images_published_optimized_read
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = 'optimized'
  and exists (
    select 1
    from public.published_saving_profiles
    where regexp_replace(
      ltrim(optimized_image_path, '/'),
      '^images/profiles/',
      ''
    ) = storage.objects.name
  )
);

create policy profile_images_admin_insert
on storage.objects
for insert
to authenticated
with check (
  (select public.is_admin())
  and bucket_id = 'profile-images'
  and (storage.foldername(name))[1] in ('original', 'optimized')
  and (storage.foldername(name))[2] ~ '^[AB]{4}$'
  and case lower(storage.extension(name))
    when 'png' then lower(metadata ->> 'mimetype') = 'image/png'
    when 'jpg' then lower(metadata ->> 'mimetype') = 'image/jpeg'
    when 'jpeg' then lower(metadata ->> 'mimetype') = 'image/jpeg'
    when 'webp' then lower(metadata ->> 'mimetype') = 'image/webp'
    else false
  end
  and case
    when coalesce(metadata ->> 'size', '') ~ '^[0-9]+$'
      then (metadata ->> 'size')::bigint between 1 and 10485760
    else false
  end
  and case
    when (storage.foldername(name))[1] = 'optimized'
      then lower(storage.extension(name)) = 'webp'
        and lower(metadata ->> 'mimetype') = 'image/webp'
    else true
  end
);

create policy profile_images_admin_update
on storage.objects
for update
to authenticated
using (
  (select public.is_admin())
  and bucket_id = 'profile-images'
  and (storage.foldername(name))[1] in ('original', 'optimized')
)
with check (
  (select public.is_admin())
  and bucket_id = 'profile-images'
  and (storage.foldername(name))[1] in ('original', 'optimized')
  and (storage.foldername(name))[2] ~ '^[AB]{4}$'
  and case lower(storage.extension(name))
    when 'png' then lower(metadata ->> 'mimetype') = 'image/png'
    when 'jpg' then lower(metadata ->> 'mimetype') = 'image/jpeg'
    when 'jpeg' then lower(metadata ->> 'mimetype') = 'image/jpeg'
    when 'webp' then lower(metadata ->> 'mimetype') = 'image/webp'
    else false
  end
  and case
    when coalesce(metadata ->> 'size', '') ~ '^[0-9]+$'
      then (metadata ->> 'size')::bigint between 1 and 10485760
    else false
  end
  and case
    when (storage.foldername(name))[1] = 'optimized'
      then lower(storage.extension(name)) = 'webp'
        and lower(metadata ->> 'mimetype') = 'image/webp'
    else true
  end
);

create policy profile_images_admin_delete
on storage.objects
for delete
to authenticated
using (
  (select public.is_admin())
  and bucket_id = 'profile-images'
  and (storage.foldername(name))[1] in ('original', 'optimized')
);
