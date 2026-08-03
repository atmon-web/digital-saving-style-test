import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const migration = readFileSync(join(
  process.cwd(),
  'supabase/migrations/202608030003_assessment_admin_workflow.sql',
), 'utf8');
const pgTap = readFileSync(join(process.cwd(), 'supabase/tests/rls.test.sql'), 'utf8');
const publication = migration.slice(
  migration.indexOf('create function public.publish_assessment_version'),
  migration.indexOf('revoke all on function public.save_assessment_question_draft'),
);

describe('assessment publication database contract', () => {
  it('revalidates canonical locked targets and never manufactures profile drafts', () => {
    expect(publication).toContain('pg_advisory_xact_lock(91328003)');
    expect(publication).toContain("('q24', 24, 'retention', 'reverse')");
    expect(publication).toContain("('follow-up-revisiting', 'revisiting')");
    expect(publication).toContain("('AAAA'), ('AAAB')");
    expect(publication).toContain('An unchanged scoring model must retain the published scoring version.');
    expect(publication).not.toContain('insert into public.saving_profiles');
  });

  it('keeps pgTAP coverage for negative, atomic, positive and audit publication paths', () => {
    expect(pgTap).toContain('select plan(34);');
    expect(pgTap).toContain('publication independently rejects a malformed legacy question draft');
    expect(pgTap).toContain('a rejected assessment publication leaves the prior public release intact');
    expect(pgTap).toContain('assessment publication atomically accepts complete canonical targets');
    expect(pgTap).toContain('assessment publication audit attributes the authenticated administrator');
  });
});
