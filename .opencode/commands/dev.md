---
description: "Dev server: status | start | stop | restart | log [n] | errors"
agent: build
---

Run this exact command with the shell tool and report its output verbatim, keeping
line numbers, ANSI-free error text, and file paths:

`bash .opencode/scripts/mro-dev.sh <command> <n>`

Arguments: $ARGUMENTS

Map them: one of `start`, `stop`, `restart`, `status`, `log`, `errors`. For `log`
pass the optional line count as the second argument (default 60). With no
arguments run `status`.

Signals to report:

- `external: port 3000 held by pid N` means the human is running their own
  `pnpm dev`; do not restart or kill it.
- exit 2 with `screen: absent` means nothing of ours is running, not an error.
- If `errors` output is non-empty, name the first error and the file it came from.
