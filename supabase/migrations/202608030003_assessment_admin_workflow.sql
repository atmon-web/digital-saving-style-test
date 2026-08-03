-- Assessment content mutations are RPC-only. Each RPC validates the complete
-- payload again inside PostgreSQL so browser validation can never weaken the
-- fixed scoring instrument or expose a partially published public version.

alter table public.admin_content_audit
  drop constraint if exists admin_content_audit_action_check,
  drop constraint if exists admin_content_audit_entity_type_check;

alter table public.admin_content_audit
  add constraint admin_content_audit_action_check check (action in (
    'profile_draft_saved', 'profile_image_replaced', 'profile_version_published',
    'question_draft_saved', 'settings_draft_saved', 'assessment_version_published'
  )),
  add constraint admin_content_audit_entity_type_check check (entity_type in (
    'saving_profile', 'assessment_questions', 'test_settings', 'assessment_version'
  ));

revoke insert, update, delete on public.questions from authenticated;
revoke insert, update, delete on public.follow_up_questions from authenticated;
revoke insert, update, delete on public.test_settings from authenticated;

alter table public.questions
  drop constraint if exists questions_stable_key_question_version_key;
alter table public.follow_up_questions
  drop constraint if exists follow_up_questions_stable_key_question_version_key;
alter table public.test_settings
  drop constraint if exists test_settings_stable_key_test_version_key;

create unique index questions_one_draft_per_key_version
  on public.questions (stable_key, question_version) where status = 'draft';
create unique index follow_ups_one_draft_per_key_version
  on public.follow_up_questions (stable_key, question_version) where status = 'draft';
create unique index settings_one_draft_per_key_version
  on public.test_settings (stable_key, test_version) where status = 'draft';

update public.test_settings
set home_title_zh_cn = coalesce(nullif(btrim(home_title_zh_cn), ''), '你如何与保存下来的数字内容相处？'),
    home_title_en_gb = coalesce(nullif(btrim(home_title_en_gb), ''), 'How do you relate to the digital things you save?'),
    home_description_zh_cn = coalesce(nullif(btrim(home_description_zh_cn), ''), '用 24 个轻松的问题探索你的数字保存习惯。'),
    home_description_en_gb = coalesce(nullif(btrim(home_description_en_gb), ''), 'Twenty-four gentle questions explore your digital saving habits.'),
    disclaimer_zh_cn = coalesce(nullif(btrim(disclaimer_zh_cn), ''), '这不是医学或心理诊断。'),
    disclaimer_en_gb = coalesce(nullif(btrim(disclaimer_en_gb), ''), 'This is not a medical or psychological diagnosis.'),
    result_card_site_name_zh_cn = coalesce(nullif(btrim(result_card_site_name_zh_cn), ''), '数字保存模式测试'),
    result_card_site_name_en_gb = coalesce(nullif(btrim(result_card_site_name_en_gb), ''), 'Digital Saving Style Test');

alter table public.test_settings
  alter column home_title_zh_cn set not null,
  alter column home_title_en_gb set not null,
  alter column home_description_zh_cn set not null,
  alter column home_description_en_gb set not null,
  alter column disclaimer_zh_cn set not null,
  alter column disclaimer_en_gb set not null,
  alter column result_card_site_name_zh_cn set not null,
  alter column result_card_site_name_en_gb set not null,
  add constraint test_settings_copy_limits check (
    length(home_title_zh_cn) between 1 and 500
    and length(home_title_en_gb) between 1 and 500
    and length(home_description_zh_cn) between 1 and 2000
    and length(home_description_en_gb) between 1 and 2000
    and length(disclaimer_zh_cn) between 1 and 1000
    and length(disclaimer_en_gb) between 1 and 1000
    and length(result_card_site_name_zh_cn) between 1 and 200
    and length(result_card_site_name_en_gb) between 1 and 200
  );

create function public.save_assessment_question_draft(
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
    raise exception using errcode = '22023', message = 'A complete question draft is required.';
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
    with expected(stable_key, display_order, dimension, scoring_direction) as (values
      ('q1', 1, 'collection', 'reverse'), ('q2', 2, 'revisiting', 'forward'),
      ('q3', 3, 'organization', 'reverse'), ('q4', 4, 'retention', 'forward'),
      ('q5', 5, 'collection', 'forward'), ('q6', 6, 'revisiting', 'reverse'),
      ('q7', 7, 'organization', 'forward'), ('q8', 8, 'retention', 'reverse'),
      ('q9', 9, 'collection', 'reverse'), ('q10', 10, 'revisiting', 'forward'),
      ('q11', 11, 'organization', 'reverse'), ('q12', 12, 'retention', 'forward'),
      ('q13', 13, 'collection', 'forward'), ('q14', 14, 'revisiting', 'reverse'),
      ('q15', 15, 'organization', 'forward'), ('q16', 16, 'retention', 'reverse'),
      ('q17', 17, 'collection', 'reverse'), ('q18', 18, 'revisiting', 'forward'),
      ('q19', 19, 'organization', 'reverse'), ('q20', 20, 'retention', 'forward'),
      ('q21', 21, 'collection', 'forward'), ('q22', 22, 'revisiting', 'reverse'),
      ('q23', 23, 'organization', 'forward'), ('q24', 24, 'retention', 'reverse')
    ), incoming as (
      select * from pg_catalog.jsonb_to_recordset(p_questions) as item(
        stable_key text, display_order integer, text_zh_cn text, text_en_gb text,
        dimension text, scoring_direction text, active boolean
      )
    )
    select 1 from expected
    left join incoming using (stable_key)
    where incoming.stable_key is null
       or incoming.display_order <> expected.display_order
       or incoming.dimension <> expected.dimension
       or incoming.scoring_direction <> expected.scoring_direction
       or incoming.active is distinct from true
       or length(btrim(incoming.text_zh_cn)) not between 1 and 1000
       or length(btrim(incoming.text_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'The fixed q1 through q24 scoring instrument is invalid.';
  end if;

  if (select count(distinct dimension) from pg_catalog.jsonb_to_recordset(p_questions)
      as item(dimension text)) <> 4
     or exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_questions) as item(dimension text, active boolean)
    group by dimension
    having count(*) <> 6 or count(*) filter (where active) <> 6
  ) then
    raise exception using errcode = '23514', message = 'Each dimension requires six active questions.';
  end if;

  if (select count(*) filter (where active) from pg_catalog.jsonb_to_recordset(p_follow_ups)
      as item(active boolean)) <> 4
     or exists (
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
          or incoming.active is distinct from true
          or length(btrim(incoming.prompt_zh_cn)) not between 1 and 1000
          or length(btrim(incoming.prompt_en_gb)) not between 1 and 1000
          or length(btrim(incoming.option_a_zh_cn)) not between 1 and 1000
          or length(btrim(incoming.option_a_en_gb)) not between 1 and 1000
          or length(btrim(incoming.option_b_zh_cn)) not between 1 and 1000
          or length(btrim(incoming.option_b_en_gb)) not between 1 and 1000
     ) then
    raise exception using errcode = '23514', message = 'Exactly four complete active follow-ups are required.';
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

create function public.save_assessment_settings_draft(
  p_test_version text,
  p_question_version text,
  p_scoring_version text,
  p_home_title_zh_cn text,
  p_home_title_en_gb text,
  p_home_description_zh_cn text,
  p_home_description_en_gb text,
  p_disclaimer_zh_cn text,
  p_disclaimer_en_gb text,
  p_result_card_site_name_zh_cn text,
  p_result_card_site_name_en_gb text,
  p_a_threshold numeric,
  p_b_threshold numeric,
  p_dynamic_follow_up_enabled boolean,
  p_allow_anonymous_results boolean,
  p_maintenance_mode boolean,
  p_default_language text,
  p_acknowledge_scoring_change boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_settings public.test_settings%rowtype;
  scoring_changed boolean;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required.';
  end if;
  if p_test_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$'
     or p_question_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$'
     or p_scoring_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$'
     or p_default_language not in ('zh-CN', 'en-GB')
     or p_a_threshold not between 1 and 5
     or p_b_threshold not between 1 and 5
     or p_a_threshold >= p_b_threshold
     or length(btrim(p_home_title_zh_cn)) not between 1 and 500
     or length(btrim(p_home_title_en_gb)) not between 1 and 500
     or length(btrim(p_home_description_zh_cn)) not between 1 and 2000
     or length(btrim(p_home_description_en_gb)) not between 1 and 2000
     or length(btrim(p_disclaimer_zh_cn)) not between 1 and 1000
     or length(btrim(p_disclaimer_en_gb)) not between 1 and 1000
     or length(btrim(p_result_card_site_name_zh_cn)) not between 1 and 200
     or length(btrim(p_result_card_site_name_en_gb)) not between 1 and 200 then
    raise exception using errcode = '22023', message = 'Invalid settings draft payload.';
  end if;
  if p_dynamic_follow_up_enabled is false and exists (
    select 1 from pg_catalog.generate_series(6, 30) attainable(total)
    where attainable.total / 6.0 > p_a_threshold
      and attainable.total / 6.0 < p_b_threshold
  ) then
    raise exception using errcode = '23514', message = 'Disabled follow-ups would leave an attainable average ambiguous.';
  end if;
  if not exists (
    select 1 from public.questions
    where question_version = p_question_version and status in ('draft', 'published')
    group by question_version, status having count(*) = 24
  ) or not exists (
    select 1 from public.follow_up_questions
    where question_version = p_question_version and status in ('draft', 'published')
    group by question_version, status having count(*) = 4
  ) then
    raise exception using errcode = '23514', message = 'Settings must reference a complete question version.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('assessment-settings-draft:' || p_test_version, 0)
  );
  select * into strict current_settings from public.test_settings where status = 'published';
  scoring_changed := p_a_threshold is distinct from current_settings.a_threshold
    or p_b_threshold is distinct from current_settings.b_threshold
    or p_dynamic_follow_up_enabled is distinct from current_settings.dynamic_follow_up_enabled;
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
  delete from public.test_settings where status = 'draft' and test_version = p_test_version;
  insert into public.test_settings (
    stable_key, home_title_zh_cn, home_title_en_gb, home_description_zh_cn,
    home_description_en_gb, disclaimer_zh_cn, disclaimer_en_gb,
    result_card_site_name_zh_cn, result_card_site_name_en_gb,
    a_threshold, b_threshold, dynamic_follow_up_enabled, allow_anonymous_results,
    maintenance_mode, default_language, test_version, question_version,
    scoring_version, status
  ) values (
    'default', btrim(p_home_title_zh_cn), btrim(p_home_title_en_gb),
    btrim(p_home_description_zh_cn), btrim(p_home_description_en_gb),
    btrim(p_disclaimer_zh_cn), btrim(p_disclaimer_en_gb),
    btrim(p_result_card_site_name_zh_cn), btrim(p_result_card_site_name_en_gb),
    p_a_threshold, p_b_threshold, p_dynamic_follow_up_enabled,
    p_allow_anonymous_results, p_maintenance_mode, p_default_language,
    p_test_version, p_question_version, p_scoring_version, 'draft'
  );
  insert into public.admin_content_audit (
    actor_user_id, actor_email, action, entity_type, entity_key, content_version, metadata
  ) values (
    auth.uid(), auth.jwt() ->> 'email', 'settings_draft_saved', 'test_settings',
    'default', p_test_version,
    jsonb_build_object('question_version', p_question_version, 'scoring_version', p_scoring_version)
  );
end;
$$;

create function public.publish_assessment_version(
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

  select count(*) into question_count from public.questions
  where question_version = p_question_version
    and status = case when p_question_version = current_settings.question_version
      then 'published'::public.content_status else 'draft'::public.content_status end;
  select count(*) into follow_up_count from public.follow_up_questions
  where question_version = p_question_version
    and status = case when p_question_version = current_settings.question_version
      then 'published'::public.content_status else 'draft'::public.content_status end;
  if question_count <> 24 or follow_up_count <> 4 then
    raise exception using errcode = '23514', message = 'Publication requires complete question and follow-up versions.';
  end if;
  if exists (
    with expected(stable_key, display_order, dimension, scoring_direction) as (values
      ('q1', 1, 'collection', 'reverse'), ('q2', 2, 'revisiting', 'forward'),
      ('q3', 3, 'organization', 'reverse'), ('q4', 4, 'retention', 'forward'),
      ('q5', 5, 'collection', 'forward'), ('q6', 6, 'revisiting', 'reverse'),
      ('q7', 7, 'organization', 'forward'), ('q8', 8, 'retention', 'reverse'),
      ('q9', 9, 'collection', 'reverse'), ('q10', 10, 'revisiting', 'forward'),
      ('q11', 11, 'organization', 'reverse'), ('q12', 12, 'retention', 'forward'),
      ('q13', 13, 'collection', 'forward'), ('q14', 14, 'revisiting', 'reverse'),
      ('q15', 15, 'organization', 'forward'), ('q16', 16, 'retention', 'reverse'),
      ('q17', 17, 'collection', 'reverse'), ('q18', 18, 'revisiting', 'forward'),
      ('q19', 19, 'organization', 'reverse'), ('q20', 20, 'retention', 'forward'),
      ('q21', 21, 'collection', 'forward'), ('q22', 22, 'revisiting', 'reverse'),
      ('q23', 23, 'organization', 'forward'), ('q24', 24, 'retention', 'reverse')
    ), target as (
      select * from public.questions
      where question_version = p_question_version
        and status = case when p_question_version = current_settings.question_version
          then 'published'::public.content_status else 'draft'::public.content_status end
    )
    select 1 from expected left join target using (stable_key)
    where target.id is null
       or target.display_order <> expected.display_order
       or target.dimension::text <> expected.dimension
       or target.scoring_direction::text <> expected.scoring_direction
       or target.active is distinct from true
       or length(btrim(target.text_zh_cn)) not between 1 and 1000
       or length(btrim(target.text_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'The publication question instrument is not canonical.';
  end if;
  if exists (
    with expected(stable_key, dimension) as (values
      ('follow-up-collection', 'collection'),
      ('follow-up-organization', 'organization'),
      ('follow-up-retention', 'retention'),
      ('follow-up-revisiting', 'revisiting')
    ), target as (
      select * from public.follow_up_questions
      where question_version = p_question_version
        and status = case when p_question_version = current_settings.question_version
          then 'published'::public.content_status else 'draft'::public.content_status end
    )
    select 1 from expected left join target using (stable_key)
    where target.id is null
       or target.dimension::text <> expected.dimension
       or target.active is distinct from true
       or length(btrim(target.prompt_zh_cn)) not between 1 and 1000
       or length(btrim(target.prompt_en_gb)) not between 1 and 1000
       or length(btrim(target.option_a_zh_cn)) not between 1 and 1000
       or length(btrim(target.option_a_en_gb)) not between 1 and 1000
       or length(btrim(target.option_b_zh_cn)) not between 1 and 1000
       or length(btrim(target.option_b_en_gb)) not between 1 and 1000
  ) then
    raise exception using errcode = '23514', message = 'The publication follow-ups are not canonical.';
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
revoke all on function public.save_assessment_settings_draft(
  text, text, text, text, text, text, text, text, text, text, text,
  numeric, numeric, boolean, boolean, boolean, text, boolean
) from public;
revoke all on function public.publish_assessment_version(text, text, text, boolean) from public;

grant execute on function public.save_assessment_question_draft(text, jsonb, jsonb) to authenticated;
grant execute on function public.save_assessment_settings_draft(
  text, text, text, text, text, text, text, text, text, text, text,
  numeric, numeric, boolean, boolean, boolean, text, boolean
) to authenticated;
grant execute on function public.publish_assessment_version(text, text, text, boolean) to authenticated;
