# filter-lists Agent Instructions

## Scope

This repository (`chirag127/filter-lists`) maintains personal DNS and browser filter lists supplementing OISD Full and AdGuard DNS defaults, and a TypeScript builder that turns them into DNS-ready lists.

- Default branch: `main`.
- Preserve existing Git history and working-tree state; do not perform destructive Git operations (`checkout`, `reset`, `commit`, or `push`) unless explicitly authorized.
- Source lists live in `custom/` (adblock syntax). Everything in `output/` is generated; never edit it by hand.
- Do not move `output/adblock.txt`, `output/domains.txt`, `output/hosts.txt` or `custom/allowlist/global.txt`: they are published subscribe URLs.
- The `site/` folder is managed separately.

## Commands

Node 24 or later. Run `npm ci` first.

| Command | Healthy output |
|---------|----------------|
| `npm run build` | One line per list, then `Built 8 lists; N file(s) written, M removed` |
| `npm run check` | `All DNS outputs are up to date` (exit 0) |
| `npm test` | `ℹ fail 0` |
| `npm run lint` | `Checked 9 files ... No fixes applied.` and no tsc errors |

See `okf/commands.md` for details.
