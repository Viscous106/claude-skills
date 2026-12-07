// Every tab in this Chrome is driven by Claude (it is the dedicated test browser), so keep them all in one tab group
// named "AI" per window. Grouping is serialised: two tabs opening at once must not create two groups.
const TITLE = "AI";
const COLOR = "purple";

let queue = Promise.resolve();
const enqueue = (fn) => (queue = queue.then(fn).catch((e) => console.warn("ai-tabs:", e)));

async function groupTab(tab) {
  if (!tab || tab.id == null || tab.pinned) return;
  const fresh = await chrome.tabs.get(tab.id).catch(() => null); // may have closed already
  if (!fresh || fresh.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) return;
  const existing = await chrome.tabGroups.query({ windowId: fresh.windowId, title: TITLE });
  if (existing.length) {
    await chrome.tabs.group({ tabIds: [fresh.id], groupId: existing[0].id });
  } else {
    const groupId = await chrome.tabs.group({ tabIds: [fresh.id], createProperties: { windowId: fresh.windowId } });
    await chrome.tabGroups.update(groupId, { title: TITLE, color: COLOR, collapsed: false });
  }
}

const sweep = async () => { for (const t of await chrome.tabs.query({})) await groupTab(t); };

chrome.tabs.onCreated.addListener((t) => enqueue(() => groupTab(t)));
chrome.tabs.onAttached.addListener((id) => enqueue(async () => groupTab(await chrome.tabs.get(id))));
chrome.runtime.onStartup.addListener(() => enqueue(sweep));
chrome.runtime.onInstalled.addListener(() => enqueue(sweep));
enqueue(sweep); // loaded with --load-extension: neither event is guaranteed, so also sweep on worker start
