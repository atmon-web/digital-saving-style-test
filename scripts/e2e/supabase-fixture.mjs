import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const approvedTarget = 'http://127.0.0.1:54321';
const requiredConfirmation = 'RESET_LOCAL_SUPABASE_E2E';
const projectId = 'digital-saving-style-test';
const generatedDirectory = path.join(root, '.auth');
const adminStatePath = path.join(generatedDirectory, 'e2e-admin.json');
const nonAdminStatePath = path.join(generatedDirectory, 'e2e-non-admin.json');
const generatedRelativePaths = ['.auth/e2e-admin.json', '.auth/e2e-non-admin.json'];

export const fixturePlan = Object.freeze({
  target: approvedTarget,
  setup: [
    'supabase db reset --local',
    'create deterministic admin and non-admin users',
    'allowlist only the admin user',
    'create and verify the complete v1 profile draft and published settings',
    'write admin and non-admin Playwright storage states',
    'run the 34-assertion local pgTAP suite',
  ],
  teardown: [
    'supabase db reset --local',
    'remove generated Playwright storage states',
  ],
  generatedStorageStates: generatedRelativePaths,
});

export function assertMutableLocalTarget(environment = process.env) {
  if (environment.E2E_MUTATION_CONFIRM !== requiredConfirmation) {
    throw new Error(
      `Refusing to reset Supabase. Set E2E_MUTATION_CONFIRM=${requiredConfirmation} explicitly.`,
    );
  }

  let target;
  try {
    target = new URL(environment.E2E_MUTABLE_SUPABASE_URL ?? '');
  } catch {
    throw new Error(`E2E_MUTABLE_SUPABASE_URL must be exactly ${approvedTarget}.`);
  }
  if (target.href.replace(/\/$/, '') !== approvedTarget) {
    throw new Error(
      `Refusing non-fixture target ${target.origin}. E2E_MUTABLE_SUPABASE_URL must be exactly ${approvedTarget}.`,
    );
  }
  return approvedTarget;
}

async function run(command, arguments_, options = {}) {
  const {
    environment = process.env,
    input,
    ...spawnOptions
  } = options;
  const child = spawn(command, arguments_, {
    cwd: root,
    env: environment,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    ...spawnOptions,
  });
  let stdout = '';
  let stderr = '';
  child.stdout?.setEncoding('utf8');
  child.stderr?.setEncoding('utf8');
  child.stdout?.on('data', (chunk) => { stdout += chunk; });
  child.stderr?.on('data', (chunk) => { stderr += chunk; });
  if (typeof input === 'string') child.stdin?.end(input);
  else child.stdin?.end();

  let code;
  try {
    [code] = await once(child, 'exit');
  } catch (error) {
    throw new Error(`Could not run ${command}: ${error instanceof Error ? error.message : error}`);
  }
  if (code !== 0) {
    throw new Error(`${command} ${arguments_.join(' ')} failed (${code}).\n${stderr || stdout}`);
  }
  return { stdout, stderr };
}

function supabaseBinary(environment = process.env) {
  return environment.SUPABASE_BIN || 'supabase';
}

function dockerBinary(environment = process.env) {
  return environment.DOCKER_BIN || 'docker';
}

async function resetLocalDatabase(environment) {
  await run(supabaseBinary(environment), ['db', 'reset', '--local'], {
    environment,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function parseStatusEnvironment(output) {
  return Object.fromEntries(output
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z0-9_]+)=(?:"([^"]*)"|(.*))$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2] ?? match[3] ?? '']));
}

async function readLocalRuntime(environment) {
  const { stdout } = await run(supabaseBinary(environment), ['status', '-o', 'env'], {
    environment,
  });
  const status = parseStatusEnvironment(stdout);
  const apiUrl = status.API_URL?.replace(/\/$/, '');
  if (apiUrl !== approvedTarget) {
    throw new Error(`Supabase CLI reported ${apiUrl || 'no API URL'}; expected ${approvedTarget}.`);
  }
  if (!status.ANON_KEY || !status.SERVICE_ROLE_KEY) {
    throw new Error('Supabase CLI status did not provide the local anonymous and service-role keys.');
  }
  return {
    apiUrl,
    anonKey: status.ANON_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
  };
}

function assertUuid(value, label) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error(`${label} did not have a valid UUID.`);
  }
  return value;
}

async function createFixtureUser(serviceClient, email, password) {
  const { data, error } = await serviceClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`Could not create ${email}: ${error?.message ?? 'missing user'}`);
  return assertUuid(data.user.id, email);
}

async function configureAdminAndSettings(adminUserId, environment) {
  const sql = `
begin;
insert into public.admin_profiles (user_id, active)
values ('${adminUserId}', true);
update public.test_settings
set allow_anonymous_results = true
where stable_key = 'default' and status = 'published';
commit;
`;
  await run(
    dockerBinary(environment),
    ['exec', '-i', `supabase_db_${projectId}`, 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'],
    { environment, input: sql },
  );
}

function createCookieSessionClient(apiUrl, anonKey) {
  const jar = new Map();
  const cookieName = `sb-${new URL(apiUrl).hostname.split('.')[0]}-auth-token`;
  const client = createServerClient(apiUrl, anonKey, {
    cookieOptions: {
      name: cookieName,
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: false,
    },
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const cookie of cookies) {
          if (!cookie.value || cookie.options.maxAge === 0) jar.delete(cookie.name);
          else jar.set(cookie.name, cookie.value);
        }
      },
    },
  });
  return { client, jar };
}

async function authenticatedStorageState(apiUrl, anonKey, email, password) {
  const { client, jar } = createCookieSessionClient(apiUrl, anonKey);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in fixture user ${email}: ${error.message}`);
  if (jar.size === 0) throw new Error(`Supabase did not create an auth cookie for ${email}.`);
  return {
    client,
    storageState: {
      cookies: [...jar].map(([name, value]) => ({
        name,
        value,
        domain: new URL(apiUrl).hostname,
        path: '/',
        expires: -1,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax',
      })),
      origins: [],
    },
  };
}

async function verifyAndPrepareContent(adminClient) {
  const { error: draftError } = await adminClient.rpc('ensure_saving_profile_draft_version', {
    p_content_version: 'v1',
  });
  if (draftError) throw new Error(`Could not prepare the v1 profile draft: ${draftError.message}`);

  const [drafts, settings] = await Promise.all([
    adminClient.from('saving_profiles').select('id', { count: 'exact', head: true })
      .eq('content_version', 'v1').eq('status', 'draft'),
    adminClient.from('test_settings').select('id,allow_anonymous_results,test_version,status')
      .eq('status', 'published'),
  ]);
  if (drafts.error || drafts.count !== 16) {
    throw new Error(`Expected 16 complete v1 profile drafts; found ${drafts.count ?? 'unknown'}.`);
  }
  if (settings.error || settings.data?.length !== 1
      || settings.data[0].test_version !== 'v1'
      || settings.data[0].allow_anonymous_results !== true) {
    throw new Error('Expected one published v1 setting with anonymous collection enabled.');
  }
}

export async function setupFixture(environment = process.env) {
  assertMutableLocalTarget(environment);
  let resetCompleted = false;
  try {
    await resetLocalDatabase(environment);
    resetCompleted = true;
    await rm(generatedDirectory, { recursive: true, force: true });
    const runtime = await readLocalRuntime(environment);
    const serviceClient = createClient(runtime.apiUrl, runtime.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const adminEmail = 'playwright-admin@example.test';
    const nonAdminEmail = 'playwright-user@example.test';
    const adminPassword = 'Local-E2E-Admin-2026!';
    const nonAdminPassword = 'Local-E2E-User-2026!';
    const adminUserId = await createFixtureUser(serviceClient, adminEmail, adminPassword);
    await createFixtureUser(serviceClient, nonAdminEmail, nonAdminPassword);
    await configureAdminAndSettings(adminUserId, environment);

    const admin = await authenticatedStorageState(
      runtime.apiUrl, runtime.anonKey, adminEmail, adminPassword,
    );
    const nonAdmin = await authenticatedStorageState(
      runtime.apiUrl, runtime.anonKey, nonAdminEmail, nonAdminPassword,
    );
    await verifyAndPrepareContent(admin.client);

    await mkdir(generatedDirectory, { recursive: true });
    await Promise.all([
      writeFile(adminStatePath, `${JSON.stringify(admin.storageState, null, 2)}\n`, { mode: 0o600 }),
      writeFile(nonAdminStatePath, `${JSON.stringify(nonAdmin.storageState, null, 2)}\n`, { mode: 0o600 }),
    ]);
    return {
      ...runtime,
      adminStatePath,
      nonAdminStatePath,
    };
  } catch (error) {
    const cleanupErrors = [];
    if (resetCompleted) {
      try {
        await resetLocalDatabase(environment);
      } catch (cleanupError) {
        cleanupErrors.push(cleanupError);
      }
    }
    try {
      await rm(generatedDirectory, { recursive: true, force: true });
    } catch (cleanupError) {
      cleanupErrors.push(cleanupError);
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        'Fixture setup failed and one or more cleanup operations also failed.',
      );
    }
    throw error;
  }
}

export async function runLocalDatabaseTests(environment = process.env) {
  assertMutableLocalTarget(environment);
  await run(supabaseBinary(environment), ['test', 'db', '--local'], { environment });
}

export async function teardownFixture(environment = process.env) {
  assertMutableLocalTarget(environment);
  const errors = [];
  try {
    await resetLocalDatabase(environment);
  } catch (error) {
    errors.push(error);
  }
  try {
    await rm(generatedDirectory, { recursive: true, force: true });
  } catch (error) {
    errors.push(error);
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) {
    throw new AggregateError(errors, 'Fixture reset and auth-state cleanup both failed.');
  }
}

async function main() {
  const command = process.argv[2];
  if (command === 'guard') {
    assertMutableLocalTarget();
    process.stdout.write(`${approvedTarget}\n`);
    return;
  }
  if (command === 'plan') {
    assertMutableLocalTarget();
    process.stdout.write(`${JSON.stringify(fixturePlan)}\n`);
    return;
  }
  if (command === 'setup') {
    await setupFixture();
    process.stdout.write(`Prepared ${generatedRelativePaths.join(' and ')} for ${approvedTarget}.\n`);
    return;
  }
  if (command === 'teardown') {
    await teardownFixture();
    process.stdout.write(`Reset ${approvedTarget} and removed generated storage states.\n`);
    return;
  }
  throw new Error('Usage: supabase-fixture.mjs <guard|plan|setup|teardown>');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  });
}
