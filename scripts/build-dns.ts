// Build DNS-ready lists from the adblock lists in custom/.
//
// Usage: node scripts/build-dns.ts [--root <dir>] [--date YYYY-MM-DD] [--check]
//
// For every custom/<group>/<name>.txt it writes output/dns/<group>/<name>/:
//   domains.txt        blocked domains, one per line (NextDNS, Pi-hole)
//   hosts.txt          blocked domains as `0.0.0.0 domain`
//   adguard-dns.txt    `||domain^` blocks and `@@||domain^` exceptions
//   allow-domains.txt  allowed domains, one per line (only if the list has exceptions)
// It also rewrites the combined output/adblock.txt, domains.txt and hosts.txt
// from custom/blocklist/, so the existing subscribe URLs keep working.
//
// A file keeps its old `Updated:` date when nothing else in it changed.
// The build fails, and writes nothing, if any rule has an invalid domain.

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  type DnsRule,
  type HeaderInfo,
  type ParsedList,
  parseList,
  renderAdguard,
  renderAllow,
  renderDomains,
  renderHosts,
  renderLegacyAdblock,
  renderLegacyDomains,
  renderLegacyHosts,
  resolveRules,
  withoutDate,
} from './lib/adblock-dns.ts';

const HOMEPAGE = 'https://github.com/chirag127/filter-lists';

interface SourceList {
  group: string;
  name: string;
  /** Path relative to the root, with forward slashes. */
  relative: string;
  parsed: ParsedList;
}

interface PlannedFile {
  file: string;
  render: (date: string) => string;
}

function findLists(root: string): SourceList[] {
  const customDir = path.join(root, 'custom');
  if (!existsSync(customDir)) throw new Error(`no custom/ folder in ${root}`);
  const lists: SourceList[] = [];
  for (const group of readdirSync(customDir, { withFileTypes: true })) {
    if (!group.isDirectory()) continue;
    for (const entry of readdirSync(path.join(customDir, group.name), { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.txt')) continue;
      const relative = `custom/${group.name}/${entry.name}`;
      const text = readFileSync(path.join(root, relative), 'utf8');
      lists.push({ group: group.name, name: entry.name.slice(0, -4), relative, parsed: parseList(text) });
    }
  }
  return lists.sort((a, b) => a.relative.localeCompare(b.relative));
}

function planList(root: string, list: SourceList): PlannedFile[] {
  const resolved = resolveRules(list.parsed.rules);
  const dir = path.join(root, 'output', 'dns', list.group, list.name);
  const title = list.parsed.title ?? `${list.group}/${list.name}`;
  const info = (date: string): HeaderInfo => ({ title, source: list.relative, date, homepage: HOMEPAGE });
  const files: PlannedFile[] = [
    { file: path.join(dir, 'adguard-dns.txt'), render: d => renderAdguard(info(d), resolved) },
  ];
  const pureAllowlist = resolved.block.length === 0 && resolved.allow.length > 0;
  if (!pureAllowlist) {
    files.push({ file: path.join(dir, 'domains.txt'), render: d => renderDomains(info(d), resolved.effectiveBlock) });
    files.push({ file: path.join(dir, 'hosts.txt'), render: d => renderHosts(info(d), resolved.effectiveBlock) });
  }
  if (resolved.effectiveAllow.length > 0) {
    files.push({
      file: path.join(dir, 'allow-domains.txt'),
      render: d => renderAllow(info(d), resolved.effectiveAllow),
    });
  }
  return files;
}

function planLegacy(root: string, lists: SourceList[]): PlannedFile[] {
  const rules: DnsRule[] = lists.filter(list => list.group === 'blocklist').flatMap(list => list.parsed.rules);
  const domains = resolveRules(rules).effectiveBlock;
  const out = path.join(root, 'output');
  return [
    { file: path.join(out, 'adblock.txt'), render: d => renderLegacyAdblock(d, HOMEPAGE, domains) },
    { file: path.join(out, 'domains.txt'), render: d => renderLegacyDomains(d, domains) },
    { file: path.join(out, 'hosts.txt'), render: d => renderLegacyHosts(d, domains) },
  ];
}

/** New file text, or undefined when only the date would change. */
function nextText(planned: PlannedFile, date: string): string | undefined {
  const fresh = planned.render(date);
  if (!existsSync(planned.file)) return fresh;
  const current = readFileSync(planned.file, 'utf8');
  return withoutDate(current) === withoutDate(fresh) ? undefined : fresh;
}

/** Output folders under output/dns that no source list produces any more. */
function staleDirs(root: string, lists: SourceList[]): string[] {
  const dnsDir = path.join(root, 'output', 'dns');
  if (!existsSync(dnsDir)) return [];
  const wanted = new Set(lists.map(list => `${list.group}/${list.name}`));
  const stale: string[] = [];
  for (const group of readdirSync(dnsDir, { withFileTypes: true })) {
    if (!group.isDirectory()) continue;
    for (const entry of readdirSync(path.join(dnsDir, group.name), { withFileTypes: true })) {
      if (entry.isDirectory() && !wanted.has(`${group.name}/${entry.name}`)) {
        stale.push(path.join(dnsDir, group.name, entry.name));
      }
    }
  }
  return stale;
}

/** Stage writes first, then restore previous files if any publication operation fails. */
function publish(changes: { file: string; text: string }[], removals: string[], root: string): void {
  if (changes.length === 0 && removals.length === 0) return;
  const staging = mkdtempSync(path.join(root, '.dns-build-'));
  const applied: { file: string; backup?: string }[] = [];
  try {
    for (const [index, change] of changes.entries()) {
      writeFileSync(path.join(staging, `new-${index}`), change.text);
    }
    for (const [index, change] of changes.entries()) {
      mkdirSync(path.dirname(change.file), { recursive: true });
      const backup = existsSync(change.file) ? path.join(staging, `old-${index}`) : undefined;
      if (backup) renameSync(change.file, backup);
      applied.push({ file: change.file, backup });
      renameSync(path.join(staging, `new-${index}`), change.file);
    }
    for (const [index, file] of removals.entries()) {
      const backup = path.join(staging, `removed-${index}`);
      renameSync(file, backup);
      applied.push({ file, backup });
    }
  } catch (error) {
    for (const entry of applied.reverse()) {
      rmSync(entry.file, { recursive: true, force: true });
      if (entry.backup) renameSync(entry.backup, entry.file);
    }
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
  rmSync(staging, { recursive: true, force: true });
}

function main(): number {
  const { values } = parseArgs({
    options: {
      root: { type: 'string', default: process.cwd() },
      date: { type: 'string', default: new Date().toISOString().slice(0, 10) },
      check: { type: 'boolean', default: false },
    },
  });
  const root = path.resolve(values.root);
  const date = values.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error(`--date must be YYYY-MM-DD, got "${date}"`);
    return 2;
  }

  const lists = findLists(root);
  let invalidCount = 0;
  for (const list of lists) {
    const resolved = resolveRules(list.parsed.rules);
    const skipped = [...list.parsed.skipped].map(([reason, n]) => `${reason} ${n}`).join(', ') || 'none';
    console.log(
      `${list.relative}: ${resolved.effectiveBlock.length} blocked, ${resolved.effectiveAllow.length} allowed, ` +
        `${list.parsed.rules.length} DNS rules read, skipped: ${skipped}`,
    );
    for (const bad of list.parsed.invalid) {
      invalidCount += 1;
      console.error(`::error file=${list.relative},line=${bad.line}::invalid domain in "${bad.text}": ${bad.reason}`);
    }
  }
  if (invalidCount > 0) {
    console.error(`${invalidCount} invalid rule(s); nothing written`);
    return 1;
  }

  const planned = [...lists.flatMap(list => planList(root, list)), ...planLegacy(root, lists)];
  const plannedFiles = new Set(planned.map(p => p.file));
  const changes = planned.flatMap(p => {
    const text = nextText(p, date);
    return text === undefined ? [] : [{ file: p.file, text }];
  });
  // Files from an older layout inside a list folder, for example hosts.txt of a list that became a pure allowlist.
  const leftovers = lists.flatMap(list => {
    const dir = path.join(root, 'output', 'dns', list.group, list.name);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .map(name => path.join(dir, name))
      .filter(file => !plannedFiles.has(file));
  });
  const stale = staleDirs(root, lists);
  const total = changes.length + leftovers.length + stale.length;

  if (values.check) {
    for (const change of changes) console.error(`out of date: ${path.relative(root, change.file)}`);
    for (const file of [...leftovers, ...stale]) console.error(`stale: ${path.relative(root, file)}`);
    console.log(total === 0 ? 'All DNS outputs are up to date' : `${total} output file(s) out of date`);
    return total === 0 ? 0 : 1;
  }

  publish(changes, [...leftovers, ...stale], root);
  console.log(
    `Built ${lists.length} lists; ${changes.length} file(s) written, ${leftovers.length + stale.length} removed`,
  );
  return 0;
}

process.exitCode = main();
