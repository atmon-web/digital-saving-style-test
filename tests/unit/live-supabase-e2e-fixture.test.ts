import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = process.cwd();
const fixtureScript = join(root, 'scripts/e2e/supabase-fixture.mjs');
const fixtureEnvironment = {
  ...process.env,
  E2E_MUTABLE_SUPABASE_URL: 'http://127.0.0.1:54321',
  E2E_MUTATION_CONFIRM: 'RESET_LOCAL_SUPABASE_E2E',
};

function runFixture(command: 'guard' | 'plan' | 'setup', environment: NodeJS.ProcessEnv) {
  return spawnSync(process.execPath, [fixtureScript, command], {
    cwd: root,
    env: environment,
    encoding: 'utf8',
  });
}

describe('live Supabase E2E fixture safety contract', () => {
  it('fails closed unless the exact local reset confirmation is supplied', () => {
    const result = runFixture('guard', {
      ...fixtureEnvironment,
      E2E_MUTATION_CONFIRM: '',
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('RESET_LOCAL_SUPABASE_E2E');
  });

  it('rejects remote and alternate local Supabase targets', () => {
    for (const target of [
      'https://project-ref.supabase.co',
      'http://localhost:54321',
      'http://127.0.0.1:54322',
    ]) {
      const result = runFixture('guard', {
        ...fixtureEnvironment,
        E2E_MUTABLE_SUPABASE_URL: target,
      });

      expect(result.status, target).not.toBe(0);
      expect(result.stderr, target).toContain('http://127.0.0.1:54321');
    }
  });

  it('describes a reset-first, verified, reset-on-teardown workflow', () => {
    const result = runFixture('plan', fixtureEnvironment);

    expect(result.status).toBe(0);
    const plan = JSON.parse(result.stdout) as {
      target: string;
      setup: string[];
      teardown: string[];
      generatedStorageStates: string[];
    };
    expect(plan.target).toBe('http://127.0.0.1:54321');
    expect(plan.setup).toEqual([
      'supabase db reset --local',
      'create deterministic admin and non-admin users',
      'allowlist only the admin user',
      'create and verify the complete v1 profile draft and published settings',
      'write admin and non-admin Playwright storage states',
      'run the 34-assertion local pgTAP suite',
    ]);
    expect(plan.teardown).toEqual([
      'supabase db reset --local',
      'remove generated Playwright storage states',
    ]);
    expect(plan.generatedStorageStates).toEqual([
      '.auth/e2e-admin.json',
      '.auth/e2e-non-admin.json',
    ]);
  });

  it('passes the approved environment through to the configured local CLI binary', () => {
    const result = runFixture('setup', {
      ...fixtureEnvironment,
      SUPABASE_BIN: process.execPath,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`${process.execPath} db reset --local failed`);
    expect(result.stderr).not.toContain('spawn supabase ENOENT');
  });

  it('checks in a local Supabase seed configuration and exact live commands', () => {
    const config = readFileSync(join(root, 'supabase/config.toml'), 'utf8');
    const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };

    expect(config).toContain('project_id = "digital-saving-style-test"');
    expect(config).toContain('sql_paths = ["./seed.sql"]');
    expect(packageJson.scripts['test:e2e:supabase:setup']).toBe(
      'node scripts/e2e/supabase-fixture.mjs setup',
    );
    expect(packageJson.scripts['test:e2e:supabase:teardown']).toBe(
      'node scripts/e2e/supabase-fixture.mjs teardown',
    );
    expect(packageJson.scripts['test:e2e:live']).toBe(
      'node scripts/run-live-supabase-e2e.mjs',
    );
    expect(packageJson.scripts['test:supabase:rls']).toBe('supabase test db --local');
  });
});
