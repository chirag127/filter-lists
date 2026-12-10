// Turn adblock-syntax filter rules into rules a DNS blocker can apply.
//
// A DNS blocker only sees host names, so only rules that block (or allow)
// a whole domain survive: `||domain^`, `||domain^$important` and the
// exception form `@@||domain^`. Everything else is reported as skipped.

import { domainToASCII, domainToUnicode } from 'node:url';

/** Options that still mean "apply to the whole domain". */
const WHOLE_DOMAIN_OPTIONS = new Set(['important', 'all']);

/** Cosmetic markers: ##, #@#, #?#, #@?#, #$#, #@$#, #$?#, #@$?#, #%#, #@%#. */
const COSMETIC_MARKER = /#@?(?:\$\??|\?|%)?#/;
/** Scriptlet markers: AdGuard `#%#` and uBlock Origin `##+js(`. */
const SCRIPTLET_MARKER = /#@?%#|#@?#\+js\(/;
/** HTML filtering markers: `$$` and `$@$`. */
const HTML_FILTER_MARKER = /\$@?\$/;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const LABEL = /^[a-z0-9_-]+$/;

export type SkipReason =
  | 'cosmetic'
  | 'scriptlet'
  | 'html-filter'
  | 'regex'
  | 'not-domain-anchor'
  | 'no-separator'
  | 'path'
  | 'wildcard'
  | 'option'
  | 'ip-address';

export interface DnsRule {
  domain: string;
  allow: boolean;
  important: boolean;
}

export type LineResult =
  | { kind: 'blank' }
  | { kind: 'comment' }
  | { kind: 'rule'; rule: DnsRule }
  | { kind: 'skip'; reason: SkipReason }
  | { kind: 'invalid'; reason: string };

export type DomainResult = { domain: string } | { error: string };

/**
 * Normalize and validate one host name: lower case, no trailing dot,
 * IDN converted to punycode (ASCII), DNS label and length rules checked.
 */
export function normalizeDomain(input: string): DomainResult {
  let host = input.trim().toLowerCase();
  if (host.endsWith('.')) host = host.slice(0, -1);
  if (host === '') return { error: 'empty domain' };

  const ascii = domainToASCII(host);
  if (ascii === '') return { error: 'not a valid domain name' };
  if (ascii.length > 253) return { error: 'domain longer than 253 characters' };

  const labels = ascii.split('.');
  if (labels.length < 2) return { error: 'domain needs at least two labels' };
  for (const label of labels) {
    if (label === '') return { error: 'empty label' };
    if (label.length > 63) return { error: `label "${label}" longer than 63 characters` };
    if (!LABEL.test(label)) return { error: `label "${label}" has an invalid character` };
    if (label.startsWith('-') || label.endsWith('-')) {
      return { error: `label "${label}" starts or ends with a hyphen` };
    }
    if (label.startsWith('xn--') && domainToUnicode(label) === label) {
      return { error: `label "${label}" is not valid punycode` };
    }
  }
  const tld = labels[labels.length - 1] ?? '';
  if (/^\d+$/.test(tld)) return { error: 'top-level label is numeric' };
  if (tld.includes('_')) return { error: 'top-level label has an underscore' };
  return { domain: ascii };
}

/** Classify one line of an adblock list. */
export function parseLine(raw: string): LineResult {
  const line = raw.trim();
  if (line === '') return { kind: 'blank' };
  if (line.startsWith('!')) return { kind: 'comment' };
  if (line.startsWith('[') && line.endsWith(']')) return { kind: 'comment' };
  if (SCRIPTLET_MARKER.test(line)) return { kind: 'skip', reason: 'scriptlet' };
  if (COSMETIC_MARKER.test(line)) return { kind: 'skip', reason: 'cosmetic' };
  if (HTML_FILTER_MARKER.test(line)) return { kind: 'skip', reason: 'html-filter' };
  if (line.startsWith('#')) return { kind: 'comment' };

  const allow = line.startsWith('@@');
  const body = allow ? line.slice(2) : line;
  if (body.startsWith('/')) return { kind: 'skip', reason: 'regex' };
  if (!body.startsWith('||')) return { kind: 'skip', reason: 'not-domain-anchor' };

  const dollar = body.indexOf('$');
  const pattern = dollar === -1 ? body.slice(2) : body.slice(2, dollar);
  const optionText = dollar === -1 ? undefined : body.slice(dollar + 1);

  if (pattern.includes('*')) return { kind: 'skip', reason: 'wildcard' };
  if (pattern.includes('/') || pattern.includes('?')) return { kind: 'skip', reason: 'path' };

  let host: string;
  if (pattern.endsWith('^|')) host = pattern.slice(0, -2);
  else if (pattern.endsWith('^')) host = pattern.slice(0, -1);
  else return { kind: 'skip', reason: 'no-separator' };
  if (/[\^|]/.test(host)) return { kind: 'skip', reason: 'path' };

  let important = false;
  if (optionText !== undefined) {
    for (const option of optionText.split(',')) {
      const name = option.trim().toLowerCase();
      if (!WHOLE_DOMAIN_OPTIONS.has(name)) return { kind: 'skip', reason: 'option' };
      if (name === 'important') important = true;
    }
  }

  if (IPV4.test(host) || host.startsWith('[')) return { kind: 'skip', reason: 'ip-address' };
  if (host.includes(':')) return { kind: 'skip', reason: 'path' };

  const result = normalizeDomain(host);
  if ('error' in result) return { kind: 'invalid', reason: result.error };
  return { kind: 'rule', rule: { domain: result.domain, allow, important } };
}

export interface ParsedList {
  /** Value of the `! Title:` header, if the list has one. */
  title: string | undefined;
  rules: DnsRule[];
  skipped: Map<SkipReason, number>;
  invalid: { line: number; text: string; reason: string }[];
}

/** Parse a whole adblock list. */
export function parseList(text: string): ParsedList {
  const parsed: ParsedList = { title: undefined, rules: [], skipped: new Map(), invalid: [] };
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  lines.forEach((raw, index) => {
    const title = /^!\s*Title:\s*(.+)$/i.exec(raw.trim());
    if (title?.[1] !== undefined && parsed.title === undefined) parsed.title = title[1].trim();
    const result = parseLine(raw);
    if (result.kind === 'rule') parsed.rules.push(result.rule);
    else if (result.kind === 'skip') {
      parsed.skipped.set(result.reason, (parsed.skipped.get(result.reason) ?? 0) + 1);
    } else if (result.kind === 'invalid') {
      parsed.invalid.push({ line: index + 1, text: raw.trim(), reason: result.reason });
    }
  });
  return parsed;
}

export interface Entry {
  domain: string;
  important: boolean;
}

export interface ResolvedList {
  /** Every blocking rule, deduped and sorted (for the AdGuard DNS file). */
  block: Entry[];
  /** Every exception rule, deduped and sorted. */
  allow: Entry[];
  /** Domains a DNS blocker should block: blocks minus exceptions that win. */
  effectiveBlock: string[];
  /** Domains a DNS allowlist should hold: exceptions not beaten by an `$important` block. */
  effectiveAllow: string[];
}

function collect(rules: DnsRule[], allow: boolean): Map<string, boolean> {
  const map = new Map<string, boolean>();
  for (const rule of rules) {
    if (rule.allow !== allow) continue;
    map.set(rule.domain, (map.get(rule.domain) ?? false) || rule.important);
  }
  return map;
}

function sortedEntries(map: Map<string, boolean>): Entry[] {
  return [...map.keys()].sort().map(domain => ({ domain, important: map.get(domain) ?? false }));
}

/**
 * Dedupe and sort, then apply exceptions the way an ad blocker does: an
 * exception wins over a block, unless only the block is `$important`.
 */
export function resolveRules(rules: DnsRule[]): ResolvedList {
  const block = collect(rules, false);
  const allow = collect(rules, true);
  const blockWins = (domain: string): boolean =>
    !allow.has(domain) || ((block.get(domain) ?? false) && !(allow.get(domain) ?? false));
  const effectiveBlock = [...block.keys()].filter(blockWins).sort();
  const effectiveAllow = [...allow.keys()].filter(domain => !block.has(domain) || !blockWins(domain)).sort();
  return { block: sortedEntries(block), allow: sortedEntries(allow), effectiveBlock, effectiveAllow };
}

export interface HeaderInfo {
  title: string;
  source: string;
  date: string;
  homepage: string;
}

function header(prefix: string, info: HeaderInfo, suffix: string, description: string, count: number): string[] {
  return [
    `${prefix} Title: ${info.title} (${suffix})`,
    `${prefix} Description: ${description}`,
    `${prefix} Source: ${info.source}`,
    `${prefix} Rules: ${count}`,
    `${prefix} Updated: ${info.date}`,
    `${prefix} Homepage: ${info.homepage}`,
  ];
}

function file(lines: string[]): string {
  return `${lines.join('\n')}\n`;
}

/** One domain per line, for NextDNS and Pi-hole. */
export function renderDomains(info: HeaderInfo, domains: string[]): string {
  const description = 'Blocked domains for DNS blockers such as NextDNS and Pi-hole. One domain per line.';
  return file([...header('#', info, 'domains', description, domains.length), ...domains]);
}

/** Hosts file format: `0.0.0.0 domain`. */
export function renderHosts(info: HeaderInfo, domains: string[]): string {
  const description = 'Blocked domains in hosts file format.';
  return file([
    ...header('#', info, 'hosts', description, domains.length),
    ...domains.map(domain => `0.0.0.0 ${domain}`),
  ]);
}

/** Allowed domains, one per line, for NextDNS and Pi-hole allowlists. */
export function renderAllow(info: HeaderInfo, domains: string[]): string {
  const description = 'Allowed domains for DNS allowlists such as NextDNS and Pi-hole. One domain per line.';
  return file([...header('#', info, 'allowlist domains', description, domains.length), ...domains]);
}

/** AdGuard DNS syntax: `||domain^` blocks and `@@||domain^` exceptions. */
export function renderAdguard(info: HeaderInfo, resolved: ResolvedList): string {
  const option = (entry: Entry): string => (entry.important ? '$important' : '');
  const lines = [
    ...resolved.block.map(entry => `||${entry.domain}^${option(entry)}`),
    ...resolved.allow.map(entry => `@@||${entry.domain}^${option(entry)}`),
  ];
  const description = 'DNS-level rules for AdGuard DNS, AdGuard Home and other DNS filters.';
  return file([...header('!', info, 'AdGuard DNS', description, lines.length), '! Expires: 1 day', ...lines]);
}

const LEGACY_RAW = 'https://raw.githubusercontent.com/chirag127/filter-lists/main/output/adblock.txt';

/** The combined `output/adblock.txt`, in the format earlier builds published. */
export function renderLegacyAdblock(date: string, homepage: string, domains: string[]): string {
  return file([
    '! Title: chirag127 Custom Filter List',
    '! Description: Custom DNS blocklist supplementing OISD + AdGuard defaults',
    `! Homepage: ${homepage}`,
    `! Raw: ${LEGACY_RAW}`,
    '! License: MIT',
    '! Expires: 1 day',
    `! Updated: ${date}`,
    '! Note: Only contains domains NOT in OISD (full) or AdGuard DNS Filter',
    ...domains.map(domain => `||${domain}^`),
  ]);
}

/** The combined `output/domains.txt`, in the format earlier builds published. */
export function renderLegacyDomains(date: string, domains: string[]): string {
  return file([
    '# chirag127 Custom Filter List — plain domains',
    `# Updated: ${date}`,
    '# Only supplements OISD + AdGuard defaults',
    ...domains,
  ]);
}

/** The combined `output/hosts.txt`, in the format earlier builds published. */
export function renderLegacyHosts(date: string, domains: string[]): string {
  return file([
    '# chirag127 Custom Filter List — hosts format',
    `# Updated: ${date}`,
    ...domains.map(domain => `0.0.0.0 ${domain}`),
  ]);
}

/** Text with the `Updated:` line blanked, to compare files across dates. */
export function withoutDate(text: string): string {
  return text.replace(/^([!#] Updated: ).*$/m, '$1');
}
