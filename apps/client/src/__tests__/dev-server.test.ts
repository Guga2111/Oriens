import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';

// Vite runs in its own Node process, because esbuild rejects jsdom's globals.
const TRANSFORM = `
  import { createServer } from 'vite';
  const server = await createServer({
    mode: 'development',
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    for (const url of process.argv.slice(1)) await server.transformRequest(url);
    console.log('transformed');
  } finally {
    await server.close();
  }
`;

// Lint, build and the visual suite use other modes: a development-only plugin once broke this syntax and left the app blank.
it('the dev server transforms JSX with type arguments', () => {
  const output = execFileSync(process.execPath, [
    '--input-type=module', '--eval', TRANSFORM,
    '/src/components/entertainment/discover/DiscoverFilterSections.tsx',
    '/src/components/tasks/description/descriptionBlocks.tsx',
  ], { cwd: path.resolve(__dirname, '../..'), encoding: 'utf8', stdio: 'pipe', timeout: 30_000 });
  expect(output).toContain('transformed');
}, 30_000);
