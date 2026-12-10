import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type DnsRule,
  normalizeDomain,
  parseLine,
  parseList,
  renderAdguard,
  renderDomains,
  renderHosts,
  resolveRules,
} from '../scripts/lib/adblock-dns.ts';

function rule(line: string): DnsRule {
  const result = parseLine(line);
  assert.equal(result.kind, 'rule', `expected a rule for ${line}, got ${JSON.stringify(result)}`);
  if (result.kind !== 'rule') throw new Error('unreachable');
  return result.rule;
}

function skipReason(line: string): string {
  const result = parseLine(line);
  assert.equal(result.kind, 'skip', `expected a skip for ${line}, got ${JSON.stringify(result)}`);
  return result.kind === 'skip' ? result.reason : '';
}

describe('parseLine', () => {
  it('keeps plain ||domain^ rules', () => {
    assert.deepEqual(rule('||ads.example.com^'), { domain: 'ads.example.com', allow: false, important: false });
    assert.equal(rule('||cdn.example.net^|').domain, 'cdn.example.net');
  });

  it('drops cosmetic rules', () => {
    for (const line of [
      'example.com##.ad',
      '##.ad',
      'example.com#@#.ad',
      'example.com#?#div:has(> .ad)',
      'example.com#@?#div',
      'example.com#$#body { color: red }',
    ]) {
      assert.equal(skipReason(line), 'cosmetic', line);
    }
  });

  it('drops scriptlets', () => {
    assert.equal(skipReason('example.com##+js(set-constant, a, 1)'), 'scriptlet');
    assert.equal(skipReason("example.com#%#//scriptlet('abort-on-property-read', 'x')"), 'scriptlet');
  });

  it('drops rules with a path', () => {
    assert.equal(skipReason('||example.com/ads/banner.js'), 'path');
    assert.equal(skipReason('||example.com/ads^'), 'path');
    assert.equal(skipReason('||example.com^/ads'), 'path');
    assert.equal(skipReason('||example.com:8080^'), 'path');
    assert.equal(skipReason('|https://example.com/track^'), 'not-domain-anchor');
    assert.equal(skipReason('||example.com'), 'no-separator');
  });

  it('turns @@ exceptions into allow rules', () => {
    assert.deepEqual(rule('@@||ok.example.com^'), { domain: 'ok.example.com', allow: true, important: false });
    assert.deepEqual(rule('@@||ok.example.com^$important'), {
      domain: 'ok.example.com',
      allow: true,
      important: true,
    });
  });

  it('keeps $important and $all, drops other options', () => {
    assert.equal(rule('||tracker.example.org^$important').important, true);
    assert.equal(rule('||tracker.example.org^$IMPORTANT,all').important, true);
    assert.equal(rule('||tracker.example.org^$all').important, false);
    assert.equal(skipReason('||example.com^$third-party'), 'option');
    assert.equal(skipReason('||example.com^$script'), 'option');
    assert.equal(skipReason('||example.com^$important,domain=news.example'), 'option');
    assert.equal(skipReason('||example.com^$important,~third-party'), 'option');
  });

  it('rejects wildcards', () => {
    assert.equal(skipReason('||*.example.com^'), 'wildcard');
    assert.equal(skipReason('||ads*.example.com^'), 'wildcard');
    assert.equal(skipReason('@@||*.example.com^'), 'wildcard');
  });

  it('drops regex rules, IP addresses and bare text', () => {
    assert.equal(skipReason('/ads[0-9]+\\.js/'), 'regex');
    assert.equal(skipReason('||192.0.2.1^'), 'ip-address');
    assert.equal(skipReason('plain.example.com'), 'not-domain-anchor');
  });

  it('treats comments, headers and blank lines as non-rules', () => {
    assert.equal(parseLine('! comment').kind, 'comment');
    assert.equal(parseLine('[Adblock Plus 2.0]').kind, 'comment');
    assert.equal(parseLine('# hosts comment').kind, 'comment');
    assert.equal(parseLine('   ').kind, 'blank');
  });

  it('reports invalid domains', () => {
    for (const line of ['||bad_tld.c_m^', '||-bad.example.com^', '||localhost^', '||a..b.com^', '||xn--zz.com^']) {
      assert.equal(parseLine(line).kind, 'invalid', line);
    }
  });
});

describe('normalizeDomain', () => {
  it('lower-cases and strips a trailing dot', () => {
    assert.deepEqual(normalizeDomain('Ads.Example.COM.'), { domain: 'ads.example.com' });
  });

  it('converts IDN to punycode', () => {
    assert.deepEqual(normalizeDomain('bücher.example'), { domain: 'xn--bcher-kva.example' });
    assert.deepEqual(normalizeDomain('例え.jp'), { domain: 'xn--r8jz45g.jp' });
    assert.deepEqual(normalizeDomain('xn--bcher-kva.example'), { domain: 'xn--bcher-kva.example' });
  });

  it('enforces label and length limits', () => {
    assert.ok('error' in normalizeDomain(`${'a'.repeat(64)}.com`));
    assert.ok('error' in normalizeDomain(`${'a.'.repeat(127)}com`));
    assert.ok('error' in normalizeDomain('example.123'));
    assert.ok('domain' in normalizeDomain('_dmarc.example.com'));
  });
});

describe('resolveRules', () => {
  it('dedupes across case, IDN spelling and $important', () => {
    const rules = [
      '||ADS.example.com^',
      '||ads.example.com^',
      '||ads.example.com^$important',
      '||bücher.example^',
      '||xn--bcher-kva.example^',
    ].map(rule);
    const resolved = resolveRules(rules);
    assert.deepEqual(resolved.block, [
      { domain: 'ads.example.com', important: true },
      { domain: 'xn--bcher-kva.example', important: false },
    ]);
    assert.deepEqual(resolved.effectiveBlock, ['ads.example.com', 'xn--bcher-kva.example']);
  });

  it('lets an exception beat a block unless only the block is $important', () => {
    const resolved = resolveRules(
      [
        '||plain.example.com^',
        '@@||plain.example.com^',
        '||strong.example.com^$important',
        '@@||strong.example.com^',
        '||both.example.com^$important',
        '@@||both.example.com^$important',
        '@@||only-allow.example.com^',
      ].map(rule),
    );
    assert.deepEqual(resolved.effectiveBlock, ['strong.example.com']);
    // Every exception stays in the AdGuard DNS output, where $important keeps its meaning.
    assert.deepEqual(
      resolved.allow.map(entry => entry.domain),
      ['both.example.com', 'only-allow.example.com', 'plain.example.com', 'strong.example.com'],
    );
    // The plain DNS allowlist leaves out the exception that the $important block beats.
    assert.deepEqual(resolved.effectiveAllow, ['both.example.com', 'only-allow.example.com', 'plain.example.com']);
  });

  it('sorts its output', () => {
    const resolved = resolveRules(['||b.example.com^', '||a.example.com^', '||c.example.com^'].map(rule));
    assert.deepEqual(resolved.effectiveBlock, ['a.example.com', 'b.example.com', 'c.example.com']);
  });
});

describe('parseList', () => {
  it('reads the title, handles CRLF and a BOM, and counts skips and invalid lines', () => {
    const text = '﻿! Title: Demo\r\n||a.example.com^\r\nexample.com##.ad\r\n||bad_tld.c_m^\r\n';
    const parsed = parseList(text);
    assert.equal(parsed.title, 'Demo');
    assert.deepEqual(
      parsed.rules.map(r => r.domain),
      ['a.example.com'],
    );
    assert.equal(parsed.skipped.get('cosmetic'), 1);
    assert.equal(parsed.invalid.length, 1);
    assert.equal(parsed.invalid[0]?.line, 4);
  });
});

describe('renderers', () => {
  const info = {
    title: 'Demo',
    source: 'custom/blocklist/demo.txt',
    date: '2026-01-02',
    homepage: 'https://h.example',
  };
  const resolved = resolveRules(['||b.example.com^$important', '||a.example.com^', '@@||ok.example.com^'].map(rule));

  it('writes a domains file with a header', () => {
    const text = renderDomains(info, resolved.effectiveBlock);
    assert.match(text, /^# Title: Demo \(domains\)\n/);
    assert.match(text, /^# Source: custom\/blocklist\/demo\.txt$/m);
    assert.match(text, /^# Rules: 2$/m);
    assert.match(text, /^# Updated: 2026-01-02$/m);
    assert.match(text, /^# Homepage: https:\/\/h\.example$/m);
    assert.ok(text.endsWith('\na.example.com\nb.example.com\n'));
  });

  it('writes a hosts file', () => {
    assert.ok(renderHosts(info, resolved.effectiveBlock).endsWith('\n0.0.0.0 a.example.com\n0.0.0.0 b.example.com\n'));
  });

  it('writes an AdGuard DNS file with blocks and exceptions', () => {
    const text = renderAdguard(info, resolved);
    assert.match(text, /^! Title: Demo \(AdGuard DNS\)\n/);
    assert.match(text, /^! Rules: 3$/m);
    assert.ok(text.endsWith('\n||a.example.com^\n||b.example.com^$important\n@@||ok.example.com^\n'));
  });
});
