import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('request-scoped public content loading', () => {
  it('uses one React-cached bundle loader in both the root layout and public pages', () => {
    const loader = source('src/content/load-request-content.ts');
    const layout = source('app/layout.tsx');
    const home = source('app/(public)/page.tsx');

    expect(loader).toContain("import { cache } from 'react'");
    expect(loader).toMatch(/export const loadRequestContent\s*=\s*cache\s*\(/);
    expect(layout).toContain("import { loadRequestContent } from '@/src/content/load-request-content'");
    expect(layout).toContain('await loadRequestContent()');
    expect(home).toContain('await loadRequestContent()');
  });
});
