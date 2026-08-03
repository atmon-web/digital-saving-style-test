import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import {
  runLocalDatabaseTests,
  setupFixture,
  teardownFixture,
} from './e2e/supabase-fixture.mjs';
import { localBrowserEnvironment } from './e2e/local-browser-target.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const e2eRunner = path.join(root, 'scripts', 'run-playwright-e2e.mjs');
let exitCode = 1;
let setupCompleted = false;
let approvedEnvironment;

try {
  approvedEnvironment = localBrowserEnvironment(process.env);
  const runtime = await setupFixture(approvedEnvironment);
  setupCompleted = true;
  await runLocalDatabaseTests(approvedEnvironment);
  const tests = spawn(process.execPath, [e2eRunner, 'tests/e2e/admin.spec.ts'], {
    cwd: root,
    env: {
      ...approvedEnvironment,
      LIVE_SUPABASE_ADMIN_E2E: '1',
      LIVE_SUPABASE_NON_ADMIN_E2E: '1',
      LIVE_SUPABASE_ANONYMOUS_E2E: '1',
      PLAYWRIGHT_ADMIN_STORAGE_STATE: runtime.adminStatePath,
      PLAYWRIGHT_NON_ADMIN_STORAGE_STATE: runtime.nonAdminStatePath,
      NEXT_PUBLIC_SUPABASE_URL: runtime.apiUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: runtime.anonKey,
      SUPABASE_SERVICE_ROLE_KEY: runtime.serviceRoleKey,
    },
    stdio: 'inherit',
    windowsHide: true,
  });
  const [code] = await once(tests, 'exit');
  exitCode = typeof code === 'number' ? code : 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  if (setupCompleted) {
    try {
      await teardownFixture(approvedEnvironment);
    } catch (error) {
      console.error(`Fixture teardown failed: ${error instanceof Error ? error.message : error}`);
      exitCode = 1;
    }
  }
}

process.exitCode = exitCode;
