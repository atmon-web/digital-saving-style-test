begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, aud, role)
values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated');

insert into public.admin_profiles (user_id, active)
values ('00000000-0000-4000-8000-000000000002', true);

set local role anon;

select lives_ok(
  $$ select * from public.published_saving_profiles $$,
  'anon reads published profiles'
);

select throws_ok(
  $$ select * from public.anonymous_results $$,
  '42501',
  null,
  'anon cannot read results'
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

reset role;

select * from finish();

rollback;
