# filter-lists

[![Stars](https://img.shields.io/github/stars/chirag127/filter-lists?style=flat&logo=github)](https://github.com/chirag127/filter-lists/stargazers)
[![License](https://img.shields.io/github/license/chirag127/filter-lists?style=flat)](LICENSE)
[![Site](https://img.shields.io/badge/site-live-brightgreen?style=flat)](https://filter-lists.oriz.in/)

Personal DNS + browser filter lists. Custom additions that supplement OISD and AdGuard DNS defaults.

## Live Site

**https://filter-lists.oriz.in/**

## Philosophy

**Default lists first.** OISD (full) + AdGuard DNS Filter cover ~99% of blocking.
This repo contains **only the custom entries not in those defaults**.

### Enable these defaults everywhere first

| List | URL |
|------|-----|
| OISD Full | `https://big.oisd.nl` |
| AdGuard DNS Filter | `https://adguardteam.github.io/AdGuardSDNSFilter/Filters/filter.txt` |

Then subscribe to the custom list below.

## Subscription URLs

These combined lists hold every domain from `custom/blocklist/`.

| Format | URL | Compatible with |
|--------|-----|-----------------|
| Adblock syntax | `https://raw.githubusercontent.com/chirag127/filter-lists/main/output/adblock.txt` | AdGuard (all), uBlock Origin, Pi-hole v6 |
| Plain domains | `https://raw.githubusercontent.com/chirag127/filter-lists/main/output/domains.txt` | NextDNS custom, most resolvers |
| Hosts file | `https://raw.githubusercontent.com/chirag127/filter-lists/main/output/hosts.txt` | /etc/hosts, Pi-hole, AdGuard Home |

## DNS lists per source list

Each source list in `custom/<group>/<name>.txt` also gets its own DNS-ready files in
`output/dns/<group>/<name>/`. The base URL is
`https://raw.githubusercontent.com/chirag127/filter-lists/main/output/dns/<group>/<name>/`.

| File | Format | Use with |
|------|--------|----------|
| `domains.txt` | One blocked domain per line | NextDNS, Pi-hole |
| `hosts.txt` | `0.0.0.0 domain` | Hosts file, Pi-hole, AdGuard Home |
| `adguard-dns.txt` | `\|\|domain^` blocks and `@@\|\|domain^` exceptions | AdGuard DNS, AdGuard Home |
| `allow-domains.txt` | One allowed domain per line | NextDNS and Pi-hole allowlists (only for lists with exceptions) |

Example: `output/dns/blocklist/paywall/domains.txt`.
A pure allowlist, such as `custom/allowlist/global.txt`, gets only `adguard-dns.txt` and `allow-domains.txt`.

Only rules a DNS blocker can apply are kept:

- Kept: `||domain^`, `||domain^$important`, `||domain^|` and `$all`.
- Exceptions: `@@||domain^` become allowlist entries. An exception removes the domain from the
  block files, unless only the block rule is `$important`.
- Dropped: cosmetic rules (`##`, `#@#`, `#?#`, `#$#`), scriptlets (`##+js(`, `#%#`), rules with a
  path or port, wildcards, regex rules, IP addresses, and any other `$` option such as
  `$third-party` or `$domain=`.
- Domains are lower-cased, IDN is converted to punycode, and duplicates are removed. The output is sorted.
- An invalid domain fails the build, and nothing is written.

## Custom allowlist

```
https://raw.githubusercontent.com/chirag127/filter-lists/main/custom/allowlist/global.txt
```

## Repository structure

```
filter-lists/
├── custom/
│   ├── blocklist/           — source lists in adblock syntax (edit these)
│   └── allowlist/
│       └── global.txt       — always-allow list
├── output/                  — generated; do not edit
│   ├── adblock.txt          — combined block list (adblock syntax)
│   ├── domains.txt          — combined block list (plain domains)
│   ├── hosts.txt            — combined block list (hosts format)
│   └── dns/<group>/<name>/  — DNS-ready files per source list
├── scripts/
│   ├── build-dns.ts         — builds output/ from custom/
│   └── lib/adblock-dns.ts   — rule parser, validator and renderers
└── tests/                   — node --test suites and fixtures
```

## Build, test and lint

Node 24 or later. Run `npm ci` once.

| Command | What it does |
|---------|--------------|
| `npm run build` | Rebuild `output/` from `custom/` |
| `npm run check` | Exit 1 if `output/` is out of date |
| `npm test` | Run the tests |
| `npm run lint` | Biome and `tsc --noEmit` |

A file keeps its old `Updated:` date when nothing else in it changed.
The GitHub Action `.github/workflows/dns-lists.yml` runs the tests, lint and build on every push
to `main` that changes a source list or the scripts. It commits changed outputs back with a bot commit.

## License

MIT

## Knowledge

See [okf/index.md](okf/index.md).
