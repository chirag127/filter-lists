// Tiny static server for out/ that mimics Workers static assets with
// html_handling "auto-trailing-slash" and not_found_handling "404-page".
// Used by Playwright (wrangler dev needs workerd, which does not run on every host).
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const root = resolve(process.cwd(), process.argv[2] ?? 'out');
const port = Number(process.env.PORT ?? 4322);

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.bcmap': 'application/octet-stream',
  '.pfb': 'application/octet-stream',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

function send(res: import('node:http').ServerResponse, path: string, status = 200): void {
  const headers: Record<string, string> = {
    'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
  };
  const stream = createReadStream(path);
  stream.on('error', () => res.destroy());
  res.writeHead(status, headers);
  stream.pipe(res);
}

if (!existsSync(root)) {
  console.error(`Missing ${root}. Run npm run build first.`);
  process.exit(1);
}

createServer((req, res) => {
  let url: URL;
  let pathname: string;
  try {
    url = new URL(req.url ?? '/', 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end('Bad path');
    return;
  }
  const target = join(root, pathname);
  const fromRoot = relative(root, target);
  if (
    pathname.includes('\0') ||
    fromRoot === '..' ||
    fromRoot.startsWith(`..${sep}`) ||
    isAbsolute(fromRoot)
  ) {
    res.writeHead(400).end('Bad path');
    return;
  }
  if (pathname.endsWith('/') && isFile(join(target, 'index.html'))) {
    send(res, join(target, 'index.html'));
    return;
  }
  if (isFile(target)) {
    send(res, target);
    return;
  }
  if (!pathname.endsWith('/') && isFile(join(target, 'index.html'))) {
    res.writeHead(307, { location: `${pathname}/${url.search}` }).end();
    return;
  }
  if (isFile(`${target}.html`)) {
    send(res, `${target}.html`);
    return;
  }
  const notFound = join(root, '404.html');
  if (isFile(notFound)) send(res, notFound, 404);
  else res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
}).listen(port, '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${port}/`);
});
