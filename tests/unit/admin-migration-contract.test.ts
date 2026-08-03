import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const migration = readFileSync(join(
  process.cwd(),
  'supabase/migrations/202608030003_assessment_admin_workflow.sql',
), 'utf8');
const forwardMigrationPath = join(
  process.cwd(),
  'supabase/migrations/202608030004_question_draft_reorder_workflow.sql',
);
const forwardMigration = existsSync(forwardMigrationPath)
  ? readFileSync(forwardMigrationPath, 'utf8')
  : '';
const pgTap = readFileSync(join(process.cwd(), 'supabase/tests/rls.test.sql'), 'utf8');
const publication = migration.slice(
  migration.indexOf('create function public.publish_assessment_version'),
  migration.indexOf('revoke all on function public.save_assessment_question_draft'),
);

describe('assessment publication database contract', () => {
  it('separates saveable drafts from reordered result-safe publication in a forward migration', () => {
    expect(forwardMigration).toContain('create or replace function public.save_assessment_question_draft');
    expect(forwardMigration).toContain('count(distinct display_order)');
    expect(forwardMigration).toContain('display_order not between 1 and 24');
    expect(forwardMigration).toContain('create or replace function public.publish_assessment_version');
    expect(forwardMigration).toContain('Each dimension requires six active questions for publication.');
    expect(forwardMigration).toContain('Exactly four complete active follow-ups are required for publication.');
    const draftSave = forwardMigration.slice(
      forwardMigration.indexOf('create or replace function public.save_assessment_question_draft'),
      forwardMigration.indexOf('create or replace function public.publish_assessment_version'),
    );
    expect(draftSave).not.toContain('incoming.display_order <> expected.display_order');
    expect(draftSave).not.toContain('incoming.active is distinct from true');
  });

  it('revalidates canonical locked targets and never manufactures profile drafts', () => {
    expect(publication).toContain('pg_advisory_xact_lock(91328003)');
    expect(publication).toContain("('q24', 24, 'retention', 'reverse')");
    expect(publication).toContain("('follow-up-revisiting', 'revisiting')");
    expect(publication).toContain("('AAAA'), ('AAAB')");
    expect(publication).toContain('An unchanged scoring model must retain the published scoring version.');
    expect(publication).not.toContain('insert into public.saving_profiles');
  });

  it('keeps pgTAP coverage for negative, atomic, positive and audit publication paths', () => {
    expect(pgTap).toContain('select plan(36);');
    expect(pgTap).toContain('publication independently rejects a malformed legacy question draft');
    expect(pgTap).toContain('a rejected assessment publication leaves the prior public release intact');
    expect(pgTap).toContain('assessment question RPC accepts a reordered inactive draft');
    expect(pgTap).toContain('assessment question RPC saves a reordered result-safe draft for publication');
    expect(pgTap).toContain('assessment publication atomically accepts complete reordered targets');
    expect(pgTap).toContain('published questions preserve the administrator display-order permutation');
    expect(pgTap).toContain('assessment publication audit attributes the authenticated administrator');
  });
});
