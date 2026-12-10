// Runs inside the job page. Must be self-contained (no outer variables).
function extractJob() {
  const T = el => (el && (el.innerText || el.textContent) || "").replace(/ /g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const q = (...sels) => { for (const s of sels) { try { const e = document.querySelector(s); if (e && T(e)) return e; } catch (e) {} } return null; };
  const qa = (s) => { try { return [...document.querySelectorAll(s)]; } catch (e) { return []; } };
  const meta = n => (document.querySelector(`meta[property="${n}"],meta[name="${n}"]`) || {}).content || "";
  const host = location.hostname;
  const out = { link: location.href, title: "", company: "", location: "", experience: "", salary: "", jd: "", site: host, how: "" };

  // 1) Structured data (many career portals: Greenhouse, Lever, Workday, SmartRecruiters…)
  try {
    const nodes = [];
    qa('script[type="application/ld+json"]').forEach(s => {
      try { const j = JSON.parse(s.textContent); (Array.isArray(j) ? j : (j["@graph"] || [j])).forEach(n => nodes.push(n)); } catch (e) {}
    });
    const jp = nodes.find(n => n && [].concat(n["@type"]).includes("JobPosting"));
    if (jp) {
      const html = String(jp.description || "").replace(/<(br|\/p|\/li|\/div|\/h\d|\/ul|\/ol)[^>]*>/gi, "\n").replace(/<li[^>]*>/gi, "• ");
      const div = new DOMParser().parseFromString(html, "text/html").body;
      out.title = jp.title || "";
      out.company = (jp.hiringOrganization && (jp.hiringOrganization.name || jp.hiringOrganization)) || "";
      const locs = [].concat(jp.jobLocation || []).map(l => l && l.address && (l.address.addressLocality || l.address.addressRegion)).filter(Boolean);
      out.location = [...new Set(locs)].join(", ");
      out.jd = (div.textContent || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      if (jp.experienceRequirements && typeof jp.experienceRequirements === "object") {
        const m = jp.experienceRequirements.monthsOfExperience; if (m) out.experience = Math.round(m / 12) + "+ yrs";
      }
      const bs = jp.baseSalary && jp.baseSalary.value;
      if (bs && (bs.minValue || bs.value)) out.salary = [bs.minValue || bs.value, bs.maxValue].filter(Boolean).join(" - ") + " " + (jp.baseSalary.currency || "");
      out.how = "structured";
    }
  } catch (e) {}

  // 2) Site-specific
  if (host.includes("naukri.com")) {
    out.title = T(q('[class*="jd-header-title"]', "h1")) || out.title;
    out.company = T(q('[class*="jd-header-comp-name"] a', '[class*="comp-name"] a', '[class*="jd-header-comp-name"]', '[class*="comp-name"]')) || out.company;
    out.experience = T(q('[class*="exp"] span', '[class*="exp-wrap"]', '[class*="exp"]')) || out.experience;
    out.salary = T(q('[class*="salary"] span', '[class*="salary-wrap"]', '[class*="salary"]')) || out.salary;
    const locs = qa('[class*="location"] a').map(T).filter(Boolean);
    out.location = locs.length ? [...new Set(locs)].join(", ") : (T(q('[class*="location"]')) || out.location);
    const jd = q('[class*="job-desc-container"]', '[class*="dang-inner-html"]', '[class*="job-desc"]', 'section[class*="JDC"]');
    if (jd) out.jd = T(jd);
    out.how = "naukri";
  } else if (host.includes("linkedin.com")) {
    out.title = T(q(".job-details-jobs-unified-top-card__job-title h1", ".job-details-jobs-unified-top-card__job-title", ".jobs-unified-top-card__job-title", ".top-card-layout__title", "h1")) || out.title;
    out.company = T(q(".job-details-jobs-unified-top-card__company-name a", ".job-details-jobs-unified-top-card__company-name", ".jobs-unified-top-card__company-name", ".topcard__org-name-link", ".topcard__flavor a")) || out.company;
    const loc = T(q(".job-details-jobs-unified-top-card__tertiary-description-container span", ".job-details-jobs-unified-top-card__primary-description-container .tvm__text", ".jobs-unified-top-card__bullet", ".topcard__flavor--bullet"));
    if (loc) out.location = loc.split("·")[0].trim();
    const jd = q("#job-details", ".jobs-description__content", ".jobs-box__html-content", ".show-more-less-html__markup", ".description__text");
    if (jd) out.jd = T(jd).replace(/^About the job\s*/i, "");
    const id = new URL(location.href).searchParams.get("currentJobId") || (location.pathname.match(/\/jobs\/view\/(\d+)/) || [])[1];
    if (id) out.link = "https://www.linkedin.com/jobs/view/" + id + "/";
    out.how = "linkedin";
  }

  // 3) Generic fallback
  if (!out.title) out.title = T(q("h1")) || meta("og:title") || document.title;
  if (!out.company) out.company = meta("og:site_name") || "";
  if (!out.jd) {
    const main = q('[class*="job-description"]', '[id*="job-description"]', '[class*="jobDescription"]', '[class*="description"]', "article", "main", '[role="main"]');
    out.jd = T(main) || "";
    if (!out.how) out.how = "generic";
  }

  // Selected text always wins as the JD
  const sel = (window.getSelection && window.getSelection().toString().trim()) || "";
  if (sel.length > 40) { out.jd = sel; out.fromSelection = true; }
  out.jd = out.jd.slice(0, 40000);
  return out;
}

function sourceFromHost(h) {
  h = h || "";
  if (h.includes("naukri")) return "Naukri";
  if (h.includes("linkedin")) return "LinkedIn";
  if (h.includes("instahyre")) return "Instahyre";
  if (h.includes("foundit") || h.includes("monster")) return "foundit";
  return "Career portal";
}

const $ = s => document.querySelector(s);
const F = $("#f");
const params = new URLSearchParams(location.search);
if (params.get("win")) document.body.classList.add("win");
function fill(sel, opts) { sel.replaceChildren(...opts.map(o => { const e = document.createElement("option"); e.textContent = o; return e; })); }
fill(F.source, SOURCES); fill(F.status, STATUSES); fill(F.type, TYPES);
$("#openDash").onclick = e => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") }); };
F.jd.addEventListener("input", () => $("#jdLen").textContent = F.jd.value ? `(${F.jd.value.length} chars)` : "");

let state, existing = null;

async function init() {
  state = await loadState();
  const resumes = [...new Set(state.resumes.map(r => r.name).concat(state.apps.map(a => a.resume)).filter(Boolean))];
  $("#resumes").replaceChildren(...resumes.map(r => { const o = document.createElement("option"); o.value = r; return o; }));
  F.saveFile.checked = state.settings.saveJdFile !== false;
  F.status.value = "Applied"; F.type.value = state.settings.lastType || "Product";
  F.resume.value = state.settings.lastResume || "";

  let tabId = Number(params.get("tabId")) || null;
  if (!tabId) { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); tabId = t && t.id; }
  let data = null;
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, func: extractJob });
    data = r && r.result;
  } catch (e) {
    const tab = tabId ? await chrome.tabs.get(tabId).catch(() => null) : null;
    data = { link: tab ? tab.url : "", title: tab ? tab.title : "", company: "", jd: "", site: tab ? new URL(tab.url).hostname : "" };
    show("#info", "Couldn't read this page automatically. Fill in or paste the details.");
  }
  const { pendingSel } = await chrome.storage.session.get("pendingSel").catch(() => ({}));
  if (pendingSel && (!data.fromSelection)) { data.jd = pendingSel; data.fromSelection = true; }
  chrome.storage.session.remove("pendingSel").catch(() => {});

  F.company.value = data.company || ""; F.role.value = data.title || "";
  F.location.value = data.location || ""; F.experience.value = data.experience || ""; F.salary.value = data.salary || "";
  F.link.value = data.link || ""; F.jd.value = data.jd || ""; F.source.value = sourceFromHost(data.site);
  F.jd.dispatchEvent(new Event("input"));
  if (data.fromSelection) show("#info", "Using your selected text as the job description.");
  else if (!data.jd) show("#info", "No job description found. Select the JD text on the page and reopen, or paste it below.");

  const key = normUrl(F.link.value);
  existing = state.apps.find(a => normUrl(a.link) === key);
  if (existing) {
    show("#warn", `Already saved on ${existing.date} (${existing.status}). Saving will update that entry.`);
    ["company", "role", "location", "experience", "salary", "source", "status", "type", "resume", "notes"].forEach(k => { if (existing[k]) F[k].value = existing[k]; });
    $("#saveBtn").textContent = "Update";
  }
  (F.company.value ? F.resume : F.company).focus();
}
function show(sel, txt) { const e = $(sel); e.textContent = txt; e.hidden = false; }

F.addEventListener("submit", async e => {
  e.preventDefault();
  state = await loadState();
  const v = k => F[k].value.trim();
  const rec = { company: v("company"), role: v("role"), location: v("location"), experience: v("experience"), salary: v("salary"),
    source: v("source"), status: v("status"), type: v("type"), resume: v("resume"), link: v("link"), jd: F.jd.value.trim(), notes: v("notes") };
  let a = existing && state.apps.find(x => x.id === existing.id);
  if (a) {
    if (a.status !== rec.status) (a.log = a.log || []).push({ at: new Date().toISOString(), text: `Status: ${a.status} → ${rec.status}` });
    Object.assign(a, rec);
  } else {
    a = Object.assign({ id: newId(), date: todayISO(), created: new Date().toISOString(), log: [{ at: new Date().toISOString(), text: `Saved from ${rec.source} as ${rec.status}` }] }, rec);
    state.apps.push(a);
  }
  state.settings.saveJdFile = F.saveFile.checked;
  state.settings.lastResume = rec.resume; state.settings.lastType = rec.type;
  await saveState(state);
  if (F.saveFile.checked) await downloadJd(a);
  const n = state.apps.filter(x => x.date === todayISO() && x.status !== "Saved (not applied)").length;
  $("#msg").textContent = `Saved ✓  Today: ${n}/${state.goal}`;
  $("#saveBtn").disabled = true;
  setTimeout(() => window.close(), 1300);
});

init();
