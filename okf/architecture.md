---
type: Architecture
description: How the adblock source lists become combined and per-list DNS outputs.
tags: [architecture, dns, build]
generated: {by: claude-code, at: 2026-12-10}
---

# Architecture

- Source: `custom/<group>/<name>.txt` in adblock syntax. Groups today: `blocklist` (7 lists) and `allowlist` (`global.txt`). Lines starting with `!` are comments.
- Parser: `scripts/lib/adblock-dns.ts`. It keeps only rules a DNS blocker can apply: `||domain^`, `||domain^|`, and the options `$important` and `$all`. `@@||domain^` exceptions become allow entries. Cosmetic rules, scriptlets, paths, ports, wildcards, regex, IP addresses and other options are counted as skipped.
- Validation: lower case, trailing dot removed, IDN converted to punycode with `node:url` `domainToASCII`, then label rules (1 to 63 chars, `[a-z0-9_-]`, no edge hyphen, valid `xn--`) and a 253-char limit. A non-numeric TLD without `_` and at least two labels are required. Any invalid domain fails the build before anything is written.
- Exceptions: an exception removes a domain from the block files unless only the block is `$important`. The AdGuard DNS file keeps every rule and its `$important`.
- Build: `scripts/build-dns.ts` writes `output/dns/<group>/<name>/` with `domains.txt`, `hosts.txt`, `adguard-dns.txt` and, when the list has exceptions, `allow-domains.txt`. A pure allowlist gets no `domains.txt` or `hosts.txt`. Each file has a header with Title, Description, Source, Rules, Updated and Homepage.
- Legacy outputs: the same build rewrites `output/adblock.txt`, `output/domains.txt` and `output/hosts.txt` from `custom/blocklist/` in the format the old `scripts/build.py` used, so the existing subscribe URLs keep working.
- Dates: a file keeps its old `Updated:` date when nothing else in it changed, so reruns make no diff.
- CI: `.github/workflows/dns-lists.yml` runs on pushes to `main` and pull requests that touch `custom/**/*.txt`, `scripts/`, `tests/`, the package files or the workflow, and on `workflow_dispatch`. It runs `npm ci`, tests, lint and build. On pushes and manual runs it commits changed `output/` files as `github-actions[bot]`. Actions are pinned to commit SHAs (checkout v7.0.1, setup-node v7.2.0).
- Site: `.github/workflows/site.yml` deploys `site/` to https://filter-lists.oriz.in/.
