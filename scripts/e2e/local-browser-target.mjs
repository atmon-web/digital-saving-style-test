import process from 'node:process';
import { pathToFileURL } from 'node:url';

const approvedBaseURL = 'http://127.0.0.1:3100';
const approvedPort = '3100';

export function localBrowserEnvironment(environment = process.env) {
  for (const name of ['PLAYWRIGHT_BASE_URL', 'PLAYWRIGHT_PORT']) {
    if (Object.hasOwn(environment, name)) {
      throw new Error(
        `${name} must be unset for the destructive local Supabase E2E gate.`,
      );
    }
  }
  return {
    ...environment,
    PLAYWRIGHT_BASE_URL: approvedBaseURL,
    PLAYWRIGHT_MANAGE_LOCAL_SERVER: '1',
    PLAYWRIGHT_PORT: approvedPort,
  };
}

function main() {
  const environment = localBrowserEnvironment();
  process.stdout.write(`${JSON.stringify({
    baseURL: environment.PLAYWRIGHT_BASE_URL,
    manageLocalServer: environment.PLAYWRIGHT_MANAGE_LOCAL_SERVER,
    port: environment.PLAYWRIGHT_PORT,
  })}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  }
}
