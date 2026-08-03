begin;

create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, aud, role)
values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated');

insert into public.admin_profiles (user_id, active)
values ('00000000-0000-4000-8000-000000000002', true);

update public.test_settings
set allow_anonymous_results = true
where stable_key = 'default'
  and status = 'published';

insert into storage.objects (bucket_id, name, metadata)
values
  (
    'profile-images',
    'optimized/1.webp',
    '{"mimetype":"image/webp","size":1024}'::jsonb
  ),
  (
    'profile-images',
    'optimized/unreferenced.webp',
    '{"mimetype":"image/webp","size":1024}'::jsonb
  ),
  (
    'profile-images',
    'original/1.png',
    '{"mimetype":"image/png","size":1024}'::jsonb
  ),
  (
    'profile-images',
    'optimized/AAAA/valid.webp',
    '{"mimetype":"image/webp","size":1024}'::jsonb
  ),
  (
    'profile-images',
    'original/unreferenced.png',
    '{"mimetype":"image/png","size":1024}'::jsonb
  );

insert into public.saving_profiles (
  code, content_version, status, sort_order,
  name_zh_cn, name_en_gb, tagline_zh_cn, tagline_en_gb,
  description_zh_cn, description_en_gb,
  strengths_zh_cn, strengths_en_gb, challenges_zh_cn, challenges_en_gb,
  advice_zh_cn, advice_en_gb, image_alt_zh_cn, image_alt_en_gb,
  original_image_path, optimized_image_path
)
select
  code, 'v2', 'draft', sort_order,
  name_zh_cn, name_en_gb, tagline_zh_cn, tagline_en_gb,
  description_zh_cn, description_en_gb,
  strengths_zh_cn, strengths_en_gb, challenges_zh_cn, challenges_en_gb,
  advice_zh_cn, advice_en_gb, image_alt_zh_cn, image_alt_en_gb,
  original_image_path, optimized_image_path
from public.saving_profiles
where status = 'published';

set local role anon;

select lives_ok(
  $$ select * from public.published_saving_profiles $$,
  'anon reads published profiles'
);

select throws_ok(
  $$ insert into public.questions (stable_key) values ('forbidden') $$,
  '42501',
  null,
  'anon cannot write questions'
);

reset role;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
set local role authenticated;

select throws_ok(
  $$ insert into public.questions (stable_key) values ('non-admin-forbidden') $$,
  '42501',
  null,
  'authenticated non-admin cannot write drafts'
);

reset role;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
set local role authenticated;

select lives_ok(
  $$
    insert into public.questions (
      stable_key,
      display_order,
      text_zh_cn,
      text_en_gb,
      dimension,
      scoring_direction,
      question_version,
      status
    ) values (
      'policy-draft',
      901,
      '草稿',
      'Draft',
      'collection',
      'forward',
      'policy-test',
      'draft'
    )
  $$,
  'admin writes a draft'
);

select lives_ok(
  $$
    insert into public.questions (
      stable_key,
      display_order,
      text_zh_cn,
      text_en_gb,
      dimension,
      scoring_direction,
      question_version,
      status
    ) values (
      'policy-published',
      902,
      '已发布',
      'Published',
      'collection',
      'forward',
      'policy-test',
      'published'
    )
  $$,
  'admin publishes content'
);

reset role;
set local role anon;

select results_eq(
  $$
    select stable_key
    from public.published_questions
    where stable_key like 'policy-%'
    order by stable_key
  $$,
  array['policy-published']::text[],
  'public views filter out drafts'
);

reset role;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
set local role authenticated;

select throws_ok(
  $$
    insert into storage.objects (bucket_id, name, metadata)
    values (
      'profile-images',
      'original/AAAA/not-an-image.txt',
      '{"mimetype":"text/plain","size":128}'::jsonb
    )
  $$,
  '42501',
  null,
  'storage rejects invalid admin uploads'
);

select throws_ok(
  $$
    insert into storage.objects (bucket_id, name, metadata)
    values (
      'profile-images',
      'original/AAAA/mismatched.png',
      '{"mimetype":"image/jpeg","size":128}'::jsonb
    )
  $$,
  '42501',
  null,
  'storage rejects mismatched extension and MIME pairs'
);

select lives_ok(
  $$
    insert into storage.objects (bucket_id, name, metadata)
    values (
      'profile-images',
      'original/AAAA/valid.png',
      '{"mimetype":"image/png","size":128}'::jsonb
    )
  $$,
  'storage accepts a valid administrator original upload'
);

select throws_ok(
  $$ select public.publish_saving_profile_version('v2') $$,
  '23514',
  'Profile version must match the current published test settings version.',
  'profile publication rejects a version incompatible with published settings'
);

select lives_ok(
  $$
    select public.publish_saving_profile_version('v1')
    from (
      select public.set_saving_profile_draft_images(
        'AAAA', 'v1', 'original/AAAA/valid.png', 'optimized/AAAA/valid.webp'
      )
    ) prepared
  $$,
  'profile publication atomically accepts a complete settings-compatible version'
);

select results_eq(
  $$
    select actor_user_id::text || ':' || action
    from public.admin_content_audit
    where action = 'profile_version_published'
    order by created_at desc
    limit 1
  $$,
  array['00000000-0000-4000-8000-000000000002:profile_version_published']::text[],
  'profile publication audit attributes the authenticated administrator'
);

reset role;

set local role service_role;

select lives_ok(
  $$
    select public.submit_anonymous_result(
      true,
      '00000000-0000-4000-8000-000000000010',
      'v1',
      'v1',
      'v1',
      'zh-CN',
      '{"q1":1}'::jsonb,
      '{}'::jsonb,
      '{"collection":0,"organization":0,"retention":0,"revisiting":0}'::jsonb,
      'AAAA'
    )
  $$,
  'server RPC accepts a consented result for published versions'
);

select throws_ok(
  $$ select * from public.anonymous_results $$,
  '42501',
  null,
  'service role cannot read raw results directly'
);

select throws_ok(
  $$
    select public.submit_anonymous_result(
      false,
      '00000000-0000-4000-8000-000000000011',
      'v1', 'v1', 'v1', 'zh-CN',
      '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'AAAA'
    )
  $$,
  '42501',
  null,
  'server RPC rejects missing consent'
);

select throws_ok(
  $$
    select public.submit_anonymous_result(
      true,
      '00000000-0000-4000-8000-000000000012',
      'unknown', 'v1', 'v1', 'zh-CN',
      '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'AAAA'
    )
  $$,
  '42501',
  null,
  'server RPC rejects unpublished versions'
);

select throws_ok(
  $$
    select public.submit_anonymous_result(
      true,
      '00000000-0000-4000-8000-000000000013',
      'v1', 'v1', 'v1', 'en-US',
      '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'AAAA'
    )
  $$,
  '22023',
  null,
  'server RPC rejects an unsupported language'
);

select throws_ok(
  $$
    select public.submit_anonymous_result(
      true,
      '00000000-0000-4000-8000-000000000014',
      'v1', 'v1', 'v1', 'en-GB',
      '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'ABCD'
    )
  $$,
  '22023',
  null,
  'server RPC rejects an invalid result code'
);

reset role;

select results_eq(
  $$
    select count(*)
    from public.anonymous_results
    where anonymous_session_id = '00000000-0000-4000-8000-000000000010'
  $$,
  array[1::bigint],
  'server RPC persists one minimized anonymous result'
);

set local role anon;

select throws_ok(
  $$ select * from public.anonymous_results $$,
  '42501',
  null,
  'anon cannot read persisted raw results'
);

select results_eq(
  $$
    select name
    from storage.objects
    where bucket_id = 'profile-images'
      and name = 'optimized/AAAA/valid.webp'
  $$,
  array['optimized/AAAA/valid.webp']::text[],
  'anon reads a published profile optimized object'
);

select is_empty(
  $$
    select name
    from storage.objects
    where bucket_id = 'profile-images'
      and name = 'optimized/unreferenced.webp'
  $$,
  'anon cannot read an unreferenced optimized object'
);

select results_eq(
  $$
    select name
    from storage.objects
    where bucket_id = 'profile-images'
      and name = 'original/AAAA/valid.png'
  $$,
  array['original/AAAA/valid.png']::text[],
  'anon reads an exactly referenced published original profile object'
);

select is_empty(
  $$
    select name
    from storage.objects
    where bucket_id = 'profile-images'
      and name = 'original/unreferenced.png'
  $$,
  'anon cannot read an unreferenced original profile object'
);

reset role;

select * from finish();

rollback;
