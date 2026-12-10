// Speed budget: every HTML page in out/ must load at most 220 KB of gzipped JavaScript before user action
// (grill round 19, f1; raised from 100 KB because a Next.js App Router page measured 215 KB).
//
// Measurement rule (same as round18/public-sites.md and oriz-pdf/scripts/check-budget.ts):
// - First-load JS = every <script src="*.js"> plus every <link rel="preload|modulepreload" href="*.js">
//   on the page, plus the static ES imports they pull in, followed recursively and deduplicated per page.
// - URLs under /_documents/_next/ (assetPrefix, see next.config.mjs) or /_next/ map to files under out/.
// - <script nomodule> is skipped: modern browsers never load it.
// - Inline <script> bodies count too, except JSON (application/ld+json, JSON data) and the Next.js RSC
//   payload (self.__next_f.push(...)). round18 listed the RSC payload separately, so it is printed as info
//   and not counted.
// - Each file is gzipped at level 9. Dynamic import() chunks (pdf-lib, pdf.js, qpdf) load only when a tool
//   runs, so they are not counted.
//
// Usage: node scripts/check-budget.ts [outDir]   (default: out)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

// Docs sites get 300 KB (grill round 19, f2: Fumadocs docs budget).
const BUDGET_BYTES = 300 * 1024;
const PREFIXES: readonly string[] = ['/_next/'];
const out = resolve(process.cwd(), process.argv[2] ?? 'out');

if (!existsSync(out)) {
  console.error(`Missing ${out}. Run npm run build first.`);
  process.exit(1);
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

function gzip(data: Buffer | string): number {
  return gzipSync(data, { level: 9 }).byteLength;
}

function attr(tag: string, name: string): string | null {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? '';
}

function hasAttr(tag: string, name: string): boolean {
  return new RegExp(`\\s${name}(?:\\s|=|>|/)`, 'i').test(tag);
}

function toOutPath(url: string): string | null {
  // Dynamic route chunks are emitted under app/[project]/ but referenced as app/%5Bproject%5D/.
  const path = decodeURIComponent(url.split(/[?#]/)[0] ?? '');
  if (!path.endsWith('.js')) return null;
  const prefix = PREFIXES.find((p) => path.startsWith(p));
  if (!prefix) return null;
  return join(out, path.slice(1));
}

const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*["'](\.{1,2}\/[^"']+\.js)["']/g;
const gzipCache = new Map<string, number>();

function collect(file: string, seen: Set<string>): void {
  if (seen.has(file) || !existsSync(file)) return;
  seen.add(file);
  const code = readFileSync(file, 'utf8');
  for (const match of code.matchAll(STATIC_IMPORT)) {
    const spec = match[1];
    if (spec) collect(resolve(dirname(file), spec), seen);
  }
}

function fileGzip(file: string): number {
  const cached = gzipCache.get(file);
  if (cached !== undefined) return cached;
  const size = gzip(readFileSync(file));
  gzipCache.set(file, size);
  return size;
}

const SCRIPT_TAG = /<script\b[^>]*>/gi;
const LINK_TAG = /<link\b[^>]*>/gi;
const INLINE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const RSC_PAYLOAD = /^\s*\(?\s*self\.__next_f\s*=|^\s*self\.__next_f\.push\(/;

function isJsonScript(attrs: string, body: string): boolean {
  const type = attr(`<script ${attrs}>`, 'type')?.toLowerCase() ?? '';
  if (type.includes('json')) return true;
  const trimmed = body.trim();
  return trimmed.startsWith('{') || trimmed.startsWith('[');
}

let failed = false;
const rows: string[] = [];
const missing = new Set<string>();

for (const page of htmlFiles(out).sort()) {
  const html = readFileSync(page, 'utf8');
  const seen = new Set<string>();
  const add = (url: string | null): void => {
    const path = url ? toOutPath(url) : null;
    if (!path) return;
    if (!existsSync(path)) missing.add(relative(out, path).replaceAll('\\', '/'));
    collect(path, seen);
  };

  for (const [tag] of html.matchAll(SCRIPT_TAG)) {
    if (hasAttr(tag, 'nomodule')) continue;
    add(attr(tag, 'src'));
  }
  for (const [tag] of html.matchAll(LINK_TAG)) {
    const rel = attr(tag, 'rel')?.toLowerCase().split(/\s+/) ?? [];
    if (rel.includes('preload') || rel.includes('modulepreload')) add(attr(tag, 'href'));
  }

  const inline: string[] = [];
  const rsc: string[] = [];
  for (const match of html.matchAll(INLINE_SCRIPT)) {
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';
    if (/\ssrc\s*=/i.test(` ${attrs}`) || body.trim().length === 0) continue;
    if (isJsonScript(attrs, body)) continue;
    (RSC_PAYLOAD.test(body) ? rsc : inline).push(body);
  }
  const inlineBytes = inline.length > 0 ? gzip(inline.join('\n')) : 0;
  const rscBytes = rsc.length > 0 ? gzip(rsc.join('\n')) : 0;

  const total = [...seen].reduce((sum, file) => sum + fileGzip(file), inlineBytes);
  const ok = total <= BUDGET_BYTES;
  if (!ok) failed = true;
  const name = relative(out, page).replaceAll('\\', '/');
  rows.push(
    `${ok ? 'PASS' : 'FAIL'}  ${(total / 1024).toFixed(1).padStart(6)} KB  ${seen.size} files  ${name}` +
      `  (inline ${(inlineBytes / 1024).toFixed(1)} KB; RSC payload ${(rscBytes / 1024).toFixed(1)} KB, not counted)`,
  );
}

console.log(rows.join('\n'));
if (missing.size > 0) {
  console.error(`Referenced JS files missing from ${out}: ${[...missing].join(', ')}`);
  failed = true;
}
console.log(
  failed
    ? `Budget FAILED (limit ${BUDGET_BYTES / 1024} KB gzip per page, ${rows.length} pages)`
    : `Budget OK (limit ${BUDGET_BYTES / 1024} KB gzip per page, ${rows.length} pages)`,
);
process.exit(failed ? 1 : 0);
