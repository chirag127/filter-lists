---
type: Reference
description: Repository commands with healthy output.
tags: [commands, typescript, node]
generated: {by: claude-code, at: 2026-12-10}
---

# Commands

Node 24 or later runs the TypeScript files directly. Run `npm ci` once.

## Build outputs

```bash
npm run build            # node scripts/build-dns.ts
node scripts/build-dns.ts --date 2026-12-10 --root <dir>
```

Healthy output (verified 2026-12-10):

```text
custom/allowlist/global.txt: 0 blocked, 57 allowed, 57 DNS rules read, skipped: none
custom/blocklist/ads.txt: 0 blocked, 0 allowed, 0 DNS rules read, skipped: none
custom/blocklist/analytics.txt: 29 blocked, 0 allowed, 29 DNS rules read, skipped: none
custom/blocklist/microsoft.txt: 17 blocked, 0 allowed, 17 DNS rules read, skipped: none
custom/blocklist/misc.txt: 3 blocked, 0 allowed, 3 DNS rules read, skipped: none
custom/blocklist/mobile.txt: 38 blocked, 0 allowed, 38 DNS rules read, skipped: none
custom/blocklist/paywall.txt: 30 blocked, 0 allowed, 30 DNS rules read, skipped: none
custom/blocklist/social.txt: 12 blocked, 0 allowed, 12 DNS rules read, skipped: none
Built 8 lists; 0 file(s) written, 0 removed
```

An invalid domain prints `::error file=...,line=...::invalid domain ...` and exits 1.

## Check, test, lint

| Command | Healthy output |
|---------|----------------|
| `npm run check` | `All DNS outputs are up to date`, exit 0 |
| `npm test` | `ℹ tests 28`, `ℹ fail 0` |
| `npm run lint` | `Checked 9 files ... No fixes applied.` |
