// Shared data helpers (popup + dashboard). All data stays in chrome.storage.local on this computer.
const STATUSES = ["Saved (not applied)", "Applied", "Shortlisted / viewed", "Recruiter call", "Interview scheduled", "Interview done", "Offer", "Rejected", "No response"];
const SOURCES = ["Naukri", "LinkedIn", "Career portal", "Referral", "Email", "Instahyre", "foundit", "Consultant / recruiter", "Other"];
const TYPES = ["Product", "Service", "Startup", "Other"];

async function loadState() {
  const { state } = await chrome.storage.local.get("state");
  const s = state || {};
  s.apps = s.apps || []; s.resumes = s.resumes || []; s.checks = s.checks || {}; s.materials = s.materials || []; s.goal = s.goal || 20;
  s.settings = s.settings || { saveJdFile: true };
  return s;
}
async function saveState(s) { await chrome.storage.local.set({ state: s }); }

function todayISO() {
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

// Same job = same normalised link.
function normUrl(u) {
  try {
    const x = new URL(u);
    if (x.hostname.includes("linkedin.com")) {
      const id = x.searchParams.get("currentJobId") || (x.pathname.match(/\/jobs\/view\/(\d+)/) || [])[1];
      if (id) return "https://www.linkedin.com/jobs/view/" + id + "/";
    }
    return x.origin + x.pathname.replace(/\/+$/, "");
  } catch (e) { return (u || "").trim(); }
}
function safeName(s) { return (s || "Unknown").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Unknown"; }

function jdFileText(a) {
  return [
    `Company: ${a.company}`, `Role: ${a.role}`, `Location: ${a.location || ""}`, `Experience: ${a.experience || ""}`,
    `Salary: ${a.salary || ""}`, `Source: ${a.source}`, `Applied: ${a.date}`, `Resume sent: ${a.resume || ""}`,
    `Link: ${a.link}`, "", "----- JOB DESCRIPTION -----", "", a.jd || ""
  ].join("\n");
}
function downloadJd(a) {
  const url = "data:text/plain;charset=utf-8," + encodeURIComponent(jdFileText(a));
  const filename = `JobHunt/${safeName(a.company)}/${safeName(a.role || "Job")}_${a.date}.txt`;
  return chrome.downloads.download({ url, filename, conflictAction: "uniquify", saveAs: false }).catch(() => {});
}
