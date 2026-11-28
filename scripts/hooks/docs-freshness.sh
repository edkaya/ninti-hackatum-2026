#!/usr/bin/env bash
# Stop hook shared by Claude Code (.claude/settings.json) and Codex (.codex/hooks.json).
# If code changed (uncommitted) but no docs changed, ask Claude to check the
# "Keep docs fresh" map in AGENTS.md before finishing. Fires at most once per stop cycle.
input=$(cat)
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then exit 0; fi

root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}"
cd "${root:-.}" || exit 0
changed=$(git status --porcelain -uall 2>/dev/null | cut -c4- | sed 's/.* -> //')
[ -z "$changed" ] && exit 0

code=$(printf '%s\n' "$changed" | grep -E '^(apps|packages|data/cases)/' | head -5)
docs=$(printf '%s\n' "$changed" | grep -E '^(docs/|AGENTS\.md|README\.md|LEARNINGS\.md|\.env\.example)')

if [ -n "$code" ] && [ -z "$docs" ]; then
  files=$(printf '%s' "$code" | tr '\n' ' ')
  printf '{"decision":"block","reason":"Code changed (%s) but no docs were updated. Check the \\"Keep docs fresh\\" map in AGENTS.md and update the affected docs. If no doc is affected, say so in one line and finish."}\n' "$files"
fi
exit 0
