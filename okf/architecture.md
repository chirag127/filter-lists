---
type: Architecture
description: How custom block lists become the three published output formats.
tags: [architecture, dns, build]
generated: {by: claude-code, at: 2026-12-07}
---

# Architecture

Files below are in commit `5b29e4f`; `HEAD` has an emptied tree.

- Source: `custom/blocklist/*.txt` in `||domain^` syntax. Lines starting with `!` are comments.
- Allowlist: `custom/allowlist/global.txt`. It is published as is; build.py does not read it.
- Build: `scripts/build.py` dedupes and sorts domains, then writes `output/adblock.txt`, `output/domains.txt` and `output/hosts.txt` (`0.0.0.0 domain`).
- The `Updated` header date is a hardcoded `DATE` constant in build.py.
- `nextdns/config/`: six sanitized NextDNS profile exports.
- `docs/`: setup guides for NextDNS, AdGuard DNS/Home/extension, uBlock Origin, Pi-hole.
- CI workflows: validate, megalinter, prerelease, deploy-gh-pages. Site: https://filter-lists.oriz.in/ (CNAME).
