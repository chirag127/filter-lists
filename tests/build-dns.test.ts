import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '..', 'scripts', 'build-dns.ts');
const temps: string[] = [];

after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

function copyFixture(name: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'filter-lists-test-'));
  temps.push(dir);
  cpSync(path.join(here, name), dir, { recursive: true });
  return dir;
}

function build(root: string, ...args: string[]) {
  return spawnSync(process.execPath, [script, '--root', root, ...args], { encoding: 'utf8' });
}

function read(root: string, relative: string): string {
  return readFileSync(path.join(root, relative), 'utf8');
}

function body(text: string, comment: string): string[] {
  return text.split('\n').filter(line => line !== '' && !line.startsWith(comment));
}

describe('build-dns', () => {
  const root = copyFixture('fixtures');
  const first = build(root, '--date', '2026-01-02');

  it('succeeds and reports counts per list', () => {
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /custom\/blocklist\/mixed\.txt: 5 blocked, 2 allowed/);
    assert.match(first.stdout, /custom\/allowlist\/global\.txt: 0 blocked, 2 allowed/);
  });

  it('writes per-list domains, hosts and AdGuard DNS files', () => {
    const expected = [
      'ads.example.com',
      'cdn.example.net',
      'tracker.example.org',
      'trailing-dot.example.com',
      'xn--bcher-kva.example',
    ];
    // blocked-then-allowed is removed by its exception; only the five above and none of the dropped rules stay.
    const domains = body(read(root, 'output/dns/blocklist/mixed/domains.txt'), '#');
    assert.deepEqual(domains, expected.sort());
    const hosts = body(read(root, 'output/dns/blocklist/mixed/hosts.txt'), '#');
    assert.deepEqual(
      hosts,
      expected.map(d => `0.0.0.0 ${d}`),
    );
    const adguard = body(read(root, 'output/dns/blocklist/mixed/adguard-dns.txt'), '!');
    assert.deepEqual(adguard, [
      '||ads.example.com^$important',
      '||blocked-then-allowed.example.com^',
      '||cdn.example.net^',
      '||tracker.example.org^$important',
      '||trailing-dot.example.com^',
      '||xn--bcher-kva.example^',
      '@@||allowed.example.com^',
      '@@||blocked-then-allowed.example.com^',
    ]);
    const allow = body(read(root, 'output/dns/blocklist/mixed/allow-domains.txt'), '#');
    assert.deepEqual(allow, ['allowed.example.com', 'blocked-then-allowed.example.com']);
  });

  it('writes headers with title, source, count, date and homepage', () => {
    const text = read(root, 'output/dns/blocklist/mixed/domains.txt');
    assert.match(text, /^# Title: Fixture Mixed List \(domains\)$/m);
    assert.match(text, /^# Source: custom\/blocklist\/mixed\.txt$/m);
    assert.match(text, /^# Rules: 5$/m);
    assert.match(text, /^# Updated: 2026-01-02$/m);
    assert.match(text, /^# Homepage: https:\/\/github\.com\/chirag127\/filter-lists$/m);
  });

  it('writes only allowlist files for a pure allowlist', () => {
    assert.equal(existsSync(path.join(root, 'output/dns/allowlist/global/domains.txt')), false);
    assert.equal(existsSync(path.join(root, 'output/dns/allowlist/global/hosts.txt')), false);
    assert.deepEqual(body(read(root, 'output/dns/allowlist/global/allow-domains.txt'), '#'), [
      'also-good.example.org',
      'good.example.com',
    ]);
    assert.deepEqual(body(read(root, 'output/dns/allowlist/global/adguard-dns.txt'), '!'), [
      '@@||also-good.example.org^$important',
      '@@||good.example.com^',
    ]);
  });

  it('keeps the combined legacy outputs in their old format', () => {
    assert.deepEqual(body(read(root, 'output/domains.txt'), '#'), [
      'ads.example.com',
      'cdn.example.net',
      'tracker.example.org',
      'trailing-dot.example.com',
      'xn--bcher-kva.example',
    ]);
    assert.match(read(root, 'output/adblock.txt'), /^! Title: chirag127 Custom Filter List\n/);
    assert.match(read(root, 'output/hosts.txt'), /\n0\.0\.0\.0 ads\.example\.com\n/);
  });

  it('changes nothing on a later run when only the date differs', () => {
    const before = read(root, 'output/dns/blocklist/mixed/domains.txt');
    const second = build(root, '--date', '2026-02-03');
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /0 file\(s\) written/);
    assert.equal(read(root, 'output/dns/blocklist/mixed/domains.txt'), before);
    const check = build(root, '--check');
    assert.equal(check.status, 0, check.stderr);
  });

  it('--check fails when a source list changed', () => {
    const changed = copyFixture('fixtures');
    assert.equal(build(changed, '--date', '2026-01-02').status, 0);
    cpSync(path.join(here, 'fixtures-invalid', 'custom', 'blocklist', 'bad.txt'), path.join(changed, 'x.txt'));
    rmSync(path.join(changed, 'custom', 'allowlist'), { recursive: true });
    const check = build(changed, '--check');
    assert.equal(check.status, 1);
    assert.match(check.stderr, /stale: output[\\/]dns[\\/]allowlist[\\/]global/);
  });
});

describe('build-dns failed publication', () => {
  function snapshot(root: string): Record<string, string> {
    return Object.fromEntries(
      readdirSync(path.join(root, 'output'), { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => {
          const file = path.join(entry.parentPath, entry.name);
          return [path.relative(root, file), readFileSync(file, 'utf8')];
        }),
    );
  }

  for (const operation of ['writeFileSync', 'renameSync']) {
    it(`preserves the previous output when ${operation} fails during a rebuild`, () => {
      const root = copyFixture('fixtures');
      assert.equal(build(root, '--date', '2026-01-02').status, 0);
      const before = snapshot(root);
      writeFileSync(path.join(root, 'custom/blocklist/mixed.txt'), '||new.example.test^\n');
      const preload = path.join(root, 'fail-io.mjs');
      writeFileSync(
        preload,
        `
        import fs from 'node:fs';
        import { syncBuiltinESMExports } from 'node:module';
        const original = fs.${operation};
        let calls = 0;
        fs.${operation} = (...args) => {
          if (++calls === 2) throw new Error('synthetic publication failure');
          return original(...args);
        };
        syncBuiltinESMExports();
      `,
      );
      const result = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, script, '--root', root], {
        encoding: 'utf8',
      });
      assert.notEqual(result.status, 0, result.stdout);
      assert.match(result.stderr, /synthetic publication failure/);
      assert.deepEqual(snapshot(root), before);
    });
  }
});

describe('build-dns with invalid domains', () => {
  it('fails, names each bad line and writes nothing', () => {
    const root = copyFixture('fixtures-invalid');
    const result = build(root, '--date', '2026-01-02');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /::error file=custom\/blocklist\/bad\.txt,line=3::invalid domain/);
    assert.match(result.stderr, /::error file=custom\/blocklist\/bad\.txt,line=4::invalid domain/);
    assert.equal(existsSync(path.join(root, 'output')), false);
  });
});
