// Context menus: save with the selected text as the JD, and open the dashboard.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "saveSel", title: "Save job (selected text as JD)", contexts: ["selection"] });
  chrome.contextMenus.create({ id: "savePage", title: "Save this job", contexts: ["page"] });
  chrome.contextMenus.create({ id: "dash", title: "Open job dashboard", contexts: ["action"] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "dash") {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
    return;
  }
  if (!tab || !tab.id) return;
  const sel = info.menuItemId === "saveSel" ? (info.selectionText || "") : "";
  await chrome.storage.session.set({ pendingSel: sel });
  chrome.windows.create({
    url: chrome.runtime.getURL(`popup.html?tabId=${tab.id}&win=1`),
    type: "popup", width: 470, height: 760
  });
});
