# Job Hunt Tracker

One-click Chrome extension to save job posts from Naukri, LinkedIn and career portals into a simple local dashboard
(Home · Applications · Resumes · Prep).

- One-step setup (Windows): `powershell -ExecutionPolicy Bypass -File .\setup.ps1`
- Install: see `docs/INSTALL.txt` (chrome://extensions → Developer mode → Load unpacked → `extension/`)
- Tests: `python tests/run_tests.py`
- Project context for Claude Code: `CLAUDE.md`

## First prompt to paste into Claude Code
> Read CLAUDE.md. Run the tests to confirm everything passes. Then help me with backlog item 1:
> I'll open real Naukri and LinkedIn job pages and save their HTML into tests/fixtures/ — make the
> extractor work on them and add assertions.
