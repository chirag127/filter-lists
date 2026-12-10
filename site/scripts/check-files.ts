// Cloudflare allows 20,000 asset files per deployment on the Free plan. Fail well before that.
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const LIMIT = 19_000;
const out = resolve(process.cwd(), process.argv[2] ?? 'out');
if (!existsSync(out)) {
  console.error(`Missing ${out}. Run npm run build first.`);
  process.exit(1);
}

function count(dir: string): number {
  return readdirSync(dir, { withFileTypes: true }).reduce(
    (sum, entry) => sum + (entry.isDirectory() ? count(join(dir, entry.name)) : 1),
    0,
  );
}

const files = count(out);
if (files > LIMIT) {
  console.error(`File count FAILED: ${files} files in out/ (limit ${LIMIT}).`);
  process.exit(1);
}
console.log(`File count OK: ${files} files in out/ (limit ${LIMIT}).`);
