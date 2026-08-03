import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const root = process.cwd();
const fixtureScript = join(root, 'scripts/e2e/supabase-fixture.mjs');
const liveRunner = join(root, 'scripts/run-live-supabase-e2e.mjs');
const localBrowserTargetScript = join(root, 'scripts/e2e/local-browser-target.mjs');
const generatedAuthDirectory = join(root, '.auth');
const fixtureEnvironment = {
  ...process.env,
  E2E_MUTABLE_SUPABASE_URL: 'http://127.0.0.1:54321',
  E2E_MUTATION_CONFIRM: 'RESET_LOCAL_SUPABASE_E2E',
};

function runFixture(
  command: 'guard' | 'plan' | 'setup' | 'teardown',
  environment: NodeJS.ProcessEnv,
) {
  return spawnSync(process.execPath, [fixtureScript, command], {
    cwd: root,
    env: environment,
    encoding: 'utf8',
  });
}

function withoutBrowserTargetOverrides(environment: NodeJS.ProcessEnv) {
  const clean = { ...environment };
  delete clean.PLAYWRIGHT_BASE_URL;
  delete clean.PLAYWRIGHT_PORT;
  return clean;
}

function seedGeneratedAuthState() {
  mkdirSync(generatedAuthDirectory, { recursive: true });
  writeFileSync(join(generatedAuthDirectory, 'e2e-admin.json'), '{"token":"fixture"}');
}

afterEach(() => {
  rmSync(generatedAuthDirectory, { recursive: true, force: true });
});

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

  it('removes generated auth states even when teardown reset fails', () => {
    seedGeneratedAuthState();
    const result = runFixture('teardown', {
      ...fixtureEnvironment,
      SUPABASE_BIN: process.execPath,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`${process.execPath} db reset --local failed`);
    expect(existsSync(generatedAuthDirectory)).toBe(false);
  });

  it('removes stale generated auth states when setup reset fails', () => {
    seedGeneratedAuthState();
    const result = runFixture('setup', {
      ...fixtureEnvironment,
      SUPABASE_BIN: process.execPath,
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`${process.execPath} db reset --local failed`);
    expect(existsSync(generatedAuthDirectory)).toBe(false);
  });

  it('uses only columns that exist in the admin_profiles schema', () => {
    const migration = readFileSync(
      join(root, 'supabase/migrations/202608030001_initial_schema.sql'),
      'utf8',
    );
    const fixture = readFileSync(fixtureScript, 'utf8');
    const tableBody = migration.match(/create table public\.admin_profiles \(([\s\S]*?)\n\);/)?.[1];
    const insertColumns = fixture.match(
      /insert into public\.admin_profiles \(([^)]+)\)/,
    )?.[1].split(',').map((column) => column.trim());
    const schemaColumns = new Set((tableBody ?? '').split('\n')
      .map((line) => line.trim().match(/^([a-z_]+)\s/)?.[1])
      .filter((column): column is string => Boolean(column)));

    expect(tableBody).toBeDefined();
    expect(insertColumns).toEqual(expect.arrayContaining(['user_id', 'active']));
    expect(insertColumns?.filter((column) => !schemaColumns.has(column))).toEqual([]);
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

  it('disables public user signup while retaining administrator provisioning paths', () => {
    const config = readFileSync(join(root, 'supabase/config.toml'), 'utf8');
    const fixture = readFileSync(fixtureScript, 'utf8');
    const readme = readFileSync(join(root, 'README.md'), 'utf8');
    const hostedDeployment = readme.split('### 1. Prepare hosted Supabase')[1]
      ?.split('### 2. Configure and deploy Vercel')[0];

    expect(config).toMatch(/\[auth\][\s\S]*?enable_signup\s*=\s*false/);
    expect(fixture).toContain('serviceClient.auth.admin.createUser');
    expect(hostedDeployment).toMatch(/disable\s+new-user\s+signup/i);
  });
});

describe('live Supabase browser target isolation', () => {
  const cleanEnvironment = withoutBrowserTargetOverrides(fixtureEnvironment);

  it.each([
    ['PLAYWRIGHT_BASE_URL', 'https://production.example.test'],
    ['PLAYWRIGHT_BASE_URL', 'http://127.0.0.1:3100'],
    ['PLAYWRIGHT_PORT', '4444'],
    ['PLAYWRIGHT_PORT', '3100'],
  ])('rejects the ambient %s override before resetting Supabase', (name, value) => {
    const result = spawnSync(process.execPath, [liveRunner], {
      cwd: root,
      env: {
        ...cleanEnvironment,
        SUPABASE_BIN: process.execPath,
        [name]: value,
      },
      encoding: 'utf8',
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`${name} must be unset`);
    expect(result.stderr).not.toContain('db reset --local failed');
  });

  it('resolves the sole approved app origin and port when overrides are absent', () => {
    const result = spawnSync(process.execPath, [localBrowserTargetScript], {
      cwd: root,
      env: cleanEnvironment,
      encoding: 'utf8',
    });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      baseURL: 'http://127.0.0.1:3100',
      manageLocalServer: '1',
      port: '3100',
    });
  });
});
