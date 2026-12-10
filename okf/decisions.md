---
type: Policy
description: Decisions evident in the repository content.
tags: [decisions]
generated: {by: claude-code, at: 2026-12-10}
---

# Decisions

- Only entries missing from OISD Full and AdGuard DNS Filter are kept. Enable those defaults first.
- `output/` is generated and committed. CI rebuilds it and commits changes with a bot commit.
- 2026-12-10: the Python `scripts/build.py` was replaced by the TypeScript builder `scripts/build-dns.ts` (Node 24, no runtime dependencies). It adds per-list DNS outputs under `output/dns/` and keeps the three combined files at their old paths.
- 2026-12-10: `custom/` and `output/` were restored from the public tag `snapshot-2026.08.20-0804`, after the commit "chore: sync before VM migration" had emptied the tree.
- 2026-12-10: an exception beats a block in the DNS block files unless only the block is `$important`, matching how ad blockers resolve them.
- NextDNS exports are sanitized: profile IDs and device names removed.
