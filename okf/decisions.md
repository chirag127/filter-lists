---
type: Policy
description: Decisions evident in the repository content.
tags: [decisions]
generated: {by: claude-code, at: 2026-12-07}
---

# Decisions

- Only entries missing from OISD Full and AdGuard DNS Filter are kept. Enable those defaults first.
- `output/` is generated and committed; CI rejects drift.
- NextDNS exports are sanitized: profile IDs and device names removed.
