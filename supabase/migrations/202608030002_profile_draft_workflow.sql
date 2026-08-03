create table public.admin_content_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null check (action in ('profile_draft_saved', 'profile_image_replaced', 'profile_version_published')),
  entity_type text not null check (entity_type = 'saving_profile'),
  entity_key text not null,
  content_version text not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index admin_content_audit_created_at_idx
  on public.admin_content_audit (created_at desc);
create index admin_content_audit_actor_idx
  on public.admin_content_audit (actor_user_id, created_at desc);

revoke all on public.admin_content_audit from public, anon, authenticated, service_role;
grant select on public.admin_content_audit to authenticated, service_role;

alter table public.admin_content_audit enable row level security;

create policy admin_content_audit_admin_select
on public.admin_content_audit
for select
to authenticated
using ((select public.is_admin()));

-- Profile mutations are RPC-only so published-set atomicity and audit attribution
-- cannot be bypassed through direct authenticated table updates.
revoke insert, update, delete on public.saving_profiles from authenticated;

alter table public.saving_profiles
  drop constraint if exists saving_profiles_code_content_version_key;

create unique index saving_profiles_one_draft_per_code_version
  on public.saving_profiles (code, content_version)
  where status = 'draft';

create function public.profile_text_array_within_limits(
  p_values text[],
  p_max_items integer,
  p_max_length integer
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(p_values) between 1 and p_max_items
    and not exists (
      select 1 from unnest(p_values) value
      where value is null or length(value) not between 1 and p_max_length
    );
$$;

-- Profile copy limits: names 120, taglines 240, descriptions 4,000,
-- advice 2,000, image alt text 300, and 1-8 list items of at most 500 chars.
alter table public.saving_profiles
  add constraint saving_profiles_copy_limits check (
    length(name_zh_cn) between 1 and 120
    and length(name_en_gb) between 1 and 120
    and length(tagline_zh_cn) between 1 and 240
    and length(tagline_en_gb) between 1 and 240
    and length(description_zh_cn) between 1 and 4000
    and length(description_en_gb) between 1 and 4000
    and length(advice_zh_cn) between 1 and 2000
    and length(advice_en_gb) between 1 and 2000
    and length(image_alt_zh_cn) between 1 and 300
    and length(image_alt_en_gb) between 1 and 300
    and public.profile_text_array_within_limits(strengths_zh_cn, 8, 500)
    and public.profile_text_array_within_limits(strengths_en_gb, 8, 500)
    and public.profile_text_array_within_limits(challenges_zh_cn, 8, 500)
    and public.profile_text_array_within_limits(challenges_en_gb, 8, 500)
  );

create policy profile_images_admin_read
on storage.objects
for select
to authenticated
using (
  (select public.is_admin())
  and bucket_id = 'profile-images'
  and (storage.foldername(name))[1] in ('original', 'optimized')
  and (storage.foldername(name))[2] ~ '^[AB]{4}$'
);

create policy profile_images_published_original_read
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = 'original'
  and exists (
    select 1
    from public.published_saving_profiles
    where regexp_replace(
      ltrim(original_image_path, '/'),
      '^images/profiles/',
      ''
    ) = storage.objects.name
  )
);

create function public.ensure_saving_profile_draft_version(p_content_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_count integer;
  published_count integer;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required.';
  end if;
  if p_content_version is null
     or btrim(p_content_version) = ''
     or length(p_content_version) > 80
     or p_content_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]*$' then
    raise exception using errcode = '22023', message = 'Invalid profile content version.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('saving-profile-draft:' || p_content_version, 0)
  );

  select count(*) into existing_count
  from public.saving_profiles
  where content_version = p_content_version
    and status = 'draft';

  if existing_count = 0 then
    select count(*) into published_count
    from public.saving_profiles
    where status = 'published';
    if published_count <> 16 then
      raise exception using
        errcode = '23514',
        message = 'A complete 16-profile published set is required to begin a draft version.';
    end if;

    insert into public.saving_profiles (
      code, content_version, status, sort_order,
      name_zh_cn, name_en_gb, tagline_zh_cn, tagline_en_gb,
      description_zh_cn, description_en_gb,
      strengths_zh_cn, strengths_en_gb, challenges_zh_cn, challenges_en_gb,
      advice_zh_cn, advice_en_gb, image_alt_zh_cn, image_alt_en_gb,
      original_image_path, optimized_image_path
    )
    select
      code, p_content_version, 'draft', sort_order,
      name_zh_cn, name_en_gb, tagline_zh_cn, tagline_en_gb,
      description_zh_cn, description_en_gb,
      strengths_zh_cn, strengths_en_gb, challenges_zh_cn, challenges_en_gb,
      advice_zh_cn, advice_en_gb, image_alt_zh_cn, image_alt_en_gb,
      original_image_path, optimized_image_path
    from public.saving_profiles
    where status = 'published';
  elsif existing_count <> 16 then
    raise exception using
      errcode = '23514',
      message = 'The requested profile draft version is incomplete or immutable.';
  end if;
end;
$$;

revoke all on function public.ensure_saving_profile_draft_version(text) from public;

create function public.save_saving_profile_draft(
  p_code text,
  p_content_version text,
  p_sort_order integer,
  p_name_zh_cn text,
  p_name_en_gb text,
  p_tagline_zh_cn text,
  p_tagline_en_gb text,
  p_description_zh_cn text,
  p_description_en_gb text,
  p_strengths_zh_cn text[],
  p_strengths_en_gb text[],
  p_challenges_zh_cn text[],
  p_challenges_en_gb text[],
  p_advice_zh_cn text,
  p_advice_en_gb text,
  p_image_alt_zh_cn text,
  p_image_alt_en_gb text,
  p_original_image_path text,
  p_optimized_image_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if p_code !~ '^[AB]{4}$'
     or p_sort_order not between 1 and 16
     or cardinality(p_strengths_zh_cn) < 1
     or cardinality(p_strengths_en_gb) < 1
     or cardinality(p_challenges_zh_cn) < 1
     or cardinality(p_challenges_en_gb) < 1
     or cardinality(p_strengths_zh_cn) > 8
     or cardinality(p_strengths_en_gb) > 8
     or cardinality(p_challenges_zh_cn) > 8
     or cardinality(p_challenges_en_gb) > 8
     or length(p_name_zh_cn) > 120
     or length(p_name_en_gb) > 120
     or length(p_tagline_zh_cn) > 240
     or length(p_tagline_en_gb) > 240
     or length(p_description_zh_cn) > 4000
     or length(p_description_en_gb) > 4000
     or length(p_advice_zh_cn) > 2000
     or length(p_advice_en_gb) > 2000
     or length(p_image_alt_zh_cn) > 300
     or length(p_image_alt_en_gb) > 300
     or exists (select 1 from unnest(array[
       p_name_zh_cn, p_name_en_gb, p_tagline_zh_cn, p_tagline_en_gb,
       p_description_zh_cn, p_description_en_gb, p_advice_zh_cn, p_advice_en_gb,
       p_image_alt_zh_cn, p_image_alt_en_gb, p_original_image_path, p_optimized_image_path
     ]) value where btrim(value) = '')
     or exists (select 1 from unnest(
       p_strengths_zh_cn || p_strengths_en_gb || p_challenges_zh_cn || p_challenges_en_gb
     ) value where btrim(value) = '' or length(value) > 500)
     or not (
       p_original_image_path ~ '^/images/profiles/original/[0-9]+\.(png|jpg|jpeg|webp)$'
       or p_original_image_path ~ ('^original/' || p_code || '/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$')
     )
     or not (
       p_optimized_image_path ~ '^/images/profiles/optimized/[0-9]+\.webp$'
       or p_optimized_image_path ~ ('^optimized/' || p_code || '/[a-zA-Z0-9_-]+\.webp$')
     ) then
    raise exception using errcode = '22023', message = 'Invalid profile draft payload.';
  end if;

  perform public.ensure_saving_profile_draft_version(p_content_version);

  update public.saving_profiles
  set
    sort_order = p_sort_order,
    name_zh_cn = btrim(p_name_zh_cn),
    name_en_gb = btrim(p_name_en_gb),
    tagline_zh_cn = btrim(p_tagline_zh_cn),
    tagline_en_gb = btrim(p_tagline_en_gb),
    description_zh_cn = btrim(p_description_zh_cn),
    description_en_gb = btrim(p_description_en_gb),
    strengths_zh_cn = p_strengths_zh_cn,
    strengths_en_gb = p_strengths_en_gb,
    challenges_zh_cn = p_challenges_zh_cn,
    challenges_en_gb = p_challenges_en_gb,
    advice_zh_cn = btrim(p_advice_zh_cn),
    advice_en_gb = btrim(p_advice_en_gb),
    image_alt_zh_cn = btrim(p_image_alt_zh_cn),
    image_alt_en_gb = btrim(p_image_alt_en_gb),
    original_image_path = btrim(p_original_image_path),
    optimized_image_path = btrim(p_optimized_image_path)
  where code = p_code
    and content_version = p_content_version
    and status = 'draft'
  returning id into saved_id;

  if saved_id is null then
    raise exception using errcode = 'P0002', message = 'Profile draft row was not found.';
  end if;

  insert into public.admin_content_audit (
    actor_user_id, actor_email, action, entity_type, entity_key, content_version
  ) values (
    auth.uid(), auth.jwt() ->> 'email', 'profile_draft_saved', 'saving_profile', p_code, p_content_version
  );
  return saved_id;
end;
$$;

create function public.set_saving_profile_draft_images(
  p_code text,
  p_content_version text,
  p_original_image_path text,
  p_optimized_image_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if p_code !~ '^[AB]{4}$'
     or p_original_image_path !~ ('^original/' || p_code || '/[a-zA-Z0-9_-]+\.(png|jpg|webp)$')
     or p_optimized_image_path !~ ('^optimized/' || p_code || '/[a-zA-Z0-9_-]+\.webp$') then
    raise exception using errcode = '22023', message = 'Invalid profile image paths.';
  end if;

  perform public.ensure_saving_profile_draft_version(p_content_version);
  update public.saving_profiles
  set original_image_path = p_original_image_path,
      optimized_image_path = p_optimized_image_path
  where code = p_code
    and content_version = p_content_version
    and status = 'draft'
  returning id into saved_id;
  if saved_id is null then
    raise exception using errcode = 'P0002', message = 'Profile draft row was not found.';
  end if;

  insert into public.admin_content_audit (
    actor_user_id, actor_email, action, entity_type, entity_key, content_version,
    metadata
  ) values (
    auth.uid(), auth.jwt() ->> 'email', 'profile_image_replaced', 'saving_profile', p_code,
    p_content_version,
    jsonb_build_object('original', p_original_image_path, 'optimized', p_optimized_image_path)
  );
  return saved_id;
end;
$$;

create function public.publish_saving_profile_version(p_content_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft_count integer;
  draft_code_count integer;
  draft_order_count integer;
  settings_count integer;
  current_test_version text;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(91328003);
  if p_content_version is null
     or btrim(p_content_version) = ''
     or length(p_content_version) > 80
     or p_content_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]*$' then
    raise exception using errcode = '22023', message = 'Invalid profile content version.';
  end if;

  lock table public.test_settings in share mode;
  select count(*), min(test_version)
  into settings_count, current_test_version
  from public.test_settings
  where status = 'published';
  if settings_count <> 1 or current_test_version is distinct from p_content_version then
    raise exception using
      errcode = '23514',
      message = 'Profile version must match the current published test settings version.';
  end if;

  select count(*), count(distinct code), count(distinct sort_order)
  into draft_count, draft_code_count, draft_order_count
  from public.saving_profiles
  where content_version = p_content_version
    and status = 'draft';

  if draft_count <> 16
     or draft_code_count <> 16
     or draft_order_count <> 16
     or exists (
       select expected.code
       from (values
         ('AAAA'), ('AAAB'), ('AABA'), ('AABB'),
         ('ABAA'), ('ABAB'), ('ABBA'), ('ABBB'),
         ('BAAA'), ('BAAB'), ('BABA'), ('BABB'),
         ('BBAA'), ('BBAB'), ('BBBA'), ('BBBB')
       ) expected(code)
       where not exists (
         select 1 from public.saving_profiles profile
         where profile.content_version = p_content_version
           and profile.status = 'draft'
           and profile.code = expected.code
       )
     ) then
    raise exception using
      errcode = '23514',
      message = 'Publication requires exactly one complete 16-profile draft version.';
  end if;

  update public.saving_profiles
  set status = 'archived'
  where status = 'published';

  update public.saving_profiles
  set status = 'published', published_at = now()
  where content_version = p_content_version
    and status = 'draft';

  insert into public.admin_content_audit (
    actor_user_id, actor_email, action, entity_type, entity_key, content_version,
    metadata
  ) values (
    auth.uid(), auth.jwt() ->> 'email', 'profile_version_published', 'saving_profile', '*',
    p_content_version, jsonb_build_object('profile_count', 16)
  );
end;
$$;

revoke all on function public.save_saving_profile_draft(
  text, text, integer, text, text, text, text, text, text,
  text[], text[], text[], text[], text, text, text, text, text, text
) from public;
revoke all on function public.set_saving_profile_draft_images(text, text, text, text) from public;
revoke all on function public.publish_saving_profile_version(text) from public;

grant execute on function public.save_saving_profile_draft(
  text, text, integer, text, text, text, text, text, text,
  text[], text[], text[], text[], text, text, text, text, text, text
) to authenticated;
grant execute on function public.set_saving_profile_draft_images(text, text, text, text) to authenticated;
grant execute on function public.publish_saving_profile_version(text) to authenticated;
