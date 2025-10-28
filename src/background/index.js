import { getNanoStatus, runSummarizer, runTranslator } from './ai_local.js';

// background/index.js
console.log("Background service worker loaded");

// --- in-memory buffers (short lived) ---
const highlightBuffer = []; // {text, url, title, time, tabId}
const triggerCooldown = {}; // pattern => lastTriggerTs

// cooldown helper (milliseconds)
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

// background/index.js



chrome.runtime.onInstalled.addListener(async () => {
  const status = await getNanoStatus();
  chrome.storage.local.set({ nanoStatus: status });
  console.log("Nano status cached:", status);
});

// Periodically refresh model status
chrome.alarms.create("checkNano", { periodInMinutes: 5 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "checkNano") {
    const status = await getNanoStatus();
    chrome.storage.local.set({ nanoStatus: status });
    chrome.runtime.sendMessage({ type: "nano_status_update", status });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  

  // suggestion_accepted is async — return a Promise so MV3 keeps the port open correctly
  if (msg.type === "suggestion_accepted") {
    return (async () => {
      const { feature, payload } = msg;
      const text = payload.text || "";
      console.log("suggestion accepted");

      let output = "";
      if (feature === "summarize_text") output = await runSummarizer(text);
      else if (feature === "translate_text") output = await runTranslator(text, "en");

      return { result: output };
    })();
  }
});

// Storage keys defaults
function readStorage(key, cb) {
  chrome.storage.local.get(key, (res) => cb(res[key]));
}

function writeStorage(key, value, cb) {
  chrome.storage.local.set({ [key]: value }, () => {
    // notify panel and any listener
    try { chrome.runtime.sendMessage({ type: "storage_updated", section: key }); } catch (e) {}
    if (cb) cb();
  });
}

function saveAction(actionName, meta = {}) {
  chrome.storage.local.get({ history: [] }, (res) => {
    const history = res.history || [];
    const entry = { action: actionName, meta, time: new Date().toLocaleString() };
    const updated = [entry, ...history].slice(0, 5);
    chrome.storage.local.set({ history: updated }, () => {
      chrome.runtime.sendMessage({ type: "storage_updated", section: "history" });
    });
  });
}

function nanoSummarize(text) {
  // simple local mock summarizer: first 40 words
  const words = text.split(/\s/).filter(Boolean);
  if (words.length <= 40) return words.join(" ");
  return words.slice(0, 40).join(" ")  ;
}

// --- Cooldown check ---
function canTrigger(pattern) {
  const last = triggerCooldown[pattern] || 0;
  return (Date.now() - last) > COOLDOWN_MS;
}
function setCooldown(pattern) {
  triggerCooldown[pattern] = Date.now();
}

/* -----------------------
   Main message handler
   ----------------------- */
   // Allow side panel to fetch highlights from memory
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "get_highlights") {
    sendResponse({ highlights: highlightBuffer });
    return true; // async safe
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

  // 1) Highlight detection -> accumulate and maybe trigger study_notes
  if (msg.type === "highlight_detected") {
    const entry = {
      text: msg.text,
      url: msg.url,
      title: msg.title || "",
      time: msg.time || Date.now(),
      tabId: sender.tab?.id
    };
    highlightBuffer.push(entry);
    // keep recent 20 minutes
    const windowMs = 20 * 60 * 1000;
    while (highlightBuffer.length && (Date.now() - highlightBuffer[0].time) > windowMs) highlightBuffer.shift();

    // check pattern: 3 highlights across reading pages
    // We'll require 3 unique page URLs and each text len >=50
    const meaningful = highlightBuffer.filter(h => (h.text || "").length >= 50);
    const uniqueUrls = [...new Set(meaningful.map(h => h.url))];

    if (meaningful.length >= 3 && uniqueUrls.length >= 3 && canTrigger("study_notes")) {
      setCooldown("study_notes");
      // prepare payload (last 3 meaningful highlights)
      const payloadHighlights = meaningful.slice(-6).filter(h => h.text.length >= 50).slice(-3);
      // Save pattern entry
      const patternEntry = { pattern: "study_notes", highlights: payloadHighlights, detectedAt: new Date().toLocaleString() };
      chrome.storage.local.get({ patterns: [] }, (res) => {
        const patterns = res.patterns || [];
        patterns.unshift(patternEntry);
        chrome.storage.local.set({ patterns }, () => {
          chrome.runtime.sendMessage({ type: "storage_updated", section: "patterns" });
        });
      });
      // prompt user via suggestion card in the tab that triggered last highlight
      const lastTab = sender.tab?.id;
      chrome.tabs.sendMessage(lastTab, {
        type: "show_suggestion",
        feature: "study_notes",
        message: `Create Quick Notes from your recent highlights?`,
        payload: { highlights: payloadHighlights }
      });
      saveAction("Pattern Detected: study_notes", { highlightsCount: payloadHighlights.length });
    }
    if (sendResponse) sendResponse({ status: "ok" });
    return true;
  }

  // 2) Received user decision from suggestion card
  if (msg.type === "suggestion_accepted") {
    const { feature, payload } = msg;
    console.log("Background: suggestion accepted for feature", feature);

    if (feature === "study_notes") {
      // payload.highlights = array
      const highlights = (payload && payload.highlights) ? payload.highlights : [];
      const combined = highlights.map(h => h.text).join("\n\n");
      (async () => {
        try {
          const rawSummary = await runSummarizer(combined);
          console.log("BACKGROUND: runSummarizer returned:", typeof rawSummary, rawSummary);
          const summary = (typeof rawSummary === "string")
            ? rawSummary
            : (rawSummary && (rawSummary.summary || rawSummary.text)) || String(rawSummary);

          chrome.storage.local.get({ notes: [] }, (res) => {
            const notes = res.notes || [];
            notes.unshift({
              title: `Notes - ${new Date().toLocaleString()}`,
              summary,
              source: highlights,
              time: new Date().toLocaleString()
            });
            chrome.storage.local.set({ notes }, () => {
              console.log("BACKGROUND: note saved with summary");
              chrome.runtime.sendMessage({ type: "storage_updated", section: "notes" });
              if (sendResponse) sendResponse({ status: "ok" });
            });
          });
        } catch (err) {
          console.error("Error running summarizer for study_notes:", err);
          if (sendResponse) sendResponse({ status: "error", error: String(err) });
        }
      })();

      return true; // keep message channel open for async sendResponse


    // default
    saveAction(`Suggestion accepted: ${feature}`);
    if (sendResponse) sendResponse({ status: "ok" });
    return true;
  }}

  // 3) suggestion declined
  if (msg.type === "suggestion_declined") {
    saveAction(`Suggestion declined: ${msg.feature}`);
    if (sendResponse) sendResponse({ status: "ok" });
    return true;
  }

  // 4) requests from panel to read storage or undo
  if (msg.type === "get_storage") {
    const key = msg.key;
    chrome.storage.local.get({ [key]: [] }, (res) => {
      sendResponse({ [key]: res[key] || [] });
    });
    return true; // async
  }


  // No default response here — let specific listeners respond.
  // console.log("Background received message (no handler):", msg);
  return;
});


//context-menus

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "ai-group-tabs",
    title: "Group My Tabs with Gemini Nano",
    contexts: ["page", "action"]
  });

  chrome.contextMenus.create({
    id: "ai-summarize-tab",
    title: "Summarize This Page with Gemini Nano",
    contexts: ["page"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "ai-group-tabs") {
    console.log("Context menu → Group tabs (open side panel then forward)");

    // Try to open the side panel so the panel's onMessage listener is registered
    try {
      if (tab?.windowId) {
        await chrome.sidePanel.open({ windowId: tab.windowId });
      } else {
        await chrome.sidePanel.open();
      }
    } catch (e) {
      console.warn("sidePanel.open failed or not supported:", e);
    }

    // Give panel time to load and register its runtime.onMessage handler, then forward action
    setTimeout(() => {
      chrome.runtime.sendMessage({ action: "RUN_GROUP_TABS" }, (resp) => {
        if (chrome.runtime.lastError) {
          console.warn("RUN_GROUP_TABS sendMessage failed:", chrome.runtime.lastError.message);
          // Optional fallback: trigger grouping in background if panel not available
        } else {
          console.log("Forwarded RUN_GROUP_TABS to panel");
        }
      });
    }, 10000);

    return;
  }

  if (info.menuItemId === "ai-summarize-tab" && tab?.id) {
    console.log("🧾 Context menu → Summarize tab", tab.id);
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch (e) {
      console.warn("sidePanel.open failed or not supported:", e);
    } // ensure panel visible

    await new Promise(r => setTimeout(r, 2000));
    
    // use callback and check chrome.runtime.lastError to avoid uncaught rejection
    chrome.runtime.sendMessage({ action: "RUN_SUMMARIZE", tabId: tab.id }, (resp) => {
      if (chrome.runtime.lastError) {
        console.warn("RUN_SUMMARIZE sendMessage failed:", chrome.runtime.lastError.message);
        // optional: fallback behavior could be triggered here (e.g. perform summarization in background)
      } else {
        console.log("RUN_SUMMARIZE forwarded to panel");
      }
    });
  }
});

//  Topic Tracker
// --- Helpers ---
function getKeywords(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")   // replace non-alnum with space to avoid concatenation
    .split(/\s+/)
    .map(s => s.trim())
    .filter(w => w.length > 3);
}

function getSimilarity(a, b) {
  const setA = new Set(getKeywords(a));
  const setB = new Set(getKeywords(b));
  if (setA.size === 0 && setB.size === 0) return 0;
  const intersection = [...setA].filter(x => setB.has(x)).length;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function extractTopic(title) {
  const words = getKeywords(title);
  return words.slice(0, 3).join(" ");
}

function normalizeForMatch(s) {
  const kws = getKeywords(s);
  return kws.length ? kws.join(" ") : "";
}

function hostnameFromUrl(u) {
  try {
    if (!u || typeof u !== "string") return "";
    const parsed = new URL(u);
    return parsed.hostname.toLowerCase();
  } catch (_err) {
    return "";
  }
}

// --- Clustering ---
function clusterTabs(titles) {
  const clusters = [];
  const SIMILARITY_THRESHOLD = 0.3;
  for (const title of titles) {
    let found = false;
    for (const c of clusters) {
      const sim = getSimilarity(title, c.representative);
      if (sim > SIMILARITY_THRESHOLD) {
        c.items.push(title);
        found = true;
        break;
      }
    }
    if (!found) clusters.push({ topic: extractTopic(title), representative: title, items: [title] });
  }
  return clusters.sort((a, b) => b.items.length - a.items.length);
}

// --- Tracking ---
const trackedTabs = {};           // tabId -> title
const MIN_TABS_FOR_TOPIC = 5;

// onUpdated: track tab titles when load completes
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete" || !tab || !tab.title) return;
  trackedTabs[tabId] = tab.title;

  const titles = Object.values(trackedTabs);
  if (titles.length < MIN_TABS_FOR_TOPIC) return;

  const clusters = clusterTabs(titles);
  const topCluster = clusters[0];
  if (topCluster && topCluster.items.length >= MIN_TABS_FOR_TOPIC) {
    const topic = topCluster.topic || "";
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab?.id) {
      chrome.tabs.sendMessage(activeTab.id, {
        type: "SHOW_TOPIC_SUGGESTION",
        topic,
        count: topCluster.items.length
      });
    }
  }
});

// onRemoved: prune trackedTabs to avoid stale data
chrome.tabs.onRemoved.addListener(tabId => {
  if (tabId in trackedTabs) delete trackedTabs[tabId];
});

// Grouping handler (called by content script via runtime message)
chrome.runtime.onMessage.addListener(async (msg, sender) => {
  if (msg.type === "GROUP_TOPIC_TABS" && msg.topic) {
    try {
      const allTabs = await chrome.tabs.query({});
      const topicNormalized = normalizeForMatch(msg.topic); // e.g. "canva design create"
      const topicFirstKeyword = topicNormalized.split(/\s+/).filter(Boolean)[0] || topicNormalized;

      if (!topicFirstKeyword) {
        console.warn("Grouping aborted: empty topic after normalization:", msg.topic);
        return;
      }

      const matchingTabs = allTabs.filter(t => {
        try {
          if (t.title) {
            const titleNorm = normalizeForMatch(t.title);
            if (titleNorm && titleNorm.includes(topicFirstKeyword)) return true;
          }
          if (t.url) {
            const host = hostnameFromUrl(t.url);
            if (host && host.includes(topicFirstKeyword)) return true;
            if (t.url.toLowerCase().includes(topicFirstKeyword)) return true;
          }
        } catch (err) {
          console.warn("Error checking tab for match:", t.id, err);
        }
        return false;
      });

      if (matchingTabs.length === 0) {
        console.log("No matching tabs found for topic (normalized):", topicFirstKeyword, "original:", msg.topic);
        return;
      }

      const tabIds = matchingTabs.map(t => t.id).filter(id => typeof id === "number");
      if (tabIds.length === 0) {
        console.log("No numeric tab IDs found to group for topic:", msg.topic);
        return;
      }

      const groupId = await chrome.tabs.group({ tabIds });
      await chrome.tabGroups.update(groupId, { title: msg.topic, color: "blue" });
      console.log(`✅ Grouped ${tabIds.length} tabs under: ${msg.topic}`);
    } catch (err) {
      console.error("❌ Error grouping tabs:", err);
    }
  }
});

