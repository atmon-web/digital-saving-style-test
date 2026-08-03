$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repositoryRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$migration = Get-Content -LiteralPath (
  Join-Path $repositoryRoot 'supabase\migrations\202608030001_initial_schema.sql'
) -Raw -Encoding UTF8
$profileWorkflow = Get-Content -LiteralPath (
  Join-Path $repositoryRoot 'supabase\migrations\202608030002_profile_draft_workflow.sql'
) -Raw -Encoding UTF8
$assessmentWorkflow = Get-Content -LiteralPath (
  Join-Path $repositoryRoot 'supabase\migrations\202608030003_assessment_admin_workflow.sql'
) -Raw -Encoding UTF8
$questionDraftWorkflowPath = Join-Path $repositoryRoot 'supabase\migrations\202608030004_question_draft_reorder_workflow.sql'
$questionDraftWorkflow = if (Test-Path -LiteralPath $questionDraftWorkflowPath) {
  Get-Content -LiteralPath $questionDraftWorkflowPath -Raw -Encoding UTF8
} else {
  ''
}
$policyTests = Get-Content -LiteralPath (
  Join-Path $repositoryRoot 'supabase\tests\rls.test.sql'
) -Raw -Encoding UTF8
$seed = Get-Content -LiteralPath (
  Join-Path $repositoryRoot 'supabase\seed.sql'
) -Raw -Encoding UTF8

$emptySearchPath = "set search_path = ''"
$adminFunctionStart = $migration.IndexOf('create function public.is_admin()')
$adminFunctionEnd = $migration.IndexOf(
  'revoke all on function public.is_admin()',
  $adminFunctionStart
)
$anonymousFunctionStart = $migration.IndexOf(
  'create function public.submit_anonymous_result('
)
$anonymousFunctionEnd = $migration.IndexOf(
  'revoke all on function public.submit_anonymous_result(',
  $anonymousFunctionStart
)

if (
  $adminFunctionStart -lt 0 -or
  $adminFunctionEnd -lt 0 -or
  $anonymousFunctionStart -lt 0 -or
  $anonymousFunctionEnd -lt 0
) {
  throw 'Required security-definer functions are missing.'
}

$adminFunction = $migration.Substring(
  $adminFunctionStart,
  $adminFunctionEnd - $adminFunctionStart
)
$anonymousFunction = $migration.Substring(
  $anonymousFunctionStart,
  $anonymousFunctionEnd - $anonymousFunctionStart
)

$checks = [ordered]@{
  'three enums' = (
    [regex]::Matches(
      $migration,
      '(?im)^create type public\.(content_dimension|scoring_direction|content_status)'
    ).Count -eq 3
  )
  'six typed tables' = (
    [regex]::Matches(
      $migration,
      '(?im)^create table public\.(saving_profiles|questions|follow_up_questions|test_settings|anonymous_results|admin_profiles)'
    ).Count -eq 6
  )
  'four published views' = (
    [regex]::Matches($migration, '(?im)^create view public\.published_').Count -eq 4
  )
  'four current-public indexes' = (
    [regex]::Matches(
      $migration,
      "(?im)^create unique index [\s\S]*?where status = 'published';"
    ).Count -eq 4
  )
  'required constraints' = (
    $migration.Contains("check (code ~ '^[AB]{4}$')") -and
    $migration.Contains('check (a_threshold between 1 and 5)') -and
    $migration.Contains('check (b_threshold between 1 and 5)') -and
    $migration.Contains('check (a_threshold < b_threshold)') -and
    $migration.Contains("check (default_language in ('zh-CN', 'en-GB'))") -and
    $migration.Contains("check (language in ('zh-CN', 'en-GB'))")
  )
  'all public tables enable RLS' = (
    [regex]::Matches(
      $migration,
      '(?im)^alter table public\.(saving_profiles|questions|follow_up_questions|test_settings|anonymous_results|admin_profiles) enable row level security;'
    ).Count -eq 6
  )
  'base tables revoke defaults before narrow grants' = (
    [regex]::Matches(
      $migration,
      '(?im)^revoke all on public\.(saving_profiles|questions|follow_up_questions|test_settings|anonymous_results|admin_profiles) from anon, authenticated, service_role;'
    ).Count -eq 6
  )
  'admin helper checks active allowlist and pins path' = (
    $adminFunction.Contains('security definer') -and
    $adminFunction.Contains($emptySearchPath) -and
    $adminFunction.Contains('public.admin_profiles') -and
    $adminFunction.Contains('and active')
  )
  'anonymous RPC checks consent/version allowlist and pins path' = (
    $anonymousFunction.Contains('security definer') -and
    $anonymousFunction.Contains($emptySearchPath) -and
    $anonymousFunction.Contains('if p_consent is distinct from true then') -and
    $anonymousFunction.Contains('allow_anonymous_results')
  )
  'raw results have no anon grant or direct client writes' = (
    -not ($migration -match '(?im)^grant .*anonymous_results.*\bto\s+anon\b') -and
    -not ($migration -match '(?im)^grant (insert|update|all).*anonymous_results.*\bto\s+authenticated\b')
  )
  'raw result inserts are RPC-only even for service role' = (
    -not ($migration -match '(?im)^grant .*public\.anonymous_results to service_role;') -and
    $migration -match '(?is)grant execute on function public\.submit_anonymous_result\(.*?\) to service_role;' -and
    -not (
      $migration -match '(?is)grant execute on function public\.submit_anonymous_result\(.*?\) to (anon|authenticated)'
    )
  )
  'service role content grants are explicit least privilege' = (
    -not ($migration -match '(?im)^grant all on public\.(saving_profiles|questions|follow_up_questions|test_settings|anonymous_results|admin_profiles) to service_role;') -and
    [regex]::Matches(
      $migration,
      '(?im)^grant select, insert, update on public\.(saving_profiles|questions|follow_up_questions|test_settings) to service_role;'
    ).Count -eq 4 -and
    $migration -match '(?im)^grant select on public\.admin_profiles to service_role;'
  )
  'published views are the only anonymous content grants' = (
    [regex]::Matches(
      $migration,
      '(?im)^grant select on public\.published_.* to anon, authenticated, service_role;'
    ).Count -eq 4
  )
  'storage bucket is private and public reads normalize seeded web paths' = (
    $migration -match "(?is)values \(\s*'profile-images',\s*'profile-images',\s*false," -and
    $migration -match '(?is)create policy profile_images_published_optimized_read.*?published_saving_profiles' -and
    $migration -match "(?is)profile_images_published_optimized_read.*?regexp_replace\(.*?\^images/profiles/"
  )
  'storage writes pair extension and MIME while validating path and size' = (
    $migration -match "(?is)create policy profile_images_admin_insert.*?case lower\(storage\.extension\(name\)\).*?when 'png' then lower\(metadata ->> 'mimetype'\) = 'image/png'.*?when 'jpe?g'.*?image/jpeg.*?when 'webp'.*?image/webp.*?10485760" -and
    $migration -match "(?is)create policy profile_images_admin_update.*?case lower\(storage\.extension\(name\)\).*?when 'png' then lower\(metadata ->> 'mimetype'\) = 'image/png'.*?when 'jpe?g'.*?image/jpeg.*?when 'webp'.*?image/webp.*?10485760"
  )
  'profile drafts share the published settings version without weakening public uniqueness' = (
    $profileWorkflow.Contains('drop constraint if exists saving_profiles_code_content_version_key') -and
    $profileWorkflow.Contains('saving_profiles_one_draft_per_code_version') -and
    $profileWorkflow.Contains("current_test_version is distinct from p_content_version") -and
    $profileWorkflow.Contains('lock table public.test_settings in share mode;')
  )
  'profile copy limits match the server validation contract' = (
    $profileWorkflow.Contains('length(name_zh_cn) between 1 and 120') -and
    $profileWorkflow.Contains('length(tagline_en_gb) between 1 and 240') -and
    $profileWorkflow.Contains('length(description_en_gb) between 1 and 4000') -and
    $profileWorkflow.Contains('length(advice_en_gb) between 1 and 2000') -and
    $profileWorkflow.Contains('length(image_alt_en_gb) between 1 and 300') -and
    $profileWorkflow.Contains('profile_text_array_within_limits(strengths_en_gb, 8, 500)')
  )
  'profile mutation RPCs are audited and direct authenticated writes are revoked' = (
    $profileWorkflow.Contains('revoke insert, update, delete on public.saving_profiles from authenticated;') -and
    $profileWorkflow.Contains("auth.uid(), auth.jwt() ->> 'email', 'profile_draft_saved'") -and
    $profileWorkflow.Contains("auth.uid(), auth.jwt() ->> 'email', 'profile_version_published'")
  )
  'published original storage reads require an exact published reference' = (
    $profileWorkflow -match '(?is)create policy profile_images_published_original_read.*?published_saving_profiles' -and
    $profileWorkflow -match "(?is)profile_images_published_original_read.*?original_image_path"
  )
  'assessment mutations are RPC-only, authorized and audited' = (
    $assessmentWorkflow.Contains('revoke insert, update, delete on public.questions from authenticated;') -and
    $assessmentWorkflow.Contains('revoke insert, update, delete on public.follow_up_questions from authenticated;') -and
    $assessmentWorkflow.Contains('revoke insert, update, delete on public.test_settings from authenticated;') -and
    $assessmentWorkflow.Contains('if not public.is_admin() then') -and
    $assessmentWorkflow.Contains("auth.uid(), auth.jwt() ->> 'email', 'assessment_version_published'")
  )
  'question publication enforces the exact fixed scoring instrument' = (
    $assessmentWorkflow.Contains('jsonb_array_length(p_questions) <> 24') -and
    $assessmentWorkflow.Contains("('q1', 1, 'collection', 'reverse')") -and
    $assessmentWorkflow.Contains("('q24', 24, 'retention', 'reverse')") -and
    $assessmentWorkflow -match '(?is)count\(distinct dimension\).*?jsonb_to_recordset\(p_questions\).*?<> 4' -and
    $assessmentWorkflow -match '(?is)count\(\*\) filter \(where active\).*?jsonb_to_recordset\(p_follow_ups\).*?<> 4'
  )
  'forward question workflow separates draft flexibility from publication integrity' = (
    $questionDraftWorkflow.Contains('create or replace function public.save_assessment_question_draft') -and
    $questionDraftWorkflow.Contains('count(distinct display_order)') -and
    $questionDraftWorkflow.Contains('display_order not between 1 and 24') -and
    $questionDraftWorkflow.Contains('create or replace function public.publish_assessment_version') -and
    $questionDraftWorkflow.Contains('Each dimension requires six active questions for publication.') -and
    $questionDraftWorkflow.Contains('Exactly four complete active follow-ups are required for publication.')
  )
  'disabled dynamic follow-ups cannot leave an attainable six-answer mean ambiguous' = (
    $assessmentWorkflow.Contains('generate_series(6, 30)') -and
    $assessmentWorkflow.Contains('attainable.total / 6.0 > p_a_threshold') -and
    $assessmentWorkflow.Contains('attainable.total / 6.0 < p_b_threshold')
  )
  'assessment publication is one locked transaction with compatible profiles' = (
    $assessmentWorkflow.Contains('pg_advisory_xact_lock(91328003)') -and
    $assessmentWorkflow.Contains('lock table public.questions, public.follow_up_questions, public.test_settings, public.saving_profiles in share row exclusive mode;') -and
    $assessmentWorkflow.Contains("update public.questions set status = 'archived'") -and
    $assessmentWorkflow.Contains("update public.follow_up_questions set status = 'archived'") -and
    $assessmentWorkflow.Contains("update public.test_settings set status = 'archived'") -and
    $assessmentWorkflow.Contains('profile_count <> 16')
  )
  'pgTAP policy contract has exactly thirty-six assertions' = (
    $policyTests.Contains('select plan(36);') -and
    [regex]::Matches(
      $policyTests,
      '(?im)^select (lives_ok|throws_ok|results_eq|is_empty)\('
    ).Count -eq 36 -and
    $policyTests.Contains('server RPC accepts a consented result for published versions') -and
    $policyTests.Contains('service role cannot read raw results directly') -and
    $policyTests.Contains('server RPC rejects missing consent') -and
    $policyTests.Contains('server RPC rejects unpublished versions') -and
    $policyTests.Contains('server RPC rejects an unsupported language') -and
    $policyTests.Contains('server RPC rejects an invalid result code') -and
    $policyTests.Contains('storage rejects mismatched extension and MIME pairs') -and
    $policyTests.Contains('storage accepts a valid administrator original upload') -and
    $policyTests.Contains('anon reads a published profile optimized object') -and
    $policyTests.Contains('anon cannot read an unreferenced optimized object') -and
    $policyTests.Contains('profile publication rejects a version incompatible with published settings') -and
    $policyTests.Contains('profile publication audit attributes the authenticated administrator') -and
    $policyTests.Contains('assessment question RPC accepts a reordered inactive draft') -and
    $policyTests.Contains('assessment question RPC saves a reordered result-safe draft for publication') -and
    $policyTests.Contains('published questions preserve the administrator display-order permutation') -and
    $policyTests.Contains('anon reads an exactly referenced published original profile object') -and
    $policyTests.Contains('anon cannot read an unreferenced original profile object') -and
    $policyTests -match "(?is)select is_empty\(\s*\$\$.*?optimized/unreferenced\.webp.*?\$\$,\s*'anon cannot read an unreferenced optimized object'" -and
    $policyTests -match "(?is)select results_eq\(\s*\$\$.*?original/AAAA/valid\.png.*?\$\$,\s*array\['original/AAAA/valid\.png'\]::text\[\]"
  )
  'typed seed generation is complete' = (
    $seed.StartsWith('-- Generated from src/content/seed') -and
    [regex]::Matches($seed, "(?m)^  '[AB]{4}', 'v1', 'published',").Count -eq 16 -and
    [regex]::Matches($seed, "(?m)^  'q\d+', \d+,").Count -eq 24 -and
    [regex]::Matches($seed, "(?m)^  'follow-up-").Count -eq 4 -and
    [regex]::Matches($seed, "(?s)'default',.*?2\.79, 3\.21,.*?'v1', 'v1', 'v1', 'published'").Count -eq 1
  )
}

$failedChecks = @()
foreach ($check in $checks.GetEnumerator()) {
  if ($check.Value) {
    Write-Output "PASS: $($check.Key)"
  } else {
    Write-Output "FAIL: $($check.Key)"
    $failedChecks += $check.Key
  }
}

if ($failedChecks.Count -gt 0) {
  throw "Static schema contract failed: $($failedChecks -join ', ')"
}

Write-Output "STATIC CONTRACT: $($checks.Count)/$($checks.Count) passed"
