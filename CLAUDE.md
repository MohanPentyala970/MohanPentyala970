# Job Hunt Tracker — project context for Claude Code

Personal job-search tool for Mohan (QE Automation Engineer, 13+ yrs, Hyderabad). Goal: land a role at a
**product-based company in Hyderabad**, positioned as an **AI / LLM QE engineer** (Promptfoo, DeepEval,
Playwright + TypeScript, Playwright MCP, plus API/REST Assured and Selenium/Java).
He applies to ~20 jobs/day on Naukri, LinkedIn and company career portals. The tool must stay
**simple** — he explicitly does not want to learn a complex UI or maintain Excel sheets.

## What's here

```
extension/        Chrome MV3 extension = the main product (clipper popup + dashboard), all data local
web-tracker/      Single-file HTML tracker published as a claude.ai artifact (phone view only)
tests/            Playwright smoke tests + HTML fixtures (python tests/run_tests.py)
docs/INSTALL.txt  End-user install & daily-use steps
docs/job-search-plan.md  The job-search advice checklist this tool supports
```

## Architecture

- **No backend, no build step.** Plain HTML/CSS/JS, MV3. Load unpacked from `extension/`.
- **Storage:** one object in `chrome.storage.local` under key `state` (`unlimitedStorage` permission):
  ```
  state = {
    apps: [{ id, created, date (YYYY-MM-DD local), company, role, location, experience, salary,
             source, status, type, resume (resume *name*), contact, link, jd, notes,
             next, nextDate, log: [{ at: ISO, text }],
             files?: { resume?: {fileName,fileType,size}, jd?: {...} } }],   // bytes under "af:<appId>:<slot>"
    resumes: [{ id, name, target, notes, fileName, fileType, fileData (data: URL), created, auto? }],
    checks: { [prepItemId]: true },   // Prep tab checklist
    materials: [{ id, topic, name, fileName, fileType, size, created, opened? }],  // Materials tab (metadata only)
    goal: 20,                         // daily application target
    settings: { saveJdFile, lastResume, lastType }
  }
  ```
  Material file bytes live under their own keys `mat:<id>` (and per-application files under `af:<appId>:resume|jd`) (data: URL), not in `state`, so routine saves stay small;
  they are not part of the JSON backup.
  Keep these keys and ids stable — existing user data must keep loading. Change shape only with a migration in `loadState()`.
- `store.js` — shared constants (`STATUSES`, `SOURCES`, `TYPES`) and helpers (`loadState`, `saveState`,
  `todayISO`, `newId`, `normUrl`, `downloadJd`). Loaded by both popup and dashboard via `<script>`.
- `popup.js` — `extractJob()` is injected into the job page with `chrome.scripting.executeScript({func})`,
  so it **must stay self-contained** (no outer variables). Order: JSON-LD `JobPosting` → site-specific
  selectors (Naukri, LinkedIn) → generic fallback. **User-selected text always wins as the JD.**
  Duplicate detection by `normUrl(link)` (LinkedIn normalised to `/jobs/view/<id>/`); a duplicate updates the existing entry.
- `background.js` — context menus: "Save job (selected text as JD)", "Save this job" (open popup as a
  window with `?tabId=`), "Open job dashboard" on the action icon. Shortcut: Alt+Shift+S (`_execute_action`).
- `dashboard.*` — 5 tabs only: **Home** (today vs goal, 14-day bars, 4 KPIs, coming-up, prep progress),
  **Applications** (status-group chips + search, edit dialog with Resume sent / Job description file slots
  (Attach/Open/Replace; Open falls back to the Resumes-tab file or the pasted JD text) and call/interview log; extra fields under
  "More details"), **Resumes** (versions + attached file, "sent to N companies"), **Prep** (checklist), **Materials** (uploaded prep files grouped by topic; each row has Edit · Replace · Delete;
  PDF/text/images open in a new tab, Office files download).
  **Paste from Claude** (Applications tab): reads the clipboard (`clipboardRead`), falls back to a paste box, and
  merges via `mergeData()` (same as backup import). Accepts `{apps:[...]}`, an array, or one job object, even in ``` fences.
  Backup/phone-sync/CSV export live behind the "⋯" menu. Listens to `chrome.storage.onChanged` for live updates.
- "Saved (not applied)" status is excluded from applied counts everywhere.
- JD text files are written to `Downloads/JobHunt/<Company>/<Role>_<date>.txt` via `chrome.downloads`.

### Web tracker (phone view)
`web-tracker/index.html` is published at https://claude.ai/artifact/B3LGoWMhpAQjxQJ6esVDru using the
claude.ai artifact `artifact` capability: state is embedded in `<script id="state" type="application/json">`
and the page republishes itself (`claude.use("artifact").publish(html)`). Data flows extension → phone by
"⋯ → Copy for phone view" and pasting into the web tracker's Import box (merge by id / normalised link).
The artifact sandbox blocks network calls, so there is no automatic sync. Editing this file here does
**not** update the published page — it must be republished from a claude.ai chat.

## Adding a job for Mohan (he sends a JD / says "I applied to X")
Claude can't write to his Chrome storage. Reply with ONE ```json block he copies, then he clicks
**Paste from Claude** on the Applications tab. Shape: `{"apps":[{ id, company, role, date, source, status,
type, resume, contact, link, location, experience, salary, jd, notes, next, nextDate, log:[{at,text}] }]}`
(only `company` is required; give a stable `id` like `company-role-date` so re-pasting updates instead of duplicating).
Never commit his job data or resume to this repo — it is public.

## Conventions
- UI rule: **clear and simple over feature-rich.** Don't add tabs, charts or fields without a clear need;
  put rarely used things behind "More details" or the "⋯" menu.
- Render user/page data with `textContent` / `el()` helper — never `innerHTML` with data.
- Light + dark via CSS variables (`prefers-color-scheme`). Teal accent `#0f766e`.
- Delete actions use the "click again to delete" pattern (no `confirm()`).
- Keep files small and dependency-free.

## Testing
```
pip install playwright && python -m playwright install chromium
python tests/run_tests.py            # or CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
```
Fixtures are **mock** pages modelled on Naukri's class names (`jd-header-title`, `jd-header-comp-name`,
`exp`, `salary`, `location`, `dang-inner-html`) and a JSON-LD career page. **Live Naukri/LinkedIn selectors
have not been verified** — real markup changes often. When a field comes back empty on a real page, save the
page HTML as a new fixture, fix the selector in `extractJob()`, and add an assertion.

## Status / backlog
Done: extension v1.4.0 (clipper, dashboard, resumes, prep, materials, per-job files, paste-from-Claude, backup/CSV), web tracker with import.
Next (in priority order):
1. Verify extractor on live Naukri, LinkedIn (/jobs/view and /jobs/search?currentJobId=), and a few
   career portals (Workday, Greenhouse, Lever, Darwinbox); add fixtures + selector fixes.
2. Build the master ATS-friendly resume (plain single column, JD keywords) — then tailored versions.
3. Self-intro (<60s, JD keywords) and "rebuilding my career" story.
4. Prep notebooks: Playwright, Java, Promptfoo/DeepEval, API/REST Assured, Selenium.
Ideas only if asked: auto-prompt to save when "Apply" is clicked on Naukri/LinkedIn; per-JD keyword match vs resume.
