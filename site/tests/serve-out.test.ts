import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { type IncomingMessage, request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

async function withPreview(run: (port: number) => Promise<void>, with404 = true) {
  const fixture = mkdtempSync(join(tmpdir(), 'filter-preview-'));
  const root = join(fixture, 'out');
  mkdirSync(root);
  mkdirSync(join(fixture, 'out-private'));
  mkdirSync(join(root, 'guide'));
  writeFileSync(join(root, 'index.html'), 'Home');
  writeFileSync(join(root, 'guide', 'index.html'), 'Guide');
  writeFileSync(join(fixture, 'out-private', 'secret.txt'), 'synthetic private value');
  if (with404) writeFileSync(join(root, '404.html'), 'Missing page');
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const address = reservation.address();
  if (!address || typeof address === 'string') throw new Error('No preview port');
  const closed = once(reservation, 'close');
  reservation.close();
  await closed;
  const child = spawn(process.execPath, [resolve('scripts/serve-out.ts'), root], {
    env: { ...process.env, PORT: String(address.port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(() => {
        throw new Error(`Preview exited: ${stderr}`);
      }),
    ]);
    await run(address.port);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, 'exit');
    }
    rmSync(fixture, { recursive: true, force: true });
  }
}

async function get(port: number, path: string): Promise<{ status: number; body: string; location?: string }> {
  const req = request({ host: '127.0.0.1', port, path });
  const response = once(req, 'response');
  req.end();
  const [res] = (await response) as [IncomingMessage];
  let body = '';
  res.setEncoding('utf8');
  res.on('data', (chunk) => {
    body += chunk;
  });
  await once(res, 'end');
  return { status: res.statusCode ?? 0, body, location: res.headers.location };
}

describe('static preview', () => {
  it('keeps pages, trailing-slash redirects and the custom 404 working', async () => {
    await withPreview(async (port) => {
      expect(await get(port, '/')).toMatchObject({ status: 200, body: 'Home' });
      expect(await get(port, '/guide?view=all')).toMatchObject({ status: 307, location: '/guide/?view=all' });
      expect(await get(port, '/missing')).toMatchObject({ status: 404, body: 'Missing page' });
    });
  });

  it('rejects encoded traversal to a sibling sharing the output prefix', async () => {
    await withPreview(async (port) => {
      expect(await get(port, '/..%2fout-private%2fsecret.txt')).toMatchObject({ status: 400 });
      expect(await get(port, '/')).toMatchObject({ status: 200, body: 'Home' });
    });
  });

  it('rejects malformed URL escapes without terminating the preview', async () => {
    await withPreview(async (port) => {
      expect(await get(port, '/%E0%A4%A')).toMatchObject({ status: 400 });
      expect(await get(port, '/')).toMatchObject({ status: 200, body: 'Home' });
    });
  });

  it('returns 404 without terminating when no custom 404 file exists', async () => {
    await withPreview(async (port) => {
      expect(await get(port, '/missing')).toMatchObject({ status: 404 });
      expect(await get(port, '/')).toMatchObject({ status: 200, body: 'Home' });
    }, false);
  });
});
