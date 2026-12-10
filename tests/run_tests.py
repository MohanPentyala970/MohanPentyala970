"""Smoke tests for the Job Hunt Tracker extension.

Run from the repo root:
    pip install playwright && python -m playwright install chromium
    python tests/run_tests.py

Optional: set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
Covers: page extractor on Naukri-like and JSON-LD fixtures, dashboard load with
sample data, editing an application (status change + call note logged).
Screenshots go to tests/out/.
"""
import asyncio, functools, http.server, os, shutil, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
FIX = ROOT / "tests" / "fixtures"
OUT = ROOT / "tests" / "out"
PROFILE = ROOT / ".test-profile"
PORT = 8765
failures = []

def check(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + (f"  -> {detail}" if detail and not cond else ""))
    if not cond: failures.append(name)

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=str(FIX))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()

def extractor_source():
    src = (EXT / "popup.js").read_text(encoding="utf-8")
    fn = src[: src.index("function sourceFromHost")]
    # Let tests pretend to be on naukri.com while served from localhost
    return fn.replace("const host = location.hostname", "const host = window.__H || location.hostname")

SAMPLE = """(() => {
  const t = todayISO(), y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const mk = (c, r, s, src, d, res, nx, nd) => ({ id: newId(), company: c, role: r, status: s, source: src, date: d, resume: res,
    next: nx || '', nextDate: nd || '', link: 'https://example.com/' + c, log: [] });
  const apps = [mk('Acme', 'QA Lead', 'Interview scheduled', 'Naukri', y, 'Master_v1', 'L1 round', t),
                mk('Globex', 'SDET II', 'Applied', 'LinkedIn', t, 'AI_QE_v1'),
                mk('Initech', 'Senior QE', 'Rejected', 'Naukri', y, 'Master_v1')];
  return chrome.storage.local.set({ state: { apps, resumes: [{ id: 'r1', name: 'Master_v1' }, { id: 'r2', name: 'AI_QE_v1' }],
    checks: { r1: true }, goal: 20 } });
})()"""

async def main():
    serve(); OUT.mkdir(exist_ok=True); shutil.rmtree(PROFILE, ignore_errors=True)
    async with async_playwright() as p:
        kw = dict(headless=True, viewport={"width": 1100, "height": 900},
                  args=["--headless=new", f"--disable-extensions-except={EXT}", f"--load-extension={EXT}"])
        if os.environ.get("CHROME_PATH"): kw["executable_path"] = os.environ["CHROME_PATH"]
        ctx = await p.chromium.launch_persistent_context(str(PROFILE), **kw)
        try:
            page = await ctx.new_page(); fn = extractor_source()
            await page.goto(f"http://127.0.0.1:{PORT}/naukri.html")
            r = await page.evaluate("window.__H='www.naukri.com';" + fn + "; extractJob()")
            check("naukri: title", r["title"] == "Senior QA Automation Engineer", r["title"])
            check("naukri: company", r["company"] == "Acme Product Labs", r["company"])
            check("naukri: location", r["location"] == "Hyderabad, Bengaluru", r["location"])
            check("naukri: experience", r["experience"] == "10-15 Yrs", r["experience"])
            check("naukri: salary", r["salary"] == "35-50 Lacs P.A.", r["salary"])
            check("naukri: JD", "Promptfoo" in r["jd"], r["jd"][:80])

            await page.goto(f"http://127.0.0.1:{PORT}/ld.html")
            r = await page.evaluate(fn + "; extractJob()")
            check("json-ld: company", r["company"] == "Globex", r["company"])
            check("json-ld: JD keeps line breaks", "\n" in r["jd"] and "REST Assured" in r["jd"], repr(r["jd"]))

            for _ in range(20):
                if ctx.service_workers: break
                await asyncio.sleep(0.25)
            check("extension service worker loaded", bool(ctx.service_workers))
            eid = ctx.service_workers[0].url.split("/")[2]
            errs = []; d = await ctx.new_page()
            d.on("pageerror", lambda e: errs.append(str(e)))
            d.on("console", lambda m: m.type == "error" and errs.append(m.text))
            await d.goto(f"chrome-extension://{eid}/dashboard.html")
            await d.evaluate(SAMPLE); await d.reload(); await asyncio.sleep(0.4)
            check("home: today count", (await d.inner_text("#todayN")) == "1")
            await d.screenshot(path=str(OUT / "home.png"), full_page=True)

            await d.click("nav button[data-tab=apps]")
            check("apps: 3 cards", await d.locator(".app").count() == 3)
            await d.locator(".app", has_text="Globex").click()
            await d.fill("#logText", "HR call done"); await d.click("#logAdd")
            await d.select_option("select[name=status]", "Recruiter call"); await d.click("#saveBtn")
            a = await d.evaluate("chrome.storage.local.get('state').then(x => x.state.apps.find(a => a.company === 'Globex'))")
            check("edit: status saved", a["status"] == "Recruiter call", a["status"])
            check("edit: log has note + status change", [l["text"] for l in a["log"]] == ["HR call done", "Status: Applied → Recruiter call"], a["log"])

            job = '```json\n{"company": "AdapNeo", "role": "QA Engineer", "source": "Email", "resume": "Master_v1"}\n```'
            await d.evaluate("t => navigator.clipboard.writeText(t)", job)
            await d.click("#pasteBtn"); await asyncio.sleep(0.3)
            check("paste: job added from clipboard", await d.locator(".app").count() == 4, await d.inner_text("#pasteMsg"))
            await d.evaluate("navigator.clipboard.writeText('hello')")
            await d.click("#pasteBtn"); await d.fill("#pText", job.replace("QA Engineer", "Senior QA")); await d.click("#pfrm button[type=submit]")
            await asyncio.sleep(0.3)
            n = await d.evaluate("chrome.storage.local.get('state').then(x => x.state.apps.filter(a => a.company === 'AdapNeo').length)")
            check("paste: fallback box adds a second job", n == 2 and await d.locator(".app").count() == 5, n)

            await d.locator(".app", has_text="Globex").click()
            await d.set_input_files(".frow[data-slot=resume] input", {"name": "Globex_resume.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 fake"})
            await d.set_input_files(".frow[data-slot=jd] input", {"name": "Globex_JD.txt", "mimeType": "text/plain", "buffer": b"Globex JD text"})
            await d.click("#saveBtn"); await asyncio.sleep(0.3)
            st = await d.evaluate("chrome.storage.local.get(null).then(x => { const a = x.state.apps.find(a => a.company === 'Globex'); return { files: a.files, keys: Object.keys(x).filter(k => k.startsWith('af:' + a.id)).length }; })")
            check("app files: resume + JD saved", st["keys"] == 2 and st["files"]["jd"]["fileName"] == "Globex_JD.txt", st)
            check("app files: card shows paperclip", "📎 resume + JD" in await d.locator(".app", has_text="Globex").inner_text())
            await d.locator(".app", has_text="Globex").click()
            async with ctx.expect_page() as pi:
                await d.click(".frow[data-slot=jd] .fopen")
            v = await pi.value; await v.wait_for_load_state()
            check("app files: JD opens", "Globex JD text" in await v.inner_text("body")); await v.close()
            await d.screenshot(path=str(OUT / "app-files.png"))
            await d.click("#delBtn"); await d.click("#delBtn"); await asyncio.sleep(0.3)
            left = await d.evaluate("chrome.storage.local.get(null).then(x => Object.keys(x).filter(k => k.startsWith('af:')).length)")
            check("app files: removed with application", left == 0, left)

            await d.click("nav button[data-tab=resumes]")
            check("resumes: 2 cards", await d.locator(".res").count() == 2)
            await d.screenshot(path=str(OUT / "resumes.png"))
            await d.click("nav button[data-tab=materials]")
            await d.click("#addMat")
            await d.fill("input[name=topic]", "Playwright")
            await d.set_input_files("#matFile", [{"name": "locators.txt", "mimeType": "text/plain", "buffer": b"getByRole first"},
                                                 {"name": "fixtures.md", "mimeType": "text/markdown", "buffer": b"# fixtures"}])
            await d.click("#matSave"); await asyncio.sleep(0.4)
            check("materials: 2 files listed", await d.locator(".mat").count() == 2)
            st = await d.evaluate("chrome.storage.local.get(null).then(x => ({ meta: x.state.materials, keys: Object.keys(x).filter(k => k.startsWith('mat:')).length }))")
            check("materials: files stored outside state", st["keys"] == 2 and all("fileData" not in m for m in st["meta"]), st)
            async with ctx.expect_page() as pi:
                await d.locator(".mat", has_text="locators").click()
            v = await pi.value; await v.wait_for_load_state()
            check("materials: text file opens", "getByRole first" in await v.inner_text("body"))
            await v.close()
            pages_before = len(ctx.pages)
            await d.locator(".mat", has_text="locators").locator("input[type=file]").set_input_files(
                {"name": "locators_v2.txt", "mimeType": "text/plain", "buffer": b"getByTestId v2"})
            await asyncio.sleep(0.4)
            row = d.locator(".mat", has_text="locators")
            check("materials: replace keeps name, swaps file", "replaced" in await row.inner_text() and len(ctx.pages) == pages_before)
            async with ctx.expect_page() as pi:
                await row.click()
            v = await pi.value; await v.wait_for_load_state()
            check("materials: replaced file opens new content", "getByTestId v2" in await v.inner_text("body")); await v.close()
            dl = d.locator(".mat", has_text="fixtures").get_by_role("button", name="Delete")
            await dl.click(); check("materials: delete asks to click again", await d.locator(".mat").count() == 2 and len(ctx.pages) == pages_before)
            await d.locator(".mat", has_text="fixtures").get_by_role("button", name="Click again to delete").click(); await asyncio.sleep(0.3)
            left = await d.evaluate("chrome.storage.local.get(null).then(x => Object.keys(x).filter(k => k.startsWith('mat:')).length)")
            check("materials: delete removes file", await d.locator(".mat").count() == 1 and left == 1)
            await d.screenshot(path=str(OUT / "materials.png"))
            check("no console errors", not errs, errs)
        finally:
            await ctx.close(); shutil.rmtree(PROFILE, ignore_errors=True)
    print(f"\n{'ALL PASSED' if not failures else str(len(failures)) + ' FAILED'}")
    sys.exit(1 if failures else 0)

asyncio.run(main())
