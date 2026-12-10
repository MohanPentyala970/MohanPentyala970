const PREP = [
 ["Resume (ATS-friendly)", [
  ["r1", "Plain single-column layout: no colours, photos, tables, icons or graphics"],
  ["r2", "Standard headings: Summary, Skills, Experience, Projects, Education"],
  ["r3", "Keywords from JD in summary, skills and recent roles"],
  ["r4", "One master resume ready (add it in the Resumes tab)"],
  ["r5", "Tailored copy per company, saved as Company_Role"]]],
 ["Daily routine", [
  ["t1", "Apply to 20 jobs per day (Naukri, LinkedIn, career portals)"],
  ["t2", "Save every application with the extension"],
  ["t3", "Update status and notes after every call"]]],
 ["Self-intro", [
  ["i1", "Under 60 seconds, confident and crisp"],
  ["i2", "Weave in keywords from the JD you're interviewing for"],
  ["i3", "Practise aloud / record yourself several times"]]],
 ["Career story", [
  ["c1", "Frame the move as rebuilding your career, not 'moved to bench'"],
  ["c2", "Say what you're learning now that's relevant to the JD"],
  ["c3", "Request early release; be ready to state availability"]]],
 ["Naukri & LinkedIn", [
  ["n1", "Consider Naukri paid services (resume, profile monitoring, apply-on-behalf)"],
  ["n2", "Strong LinkedIn About section"],
  ["n3", "Clear description for each company/role on LinkedIn"],
  ["n4", "Grow connections daily; follow people who post jobs"],
  ["n5", "Ask for referrals"]]],
 ["Networking & targeting", [
  ["w1", "Talk to friends who recently switched jobs"],
  ["w2", "Talk to people in good product companies"],
  ["w3", "Focus on product-based companies (Hyderabad)"]]],
 ["Technical prep (7–10 days)", [
  ["p1", "Playwright + TypeScript"], ["p2", "Playwright MCP"], ["p3", "Promptfoo"], ["p4", "DeepEval"],
  ["p5", "API testing + REST Assured"], ["p6", "Selenium + Java"], ["p7", "Java coding basics / common programs"],
  ["p8", "Explain each project clearly (problem, your role, impact)"],
  ["p9", "2 'failure → what I learned' stories"], ["p10", "Other scenario / behavioural questions"]]],
 ["Quick-revision notebooks", [
  ["b1", "Playwright"], ["b2", "Java"], ["b3", "Promptfoo / DeepEval"], ["b4", "API / REST Assured"], ["b5", "Selenium"]]]
];

// Simple status groups for the filter chips
const GROUPS = [
  ["all", "All", () => true],
  ["waiting", "Waiting", a => ["Applied", "Shortlisted / viewed", "No response"].includes(a.status)],
  ["talks", "In talks", a => ["Recruiter call", "Interview scheduled", "Interview done"].includes(a.status)],
  ["offer", "Offers", a => a.status === "Offer"],
  ["closed", "Rejected", a => a.status === "Rejected"],
  ["saved", "Not applied yet", a => a.status === "Saved (not applied)"]
];
const RESPONDED = new Set(["Shortlisted / viewed", "Recruiter call", "Interview scheduled", "Interview done", "Offer", "Rejected"]);
const INTERVIEW = new Set(["Interview scheduled", "Interview done", "Offer"]);
const isApplied = a => a.status !== "Saved (not applied)";

const $ = s => document.querySelector(s);
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
let S, chip = "all";
const TABS = ["home", "apps", "resumes", "prep", "materials"];
const persist = () => saveState(S);
function normalise() { S.apps = S.apps || []; S.checks = S.checks || {}; S.goal = S.goal || 20; S.settings = S.settings || {}; S.resumes = S.resumes || []; S.materials = S.materials || []; }

chrome.storage.onChanged.addListener((ch, area) => {
  if (area === "local" && ch.state && !document.querySelector("dialog[open]")) { S = ch.state.newValue; normalise(); render(); }
});

// Tabs
function go(tab) {
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("on", x.dataset.tab === tab));
  TABS.forEach(id => $("#" + id).hidden = id !== tab);
  history.replaceState(null, "", "#" + tab);
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => go(b.dataset.tab));
document.querySelectorAll("[data-go]").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.go); });

// HOME
function renderHome() {
  const A = S.apps.filter(isApplied), t = todayISO();
  const td = A.filter(a => a.date === t).length;
  $("#todayN").textContent = td; $("#goalN").textContent = S.goal;
  $("#todayBar").style.width = Math.min(100, 100 * td / S.goal) + "%";
  $("#todayBar").style.background = td >= S.goal ? "var(--good)" : "";

  const d = $("#daily"); d.replaceChildren();
  const days = []; for (let i = 13; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); days.push(x.toISOString().slice(0, 10)); }
  const max = Math.max(S.goal, ...days.map(day => A.filter(a => a.date === day).length));
  days.forEach(day => { const c = A.filter(a => a.date === day).length; const col = el("div", "d"); col.title = `${day}: ${c} applied`;
    const bar = el("i"); bar.style.height = (100 * c / max) + "%"; if (c) bar.style.background = c >= S.goal ? "var(--good)" : "var(--acc)";
    col.append(bar, el("span", "", day.slice(8))); d.append(col); });

  const n = A.length, resp = A.filter(a => RESPONDED.has(a.status)).length;
  const k = [["Applied", n, "all"], ["Responses" + (n ? ` (${Math.round(100 * resp / n)}%)` : ""), resp, "talks"],
    ["Interviews", A.filter(a => INTERVIEW.has(a.status)).length, "talks"], ["Offers", A.filter(a => a.status === "Offer").length, "offer"]];
  const g = $("#kpis"); g.replaceChildren();
  k.forEach(([l, v, grp]) => { const c = el("button", "kpi"); c.append(el("span", "n", v), el("span", "l", l)); c.onclick = () => { chip = grp; renderApps(); go("apps"); }; g.append(c); });

  const up = S.apps.filter(a => a.nextDate && a.nextDate >= t).sort((a, b) => a.nextDate.localeCompare(b.nextDate)).slice(0, 8);
  const u = $("#upcoming"); u.replaceChildren();
  if (!up.length) u.append(el("div", "empty", "No calls or interviews scheduled. Add a 'next step' date on an application and it shows here."));
  up.forEach(a => { const r = el("div", "up"); r.onclick = () => openApp(a.id);
    const when = a.nextDate === t ? "Today" : new Date(a.nextDate + "T00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    r.append(el("span", "", `${a.company} — ${a.next || "Next step"}`), el("span", "when" + (a.nextDate === t ? " today" : ""), when)); u.append(r); });

  const all = PREP.flatMap(g => g[1]), dn = all.filter(i => S.checks[i[0]]).length;
  $("#prepTxt").textContent = `${dn} of ${all.length} done`; $("#prepBar").style.width = (100 * dn / all.length) + "%";
}

// APPLICATIONS
function pillClass(s) { return s === "Offer" ? "pill good" : s === "Rejected" ? "pill bad" : (s === "No response" || s === "Saved (not applied)") ? "pill mute" : "pill"; }
function renderApps() {
  const C = $("#chips"); C.replaceChildren();
  GROUPS.forEach(([id, label, fn]) => { const n = S.apps.filter(fn).length; if (id === "saved" && !n) return;
    const b = el("button", "chip" + (chip === id ? " on" : ""), label); b.append(el("i", "", n)); b.onclick = () => { chip = id; renderApps(); }; C.append(b); });
  const fn = (GROUPS.find(g => g[0] === chip) || GROUPS[0])[2], q = $("#q").value.toLowerCase();
  const A = S.apps.filter(a => fn(a) && (!q || [a.company, a.role, a.resume, a.notes, a.jd, a.location].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.created || "").localeCompare(a.created || ""));
  const L = $("#list"); L.replaceChildren();
  if (!A.length) { L.append(el("div", "empty", S.apps.length ? "Nothing here." : "No applications yet. Open a job on Naukri or LinkedIn and click the extension icon (Alt+Shift+S).")); return; }
  A.forEach(a => {
    const c = el("div", "app"), l = el("div");
    l.append(el("div", "co", a.company + (a.role ? " — " + a.role : "")),
      el("div", "meta", [a.source, a.date && new Date(a.date + "T00:00").toLocaleDateString([], { day: "numeric", month: "short" }), a.resume && "Resume: " + a.resume, a.files && (a.files.resume || a.files.jd) && "📎 " + [a.files.resume && "resume", a.files.jd && "JD"].filter(Boolean).join(" + "), a.next && "Next: " + a.next].filter(Boolean).join(" · ")));
    c.append(l, el("span", pillClass(a.status), a.status)); c.onclick = () => openApp(a.id); L.append(c);
  });
}
$("#q").addEventListener("input", renderApps);

// RESUMES
function renderResumes() {
  const R = $("#resList"); R.replaceChildren();
  const names = new Set(S.resumes.map(r => r.name));
  // resumes typed in the popup but not yet added here
  [...new Set(S.apps.map(a => a.resume).filter(x => x && !names.has(x)))].forEach(nm => S.resumes.push({ id: newId(), name: nm, target: "", notes: "", auto: true }));
  if (!S.resumes.length) { R.append(el("div", "empty", "No resumes yet. Add your master resume first.")); return; }
  S.resumes.forEach(r => {
    const used = S.apps.filter(a => a.resume === r.name).length;
    const c = el("div", "res"); c.onclick = () => openResume(r.id);
    c.append(el("div", "nm", r.name));
    if (r.target) c.append(el("div", "sub", r.target));
    c.append(el("div", "sub", (r.fileName ? "📄 " + r.fileName : "No file attached") + " · sent to " + used + (used === 1 ? " company" : " companies")));
    const acts = el("div", "acts");
    if (r.fileData) { const o = el("button", "btn ghost", "Open"); o.onclick = e => { e.stopPropagation(); openFile(r); }; acts.append(o); }
    if (used) { const s = el("button", "btn ghost", "See applications"); s.onclick = e => { e.stopPropagation(); chip = "all"; $("#q").value = r.name; renderApps(); go("apps"); }; acts.append(s); }
    if (acts.children.length) c.append(acts);
    R.append(c);
  });
}
function openFile(r) {
  fetch(r.fileData).then(x => x.blob()).then(b => {
    const url = URL.createObjectURL(b);
    if ((r.fileType || "").includes("pdf")) window.open(url, "_blank");
    else { const a = document.createElement("a"); a.href = url; a.download = r.fileName || r.name; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
}
let rEditing = null, rFile = null;
function openResume(id) {
  rEditing = id || null; rFile = null; $("#rFile").value = "";
  const r = S.resumes.find(x => x.id === id) || {};
  $("#rfrm").name.value = r.name || ""; $("#rfrm").target.value = r.target || ""; $("#rfrm").notes.value = r.notes || "";
  $("#rFileName").textContent = r.fileName ? "Current: " + r.fileName : "";
  $("#rTitle").textContent = id ? "Edit resume" : "Add resume"; $("#rDel").hidden = !id;
  $("#rdlg").showModal();
}
$("#addResume").onclick = () => openResume();
$("#rCancel").onclick = () => $("#rdlg").close();
$("#rFile").onchange = e => { const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader(); rd.onload = () => { rFile = { fileName: f.name, fileType: f.type, fileData: rd.result }; $("#rFileName").textContent = "Selected: " + f.name; }; rd.readAsDataURL(f); };
$("#rfrm").addEventListener("submit", e => {
  e.preventDefault(); const f = $("#rfrm"); const name = f.name.value.trim(); if (!name) return;
  let r = S.resumes.find(x => x.id === rEditing);
  if (r) { if (r.name !== name) S.apps.forEach(a => { if (a.resume === r.name) a.resume = name; }); }
  else { r = { id: newId(), created: new Date().toISOString() }; S.resumes.push(r); }
  Object.assign(r, { name, target: f.target.value.trim(), notes: f.notes.value.trim(), auto: false }, rFile || {});
  $("#rdlg").close(); render(); persist();
});
armDelete($("#rDel"), () => { S.resumes = S.resumes.filter(x => x.id !== rEditing); $("#rdlg").close(); render(); persist(); });

// PREP
function renderPrep() {
  const P = $("#prepList"); P.replaceChildren();
  PREP.forEach(([title, items]) => {
    const g = el("div", "card grp"), h = el("h2"); const cnt = () => items.filter(i => S.checks[i[0]]).length + "/" + items.length;
    h.append(el("span", "", title), el("span", "sub", cnt())); g.append(h);
    items.forEach(([id, txt]) => {
      const lab = el("label", "chk" + (S.checks[id] ? " done" : "")), cb = el("input"); cb.type = "checkbox"; cb.checked = !!S.checks[id];
      cb.onchange = () => { if (cb.checked) S.checks[id] = true; else delete S.checks[id]; lab.classList.toggle("done", cb.checked); h.lastChild.textContent = cnt(); renderHome(); persist(); };
      lab.append(cb, el("span", "", txt)); g.append(lab);
    }); P.append(g);
  });
}
// MATERIALS: metadata in S.materials, file bytes under their own key ("mat:<id>") so the main state stays small.
const MAT_TOPICS = ["Playwright", "Java", "Promptfoo / DeepEval", "API / REST Assured", "Selenium", "Interview & HR", "Projects", "Other"];
let mTopic = "All", matEditing = null, matFiles = [];
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
const VIEWABLE = /^(application\/pdf|image\/|text\/)|\.(pdf|txt|md|png|jpe?g|gif|webp|svg|html?)$/i;
function matIcon(m) { const n = (m.fileName || "").toLowerCase();
  return /\.pdf$/.test(n) ? "📕" : /\.(docx?|rtf)$/.test(n) ? "📘" : /\.(pptx?)$/.test(n) ? "📙" : /\.(png|jpe?g|gif|webp|svg)$/.test(n) ? "🖼️" : "📄"; }
function renderMaterials() {
  const topics = [...new Set(S.materials.map(m => m.topic))].sort((a, b) => (MAT_TOPICS.indexOf(a) + 1 || 99) - (MAT_TOPICS.indexOf(b) + 1 || 99) || a.localeCompare(b));
  if (mTopic !== "All" && !topics.includes(mTopic)) mTopic = "All";
  const C = $("#mChips"); C.replaceChildren();
  if (topics.length > 1) ["All"].concat(topics).forEach(t => { const b = el("button", "chip" + (mTopic === t ? " on" : ""), t);
    b.append(el("i", "", t === "All" ? S.materials.length : S.materials.filter(m => m.topic === t).length)); b.onclick = () => { mTopic = t; renderMaterials(); }; C.append(b); });
  const q = $("#mq").value.toLowerCase();
  const M = S.materials.filter(m => (mTopic === "All" || m.topic === mTopic) && (!q || (m.name + " " + m.fileName + " " + m.topic).toLowerCase().includes(q)));
  const L = $("#matList"); L.replaceChildren();
  if (!M.length) { L.append(el("div", "empty", S.materials.length ? "Nothing here." : "No materials yet. Click “+ Add files” to upload your Playwright, Java, Promptfoo notes and more.")); return; }
  (mTopic === "All" ? topics : [mTopic]).forEach(t => {
    const items = M.filter(m => m.topic === t).sort((a, b) => a.name.localeCompare(b.name)); if (!items.length) return;
    const g = el("div", "card grp"), h = el("h2"); h.append(el("span", "", t), el("span", "sub", items.length + (items.length === 1 ? " file" : " files"))); g.append(h);
    items.forEach(m => {
      const r = el("div", "mat"), l = el("div", "grow");
      l.append(el("div", "nm", matIcon(m) + " " + m.name), el("div", "sub", [fmtSize(m.size || 0), m.updated && "replaced " + new Date(m.updated).toLocaleDateString([], { day: "numeric", month: "short" }), m.opened && "last opened " + new Date(m.opened).toLocaleDateString([], { day: "numeric", month: "short" })].filter(Boolean).join(" · ")));
      const ed = el("button", "btn ghost", "Edit"); ed.onclick = e => { e.stopPropagation(); openMat(m.id); };
      const inp = el("input"); inp.type = "file"; inp.hidden = true;
      const rp = el("button", "btn ghost", "Replace"); rp.title = "Upload a newer version of this file";
      rp.onclick = e => { e.stopPropagation(); inp.click(); };
      inp.onclick = e => e.stopPropagation(); inp.onchange = () => inp.files[0] && replaceMat(m, inp.files[0]);
      const del = el("button", "btn danger", "Delete"); del.addEventListener("click", e => e.stopPropagation());
      armDelete(del, () => deleteMat(m.id));
      r.append(l, ed, rp, del, inp); r.onclick = () => openMatFile(m); r.title = "Open " + m.fileName; g.append(r);
    }); L.append(g);
  });
}
$("#mq").addEventListener("input", renderMaterials);
// Open a file kept as a data: URL. PDF/text/images open in a tab; Office files download.
async function openData(data, fileName, fileType) {
  let b = await (await fetch(data)).blob();
  if (/\.(txt|md)$/i.test(fileName)) b = new Blob([b], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(b);
  if (VIEWABLE.test(fileType || "") || VIEWABLE.test(fileName)) window.open(url, "_blank");
  else { const a = document.createElement("a"); a.href = url; a.download = fileName; a.click(); }
  setTimeout(() => URL.revokeObjectURL(url), 600000);
}
async function openMatFile(m) {
  const key = "mat:" + m.id, data = (await chrome.storage.local.get(key))[key];
  if (!data) { alert("This file isn't stored on this computer any more. Upload it again."); return; }
  await openData(data, m.fileName, m.fileType);
  m.opened = new Date().toISOString(); persist(); renderMaterials();
}
function openMat(id) {
  matEditing = id || null; matFiles = []; $("#matFile").value = ""; $("#matFileInfo").textContent = "";
  const m = S.materials.find(x => x.id === id) || {}, f = $("#matfrm");
  const tl = $("#topicList"); tl.replaceChildren(...[...new Set(MAT_TOPICS.concat(S.materials.map(x => x.topic)))].map(t => { const o = el("option"); o.value = t; return o; }));
  f.topic.value = m.topic || (mTopic !== "All" ? mTopic : ""); f.name.value = m.name || "";
  $("#matNameRow").hidden = !id; $("#matFileRow").hidden = !!id; $("#matFile").required = !id;
  $("#matTitle").textContent = id ? "Edit material" : "Add prep material"; $("#matDel").hidden = !id;
  $("#matdlg").showModal();
}
$("#addMat").onclick = () => openMat();
$("#matCancel").onclick = () => $("#matdlg").close();
$("#matFile").onchange = e => { matFiles = [...e.target.files];
  $("#matFileInfo").textContent = matFiles.length ? matFiles.length + " selected (" + fmtSize(matFiles.reduce((s, f) => s + f.size, 0)) + ")" : ""; };
const readUrl = f => new Promise((ok, no) => { const rd = new FileReader(); rd.onload = () => ok(rd.result); rd.onerror = no; rd.readAsDataURL(f); });
$("#matfrm").addEventListener("submit", async e => {
  e.preventDefault(); const f = $("#matfrm"), topic = f.topic.value.trim(); if (!topic) return;
  if (matEditing) { const m = S.materials.find(x => x.id === matEditing); Object.assign(m, { topic, name: f.name.value.trim() || m.name }); }
  else {
    if (!matFiles.length) return; $("#matSave").disabled = true; $("#matFileInfo").textContent = "Saving…";
    for (const file of matFiles) {
      const id = newId(); await chrome.storage.local.set({ ["mat:" + id]: await readUrl(file) });
      S.materials.push({ id, topic, name: file.name.replace(/\.[^.]+$/, ""), fileName: file.name, fileType: file.type, size: file.size, created: new Date().toISOString() });
    }
    $("#matSave").disabled = false; mTopic = topic;
  }
  $("#matdlg").close(); render(); persist();
});
async function replaceMat(m, file) {
  await chrome.storage.local.set({ ["mat:" + m.id]: await readUrl(file) });
  Object.assign(m, { fileName: file.name, fileType: file.type, size: file.size, updated: new Date().toISOString() }); delete m.opened;
  persist(); renderMaterials();
}
function deleteMat(id) { chrome.storage.local.remove("mat:" + id); S.materials = S.materials.filter(x => x.id !== id); render(); persist(); }
armDelete($("#matDel"), () => { deleteMat(matEditing); $("#matdlg").close(); });

function render() { renderHome(); renderApps(); renderResumes(); renderPrep(); renderMaterials(); }

// APPLICATION DIALOG
const F = $("#frm");
function fill(sel, opts) { sel.replaceChildren(...opts.map(v => { const o = el("option", "", v || "— none —"); o.value = v; return o; })); }
fill(F.source, SOURCES); fill(F.status, STATUSES); fill(F.type, TYPES);
let editing = null, draftLog = [], draftFiles = {}, pendingFiles = {};
// Per-application files: metadata in app.files[slot], bytes under "af:<appId>:<slot>".
const SLOTS = ["resume", "jd"];
function renderSlots() {
  const a = S.apps.find(x => x.id === editing) || {};
  document.querySelectorAll(".frow").forEach(row => {
    const slot = row.dataset.slot, f = draftFiles[slot], name = row.querySelector(".fname"), open = row.querySelector(".fopen");
    const rv = slot === "resume" && S.resumes.find(r => r.name === F.resume.value && r.fileData);
    const jdText = slot === "jd" && F.jd.value.trim();
    name.textContent = f ? f.fileName + (pendingFiles[slot] ? " (not saved yet)" : "") : rv ? rv.fileName + " (from Resumes: " + rv.name + ")" : jdText ? "Pasted text only" : "No file";
    open.hidden = !(f || rv || jdText);
    row.querySelector(".fpick").firstChild.textContent = f ? "Replace" : "Attach";
  });
}
document.querySelectorAll(".frow").forEach(row => {
  const slot = row.dataset.slot;
  row.querySelector("input[type=file]").onchange = async e => { const file = e.target.files[0]; if (!file) return;
    pendingFiles[slot] = await readUrl(file); draftFiles[slot] = { fileName: file.name, fileType: file.type, size: file.size }; e.target.value = ""; renderSlots(); };
  row.querySelector(".fopen").onclick = async () => {
    const f = draftFiles[slot];
    if (f) { const key = `af:${editing}:${slot}`, data = pendingFiles[slot] || (await chrome.storage.local.get(key))[key];
      if (data) return openData(data, f.fileName, f.fileType); alert("This file isn't stored on this computer any more. Attach it again."); return; }
    const rv = slot === "resume" && S.resumes.find(r => r.name === F.resume.value && r.fileData);
    if (rv) return openData(rv.fileData, rv.fileName, rv.fileType);
    const co = F.company.value.trim() || "Job";
    openData("data:text/plain;charset=utf-8," + encodeURIComponent(jdFileText(Object.assign({}, ...FIELDS.map(k => ({ [k]: F[k].value }))))), co + "_JD.txt", "text/plain");
  };
});
F.resume.addEventListener("change", renderSlots); F.jd.addEventListener("input", renderSlots);
const FIELDS = ["company", "role", "status", "resume", "next", "nextDate", "source", "date", "location", "experience", "salary", "type", "contact", "link", "notes", "jd"];
function renderLog() {
  const box = $("#logList"); box.replaceChildren();
  if (!draftLog.length) box.append(el("div", "empty", "No notes yet."));
  draftLog.slice().reverse().forEach(e => { const d = el("div", "ent"); d.append(el("time", "", new Date(e.at).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })), document.createTextNode(e.text)); box.append(d); });
}
function openApp(id) {
  editing = id || null;
  const a = S.apps.find(x => x.id === id) || { date: todayISO(), status: "Applied", source: "Naukri", type: "Product" };
  const names = S.resumes.map(r => r.name); if (a.resume && !names.includes(a.resume)) names.push(a.resume);
  fill(F.resume, [""].concat(names));
  FIELDS.forEach(f => F[f].value = a[f] || "");
  draftLog = (a.log || []).slice(); renderLog(); $("#logText").value = "";
  draftFiles = Object.assign({}, a.files || {}); pendingFiles = {}; renderSlots();
  $("#dlgTitle").textContent = id ? a.company : "Add application";
  const link = $("#openLink"); if (/^https?:\/\//.test(a.link || "")) { link.href = a.link; link.hidden = false; } else link.hidden = true;
  $("#delBtn").hidden = !id; F.querySelector("details").open = !id;
  $("#dlg").showModal();
}
$("#addBtn").onclick = () => openApp();
$("#cancelBtn").onclick = () => $("#dlg").close();
$("#logAdd").onclick = () => { const t = $("#logText").value.trim(); if (!t) return; draftLog.push({ at: new Date().toISOString(), text: t }); $("#logText").value = ""; renderLog(); };
$("#logText").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#logAdd").click(); } });
F.addEventListener("submit", async e => {
  e.preventDefault(); const o = {}; FIELDS.forEach(f => o[f] = F[f].value.trim());
  const id = editing || newId();
  for (const slot of Object.keys(pendingFiles)) await chrome.storage.local.set({ [`af:${id}:${slot}`]: pendingFiles[slot] });
  o.files = draftFiles;
  const pending = $("#logText").value.trim(); if (pending) draftLog.push({ at: new Date().toISOString(), text: pending });
  if (editing) {
    const a = S.apps.find(x => x.id === editing);
    if (a.status !== o.status) draftLog.push({ at: new Date().toISOString(), text: `Status: ${a.status} → ${o.status}` });
    Object.assign(a, o, { log: draftLog });
  } else S.apps.push(Object.assign({ id, created: new Date().toISOString(), log: draftLog.concat([{ at: new Date().toISOString(), text: "Added manually as " + o.status }]) }, o));
  $("#dlg").close(); render(); persist();
});
function armDelete(btn, fn) {
  let armed = false;
  btn.onclick = () => { if (!armed) { armed = true; btn.textContent = "Click again to delete"; setTimeout(() => { armed = false; btn.textContent = "Delete"; }, 3000); return; }
    armed = false; btn.textContent = "Delete"; fn(); };
}
armDelete($("#delBtn"), () => { chrome.storage.local.remove(SLOTS.map(sl => `af:${editing}:${sl}`)); S.apps = S.apps.filter(x => x.id !== editing); $("#dlg").close(); render(); persist(); });

// MENU: backup / export
$("#menuBtn").onclick = () => { $("#mMsg").textContent = ""; $("#mdlg").showModal(); };
$("#mClose").onclick = () => $("#mdlg").close();
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
$("#copyPhone").onclick = async () => {
  const lite = { apps: S.apps, checks: S.checks, goal: S.goal };
  try { await navigator.clipboard.writeText(JSON.stringify(lite)); $("#mMsg").textContent = "Copied. Paste it into the Import box at the bottom of the online tracker."; }
  catch (e) { $("#mMsg").textContent = "Copy failed."; }
};
$("#exportJson").onclick = () => { download(`JobHunt_backup_${todayISO()}.json`, JSON.stringify(S), "application/json"); $("#mMsg").textContent = "Backup downloaded."; };
$("#exportCsv").onclick = () => {
  const cols = ["date", "company", "role", "status", "resume", "source", "type", "location", "experience", "salary", "contact", "next", "nextDate", "link", "notes", "log", "jd"];
  const esc = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const rows = S.apps.map(a => cols.map(c => c === "log" ? esc((a.log || []).map(l => l.at.slice(0, 10) + ": " + l.text).join("\n")) : esc(a[c])).join(","));
  download(`JobHunt_${todayISO()}.csv`, "﻿" + [cols.join(",")].concat(rows).join("\r\n"), "text/csv");
};
// Merge jobs/resumes from a backup file or from text Claude prepared. Same job = same id or same normalised link.
function mergeData(data) {
  let added = 0, updated = 0;
  data.apps.forEach(x => { const m = S.apps.find(a => a.id === x.id || (x.link && normUrl(a.link) === normUrl(x.link)));
    if (m) { Object.assign(m, x, { id: m.id }); updated++; }
    else { S.apps.push(Object.assign({ id: x.id || newId(), created: new Date().toISOString(), date: todayISO(), status: "Applied", log: [] }, x)); added++; } });
  (data.resumes || []).forEach(r => { const m = S.resumes.find(x => x.id === r.id || x.name === r.name); if (m) Object.assign(m, r, { id: m.id }); else S.resumes.push(r); });
  Object.assign(S.checks, data.checks || {}); if (data.goal) S.goal = data.goal;
  persist(); render(); return { added, updated };
}
// Accepts {apps:[...]}, [...] or a single job object, optionally wrapped in ``` fences.
function parsePasted(text) {
  const t = (text || "").replace(/```(json)?/g, "").trim(); const d = JSON.parse(t.slice(t.search(/[[{]/)));
  const data = Array.isArray(d) ? { apps: d } : Array.isArray(d.apps) ? d : d.company ? { apps: [d] } : null;
  if (!data || !data.apps.every(a => a && a.company)) throw new Error("this isn't job data from Claude");
  return data;
}
function pasteText(text) {
  const msg = $("#pasteMsg"); msg.hidden = false;
  try { const d = parsePasted(text), r = mergeData(d);
    msg.textContent = `Added ${r.added}, updated ${r.updated}: ${d.apps.map(a => a.company).join(", ")}`; msg.style.color = "var(--good)"; chip = "all"; $("#q").value = ""; renderApps(); return true; }
  catch (err) { msg.textContent = "Couldn't add: " + err.message + ". Copy Claude's whole block and try again."; msg.style.color = "var(--bad)"; return false; }
}
$("#pasteBtn").onclick = async () => {
  let text = ""; try { text = await navigator.clipboard.readText(); } catch (e) {}
  if (text && /"company"/.test(text)) { pasteText(text); return; }
  $("#pText").value = ""; $("#pdlg").showModal();
};
$("#pCancel").onclick = () => $("#pdlg").close();
$("#pfrm").addEventListener("submit", e => { e.preventDefault(); if (pasteText($("#pText").value)) $("#pdlg").close(); });

$("#importFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text()); if (!Array.isArray(data.apps)) throw new Error("not a backup file");
    const { added, updated } = mergeData(data); $("#mMsg").textContent = `Restored: ${added} new, ${updated} updated.`;
  } catch (err) { $("#mMsg").textContent = "Couldn't import: " + err.message; }
  e.target.value = "";
};

(async () => {
  S = await loadState(); normalise(); render();
  const h = location.hash.slice(1); if (TABS.includes(h)) go(h);
})();
