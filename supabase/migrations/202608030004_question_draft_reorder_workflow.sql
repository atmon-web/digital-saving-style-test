-- Drafts may be incomplete for publication while retaining the immutable scoring
-- identity of q1..q24. Publication independently rechecks the result-safe set.

create or replace function public.save_assessment_question_draft(
  p_question_version text,
  p_questions jsonb,
  p_follow_ups jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required.';
  end if;
  if p_question_version is null
     or p_question_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$'
     or pg_catalog.jsonb_typeof(p_questions) is distinct from 'array'
     or pg_catalog.jsonb_typeof(p_follow_ups) is distinct from 'array'
     or jsonb_array_length(p_questions) <> 24
     or jsonb_array_length(p_follow_ups) <> 4 then
    raise exception using errcode = '22023', message = 'A complete question draft row set is required.';
  end if;
  if exists (
    select 1 from public.questions
    where status = 'published' and question_version = p_question_version
  ) then
    raise exception using errcode = '23514', message = 'Question changes require a new question version.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('assessment-question-draft:' || p_question_version, 0)
  );

  if exists (
    with expected(stable_key, dimension, scoring_direction) as (values
      ('q1', 'collection', 'reverse'), ('q2', 'revisiting', 'forward'),
      ('q3', 'organization', 'reverse'), ('q4', 'retention', 'forward'),
      ('q5', 'collection', 'forward'), ('q6', 'revisiting', 'reverse'),
      ('q7', 'organization', 'forward'), ('q8', 'retention', 'reverse'),
      ('q9', 'collection', 'reverse'), ('q10', 'revisiting', 'forward'),
      ('q11', 'organization', 'reverse'), ('q12', 'retention', 'forward'),
      ('q13', 'collection', 'forward'), ('q14', 'revisiting', 'reverse'),
      ('q15', 'organization', 'forward'), ('q16', 'retention', 'reverse'),
      ('q17', 'collection', 'reverse'), ('q18', 'revisiting', 'forward'),
      ('q19', 'organization', 'reverse'), ('q20', 'retention', 'forward'),
      ('q21', 'collection', 'forward'), ('q22', 'revisiting', 'reverse'),
      ('q23', 'organization', 'forward'), ('q24', 'retention', 'reverse')
    ), incoming as (
      select * from pg_catalog.jsonb_to_recordset(p_questions) as item(
        stable_key text, display_order integer, text_zh_cn text, text_en_gb text,
        dimension text, scoring_direction text, active boolean
      )
    )
    select 1 from expected
    left join incoming using (stable_key)
    where incoming.stable_key is null
       or incoming.dimension <> expected.dimension
       or incoming.scoring_direction <> expected.scoring_direction
       or incoming.active is null
       or length(btrim(incoming.text_zh_cn)) not between 1 and 1000
       or length(btrim(incoming.text_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'The fixed q1 through q24 scoring identities are invalid.';
  end if;
  if (select count(distinct display_order) from pg_catalog.jsonb_to_recordset(p_questions)
      as item(display_order integer)) <> 24
     or exists (
       select 1 from pg_catalog.jsonb_to_recordset(p_questions)
       as item(display_order integer) where display_order not between 1 and 24
     ) then
    raise exception using errcode = '23514', message = 'Question display order must be a permutation from 1 through 24.';
  end if;

  if exists (
    with expected(stable_key, dimension) as (values
      ('follow-up-collection', 'collection'),
      ('follow-up-organization', 'organization'),
      ('follow-up-retention', 'retention'),
      ('follow-up-revisiting', 'revisiting')
    ), incoming as (
      select * from pg_catalog.jsonb_to_recordset(p_follow_ups) as item(
        stable_key text, dimension text, prompt_zh_cn text, prompt_en_gb text,
        option_a_zh_cn text, option_a_en_gb text, option_b_zh_cn text,
        option_b_en_gb text, active boolean
      )
    )
    select 1 from expected left join incoming using (stable_key)
    where incoming.stable_key is null
       or incoming.dimension <> expected.dimension
       or incoming.active is null
       or length(btrim(incoming.prompt_zh_cn)) not between 1 and 1000
       or length(btrim(incoming.prompt_en_gb)) not between 1 and 1000
       or length(btrim(incoming.option_a_zh_cn)) not between 1 and 1000
       or length(btrim(incoming.option_a_en_gb)) not between 1 and 1000
       or length(btrim(incoming.option_b_zh_cn)) not between 1 and 1000
       or length(btrim(incoming.option_b_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'Exactly one complete follow-up row per dimension is required.';
  end if;

  delete from public.questions where status = 'draft' and question_version = p_question_version;
  delete from public.follow_up_questions where status = 'draft' and question_version = p_question_version;

  insert into public.questions (
    stable_key, display_order, text_zh_cn, text_en_gb, dimension,
    scoring_direction, active, question_version, status
  ) select stable_key, display_order, btrim(text_zh_cn), btrim(text_en_gb),
      dimension::public.content_dimension, scoring_direction::public.scoring_direction,
      active, p_question_version, 'draft'
    from pg_catalog.jsonb_to_recordset(p_questions) as item(
      stable_key text, display_order integer, text_zh_cn text, text_en_gb text,
      dimension text, scoring_direction text, active boolean
    );

  insert into public.follow_up_questions (
    stable_key, dimension, prompt_zh_cn, prompt_en_gb, option_a_zh_cn,
    option_a_en_gb, option_b_zh_cn, option_b_en_gb, active, question_version, status
  ) select stable_key, dimension::public.content_dimension, btrim(prompt_zh_cn),
      btrim(prompt_en_gb), btrim(option_a_zh_cn), btrim(option_a_en_gb),
      btrim(option_b_zh_cn), btrim(option_b_en_gb), active, p_question_version, 'draft'
    from pg_catalog.jsonb_to_recordset(p_follow_ups) as item(
      stable_key text, dimension text, prompt_zh_cn text, prompt_en_gb text,
      option_a_zh_cn text, option_a_en_gb text, option_b_zh_cn text,
      option_b_en_gb text, active boolean
    );

  insert into public.admin_content_audit (
    actor_user_id, actor_email, action, entity_type, entity_key, content_version, metadata
  ) values (
    auth.uid(), auth.jwt() ->> 'email', 'question_draft_saved', 'assessment_questions',
    '*', p_question_version, jsonb_build_object('question_count', 24, 'follow_up_count', 4)
  );
end;
$$;

create or replace function public.publish_assessment_version(
  p_test_version text,
  p_question_version text,
  p_scoring_version text,
  p_acknowledge_scoring_change boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft_settings public.test_settings%rowtype;
  current_settings public.test_settings%rowtype;
  target_question_status public.content_status;
  question_count integer;
  follow_up_count integer;
  profile_count integer;
  scoring_changed boolean;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required.';
  end if;
  if p_test_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$'
     or p_question_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$'
     or p_scoring_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$' then
    raise exception using errcode = '22023', message = 'Invalid publication versions.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(91328003);
  lock table public.questions, public.follow_up_questions, public.test_settings, public.saving_profiles in share row exclusive mode;

  select * into strict draft_settings from public.test_settings
  where status = 'draft' and test_version = p_test_version;
  select * into strict current_settings from public.test_settings where status = 'published';
  if draft_settings.question_version <> p_question_version
     or draft_settings.scoring_version <> p_scoring_version then
    raise exception using errcode = '23514', message = 'Publication versions do not match the settings draft.';
  end if;
  if draft_settings.stable_key <> 'default'
     or draft_settings.a_threshold not between 1 and 5
     or draft_settings.b_threshold not between 1 and 5
     or draft_settings.a_threshold >= draft_settings.b_threshold
     or draft_settings.default_language not in ('zh-CN', 'en-GB')
     or length(btrim(draft_settings.home_title_zh_cn)) not between 1 and 500
     or length(btrim(draft_settings.home_title_en_gb)) not between 1 and 500
     or length(btrim(draft_settings.home_description_zh_cn)) not between 1 and 2000
     or length(btrim(draft_settings.home_description_en_gb)) not between 1 and 2000
     or length(btrim(draft_settings.disclaimer_zh_cn)) not between 1 and 1000
     or length(btrim(draft_settings.disclaimer_en_gb)) not between 1 and 1000
     or length(btrim(draft_settings.result_card_site_name_zh_cn)) not between 1 and 200
     or length(btrim(draft_settings.result_card_site_name_en_gb)) not between 1 and 200 then
    raise exception using errcode = '23514', message = 'The publication settings draft is invalid.';
  end if;
  scoring_changed := draft_settings.a_threshold is distinct from current_settings.a_threshold
    or draft_settings.b_threshold is distinct from current_settings.b_threshold
    or draft_settings.dynamic_follow_up_enabled is distinct from current_settings.dynamic_follow_up_enabled;
  if scoring_changed and (
    p_acknowledge_scoring_change is distinct from true
    or p_scoring_version = current_settings.scoring_version
  ) then
    raise exception using errcode = '23514', message = 'Scoring changes require acknowledgement and a new scoring version.';
  end if;
  if not scoring_changed and p_scoring_version <> current_settings.scoring_version then
    raise exception using errcode = '23514', message = 'An unchanged scoring model must retain the published scoring version.';
  end if;
  if (scoring_changed or p_question_version <> current_settings.question_version)
     and p_test_version = current_settings.test_version then
    raise exception using errcode = '23514', message = 'Question or scoring changes require a new test version.';
  end if;
  if draft_settings.dynamic_follow_up_enabled is false and exists (
    select 1 from pg_catalog.generate_series(6, 30) attainable(total)
    where attainable.total / 6.0 > draft_settings.a_threshold
      and attainable.total / 6.0 < draft_settings.b_threshold
  ) then
    raise exception using errcode = '23514', message = 'Publication would leave an attainable average without a tie-break.';
  end if;

  target_question_status := case when p_question_version = current_settings.question_version
    then 'published'::public.content_status else 'draft'::public.content_status end;
  select count(*) into question_count from public.questions
  where question_version = p_question_version and status = target_question_status;
  select count(*) into follow_up_count from public.follow_up_questions
  where question_version = p_question_version and status = target_question_status;
  if question_count <> 24 or follow_up_count <> 4 then
    raise exception using errcode = '23514', message = 'Publication requires complete question and follow-up versions.';
  end if;

  if exists (
    with expected(stable_key, dimension, scoring_direction) as (values
      ('q1', 'collection', 'reverse'), ('q2', 'revisiting', 'forward'),
      ('q3', 'organization', 'reverse'), ('q4', 'retention', 'forward'),
      ('q5', 'collection', 'forward'), ('q6', 'revisiting', 'reverse'),
      ('q7', 'organization', 'forward'), ('q8', 'retention', 'reverse'),
      ('q9', 'collection', 'reverse'), ('q10', 'revisiting', 'forward'),
      ('q11', 'organization', 'reverse'), ('q12', 'retention', 'forward'),
      ('q13', 'collection', 'forward'), ('q14', 'revisiting', 'reverse'),
      ('q15', 'organization', 'forward'), ('q16', 'retention', 'reverse'),
      ('q17', 'collection', 'reverse'), ('q18', 'revisiting', 'forward'),
      ('q19', 'organization', 'reverse'), ('q20', 'retention', 'forward'),
      ('q21', 'collection', 'forward'), ('q22', 'revisiting', 'reverse'),
      ('q23', 'organization', 'forward'), ('q24', 'retention', 'reverse')
    ), target as (
      select * from public.questions
      where question_version = p_question_version and status = target_question_status
    )
    select 1 from expected left join target using (stable_key)
    where target.id is null
       or target.dimension::text <> expected.dimension
       or target.scoring_direction::text <> expected.scoring_direction
       or length(btrim(target.text_zh_cn)) not between 1 and 1000
       or length(btrim(target.text_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'The publication question instrument is not canonical.';
  end if;
  if (select count(distinct display_order) from public.questions
      where question_version = p_question_version and status = target_question_status) <> 24
     or exists (
       select 1 from public.questions
       where question_version = p_question_version and status = target_question_status
         and display_order not between 1 and 24
     ) then
    raise exception using errcode = '23514', message = 'Question display order must be a permutation from 1 through 24.';
  end if;
  if exists (
    select 1 from public.questions
    where question_version = p_question_version and status = target_question_status
    group by dimension
    having count(*) filter (where active) <> 6
  ) then
    raise exception using errcode = '23514', message = 'Each dimension requires six active questions for publication.';
  end if;

  if exists (
    with expected(stable_key, dimension) as (values
      ('follow-up-collection', 'collection'),
      ('follow-up-organization', 'organization'),
      ('follow-up-retention', 'retention'),
      ('follow-up-revisiting', 'revisiting')
    ), target as (
      select * from public.follow_up_questions
      where question_version = p_question_version and status = target_question_status
    )
    select 1 from expected left join target using (stable_key)
    where target.id is null
       or target.dimension::text <> expected.dimension
       or length(btrim(target.prompt_zh_cn)) not between 1 and 1000
       or length(btrim(target.prompt_en_gb)) not between 1 and 1000
       or length(btrim(target.option_a_zh_cn)) not between 1 and 1000
       or length(btrim(target.option_a_en_gb)) not between 1 and 1000
       or length(btrim(target.option_b_zh_cn)) not between 1 and 1000
       or length(btrim(target.option_b_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'The publication follow-ups are not canonical.';
  end if;
  if (select count(*) filter (where active) from public.follow_up_questions
      where question_version = p_question_version and status = target_question_status) <> 4 then
    raise exception using errcode = '23514', message = 'Exactly four complete active follow-ups are required for publication.';
  end if;

  select count(*) into profile_count from public.saving_profiles
  where status = 'draft' and content_version = p_test_version;
  if profile_count <> 16 or exists (
    select 1 from public.saving_profiles
    where status = 'draft' and content_version = p_test_version
    group by content_version having count(distinct code) <> 16 or count(distinct sort_order) <> 16
  ) then
    raise exception using errcode = '23514', message = 'The compatible profile version is incomplete.';
  end if;
  if exists (
    with expected(code) as (values
      ('AAAA'), ('AAAB'), ('AABA'), ('AABB'), ('ABAA'), ('ABAB'), ('ABBA'), ('ABBB'),
      ('BAAA'), ('BAAB'), ('BABA'), ('BABB'), ('BBAA'), ('BBAB'), ('BBBA'), ('BBBB')
    )
    select 1 from expected left join public.saving_profiles profile
      on profile.code = expected.code
     and profile.status = 'draft'
     and profile.content_version = p_test_version
    where profile.id is null
  ) then
    raise exception using errcode = '23514', message = 'All sixteen canonical profiles are required.';
  end if;

  if p_question_version <> current_settings.question_version then
    update public.questions set status = 'archived' where status = 'published';
    update public.follow_up_questions set status = 'archived' where status = 'published';
    update public.questions set status = 'published', published_at = now()
      where status = 'draft' and question_version = p_question_version;
    update public.follow_up_questions set status = 'published', published_at = now()
      where status = 'draft' and question_version = p_question_version;
  end if;
  update public.test_settings set status = 'archived' where status = 'published';
  update public.test_settings set status = 'published', published_at = now()
    where status = 'draft' and test_version = p_test_version;
  update public.saving_profiles set status = 'archived' where status = 'published';
  update public.saving_profiles set status = 'published', published_at = now()
    where status = 'draft' and content_version = p_test_version;

  insert into public.admin_content_audit (
    actor_user_id, actor_email, action, entity_type, entity_key, content_version, metadata
  ) values (
    auth.uid(), auth.jwt() ->> 'email', 'assessment_version_published',
    'assessment_version', '*', p_test_version,
    jsonb_build_object(
      'question_version', p_question_version,
      'scoring_version', p_scoring_version,
      'question_count', 24,
      'follow_up_count', 4,
      'profile_count', 16
    )
  );
end;
$$;

revoke all on function public.save_assessment_question_draft(text, jsonb, jsonb) from public;
revoke all on function public.publish_assessment_version(text, text, text, boolean) from public;
grant execute on function public.save_assessment_question_draft(text, jsonb, jsonb) to authenticated;
grant execute on function public.publish_assessment_version(text, text, text, boolean) to authenticated;
