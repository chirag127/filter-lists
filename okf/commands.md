---
type: Reference
description: Repository commands with healthy output.
tags: [commands, python]
generated: {by: claude-code, at: 2026-12-07}
---

# Commands

Run from a checkout of commit `5b29e4f`. Python 3, no dependencies.

## Build outputs

```bash
python scripts/build.py
```

Healthy output (verified 2026-12-07 on an archive of `5b29e4f`):

```text
Built 129 domains into output/
```

## Strip NextDNS wildcards

```bash
python scripts/strip-wildcards.py <src> <dst>
```

Healthy output: `Wrote <N> lines to <dst>`. Without two args it prints usage and exits 1. Not run.
