# CLAUDE.md

Everything an agent needs is in [`AGENTS.md`](AGENTS.md): read it before working here.

Claude Code specifics:

- Project skills live in [`.claude/skills/`](.claude/skills/): `make-video`, `add-mood`, `sync-app-assets`, `build-android`, `release-app`. Use them for those jobs.
- On Windows the Bash tool is Git Bash and PowerShell is also available: use `.\make`, `.\previews`, `.\gradlew.bat` in PowerShell; `sh …` scripts in Git Bash.
- Long renders (`build-assets.sh`, `previews.sh`, several `make` builds) take minutes: run them in the background and wait for the notification.
- Never publish (commit, push, share) the reference images or one-off episodes that sit next to this repo on the author's disk; `.gitignore` is an allow-list for that reason.
