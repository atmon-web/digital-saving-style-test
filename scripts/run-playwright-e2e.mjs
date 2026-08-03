import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const playwrightCli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
const nextCli = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const port = process.env.PLAYWRIGHT_PORT ?? '3100';
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;
const manageLocalServer = process.env.PLAYWRIGHT_MANAGE_LOCAL_SERVER === '1'
  || !process.env.PLAYWRIGHT_BASE_URL;
const anonymousResultsEnabled = process.env.LIVE_SUPABASE_ANONYMOUS_E2E === '1'
  ? 'true'
  : 'false';

function runPlaywright(environment) {
  return spawn(process.execPath, [playwrightCli, 'test', ...process.argv.slice(2)], {
    cwd: root,
    env: environment,
    stdio: 'inherit',
    windowsHide: true,
  });
}

async function waitForServer(server) {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next development server exited with code ${server.exitCode}.`);
    }
    try {
      const response = await fetch(baseURL, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Next development server did not become ready at ${baseURL}.`);
}

async function stopServer(server) {
  if (!server || server.exitCode !== null || server.killed) return;
  server.kill();
  await Promise.race([
    once(server, 'exit'),
    new Promise((resolve) => setTimeout(resolve, 5_000)),
  ]);
}

let server;
let exitCode = 1;
try {
  if (manageLocalServer) {
    server = spawn(process.execPath, [nextCli, 'dev', '--hostname', '127.0.0.1', '--port', port], {
      cwd: root,
      env: { ...process.env, ANONYMOUS_RESULTS_ENABLED: anonymousResultsEnabled },
      stdio: 'inherit',
      windowsHide: true,
    });
    await waitForServer(server);
  }

  const tests = runPlaywright({
    ...process.env,
    PLAYWRIGHT_BASE_URL: baseURL,
    ANONYMOUS_RESULTS_ENABLED: anonymousResultsEnabled,
  });
  const [code] = await once(tests, 'exit');
  exitCode = typeof code === 'number' ? code : 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  await stopServer(server);
}

process.exitCode = exitCode;
