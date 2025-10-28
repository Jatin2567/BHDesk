// ui/panel/panel.js
(async function () {
  // tab loader
  const tabButtons = document.querySelectorAll("#tabs button");
  async function loadTab(tabName, btn) {
    tabButtons.forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    const html = await fetch(`tabs/${tabName}.html`).then(r => r.text());
    document.getElementById("tab-content").innerHTML = html;

    // after injection, run refreshers
    if (tabName === "quick_notes")refreshNotes();

async function summarizeTextLocally(text) {
  try {
    const status = await Summarizer.availability();
    if (status === "downloadable" || status === "after-download") {
      console.log("⬇️ Model downloadable — triggering download...");
      await Summarizer.create({ type: "key-points", format: "markdown" });
      throw new Error("Downloading model — please retry in a moment.");
    }
    if (status !== "available") throw new Error(status);

    const model = await Summarizer.create({
    type: "key-points",
    format: "markdown",
    monitor(m) {
      m.addEventListener('downloadprogress', (e) => {
        console.log(`Download progress: ${e.loaded} / ${e.total}`);
      });
   }
  });

    const result = await model.summarize(text);
    return result
  } catch (e) {
    console.warn("Summarizer fallback used:", e);
    return "• " + text.split(/[.!?]/).slice(0, 3).join("\n• ") + ".";
  }
}
window.summarizeTextLocally = summarizeTextLocally;
  setTimeout(() => {
  const summarizeBtn = document.getElementById("summarize-btn");
  if (!summarizeBtn) return;

  summarizeBtn.onclick = async () => {
    console.log("🖱️ Summarize button clicked — fetching highlights from background...");

    // Ask background for in-memory highlights
    chrome.runtime.sendMessage({ type: "get_highlights" }, async (res) => {
      if (chrome.runtime.lastError) {
        console.error("Message error:", chrome.runtime.lastError);
        return;
      }

      const highlights = res?.highlights || [];
      console.log("📄 Received highlights:", highlights);

      if (highlights.length === 0) {
        alert("No recent highlights found. Highlight text first!");
        return;
      }

      // Combine all highlight texts
      const combinedText = highlights.map(h => h.text).join("\n\n");
      console.log("🚀 Running summarizer locally...");

      // Run summarizer locally (on-device)
      const summary = await summarizeTextLocally(combinedText);
      console.log(summary);
      // Save the generated summary as a new note
      chrome.storage.local.get({ notes: [] }, (res2) => {
        const notes = res2.notes || [];
        notes.unshift({
          title: "Quick Note - " + new Date().toLocaleString(),
          summary,
          time: new Date().toLocaleString(),
        });
        chrome.storage.local.set({ notes }, () => {
          console.log("✅ Summary saved to notes");
          refreshNotes();
        });
      });
    });
  };
}, 100);


async function translatorTextLocally(text) {
  try {
    const status = await Translator.availability({sourceLanguage:'hi',targetLanguage: 'en'});
    if (status === "downloadable" || status === "after-download") {
      console.log("⬇️ Model downloadable — triggering download...");
      await Translator.create({ sourceLanguage:'hi',targetLanguage: 'en' });
      }
    if (status !== "available") throw new Error(status);

    const model = await Translator.create({
    sourceLanguage:'hi',
    targetLanguage: 'en',
    monitor(m) {
      m.addEventListener('downloadprogress', (e) => {
        console.log(`Download progress: ${e.loaded} / ${e.total}`);
      });
   }
  });

    const result = await model.translate(text);
    return result
  } catch (e) {
    console.warn("translator fallback used:", e);
    return "• " + text.split(/[.!?]/).slice(0, 3).join("\n• ") + ".";
  }
}
window.translatorTextLocally = translatorTextLocally;
  setTimeout(() => {
  const translatorBtn = document.getElementById("translate-btn");
  if (!translatorBtn) return;

  translatorBtn.onclick = async () => {
    console.log("🖱️ translator button clicked — fetching highlights from background...");

    // Ask background for in-memory highlights
    chrome.runtime.sendMessage({ type: "get_highlights" }, async (res) => {
      if (chrome.runtime.lastError) {
        console.error("Message error:", chrome.runtime.lastError);
        return;
      }

      const highlights = res?.highlights || [];
      console.log("📄 Received highlights:", highlights);

      if (highlights.length === 0) {
        alert("No recent highlights found. Highlight text first!");
        return;
      }

      // Combine all highlight texts
      const combinedText = highlights.map(h => h.text).join("\n\n");
      console.log("🚀 Running translator locally...");

      // Run summarizer locally (on-device)
      // Save the generated translation as a new note
      const translation = await translatorTextLocally(combinedText);
     console.log(translation);
      chrome.storage.local.get({ notes: [] }, (res2) => {
        const notes = res2.notes || [];
        notes.unshift({
          title: "Quick Note - " + new Date().toLocaleString(),
          summary:translation,
          time: new Date().toLocaleString(),
        });
        chrome.storage.local.set({ notes }, () => {
          console.log("✅ translator saved to notes");
          refreshNotes();
        });
      });
    });
  };
}, 100);

    if (tabName === "tracker") refreshHistory();
    if (tabName === "patterns") refreshPatterns();
  }

  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => loadTab(btn.dataset.tab, btn));
  });

  // initial
  loadTab("quick_notes", document.querySelector('[data-tab="quick_notes"]'));

  
// Helper: escape HTML to avoid injection
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  const s = (typeof str === "string") ? str : (str?.summary || str?.text || JSON.stringify(str));
  return String(s).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

// Helper: format summary text for display
function formatSummaryForHtml(text) {
  if (!text) return "";
  const esc = escapeHtml(text);

  // If bullet-style (lines starting with "* "), create a <ul>
  if (/^\s*\*\s+/m.test(esc)) {
    const items = esc.split(/\r?\n/).map(line => line.replace(/^\s*\*\s+/, '').trim()).filter(Boolean);
    return `<ul style="margin:0;padding-left:1.2rem;">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
  }

  // Otherwise preserve line breaks
  return esc.replace(/\r?\n/g, "<br>");
}

// Replace or add this function in panel.js
function refreshNotes() {
  const active = document.getElementById("active-note");
  const list = document.getElementById("notes-history");
  if (!active || !list) return;

  chrome.storage.local.get({ notes: [] }, (res) => {
    const notes = res.notes || [];

    // No notes: show placeholder and empty history
    if (notes.length === 0) {
      active.classList.add("empty");
      active.innerHTML = `<div class="placeholder"><p>Select text on a page and choose an action above, or click a past note below.</p></div>`;
      list.innerHTML = `<li>No notes yet.</li>`;
      return;
    }

    // Latest summary (first item)
    const latest = notes[0];
    const latestHtml = formatSummaryForHtml(latest.summary || "");

    active.classList.remove("empty");
    active.innerHTML = `
      <div class="note-output" style="white-space:normal; line-height:1.5;">
        ${latestHtml}
      </div>
    `;

    // History list (all notes)
    list.innerHTML = notes.map((n, idx) => {
      // Safely coerce summary to a string (handle objects, promises, etc.)
      const rawSummary = (typeof n.summary === "string")
        ? n.summary
        : (n.summary && (n.summary.summary || n.summary.text)) || JSON.stringify(n.summary || "");
      const noNewlines = String(rawSummary).replace(/\r?\n/g, ' ');
      const preview = escapeHtml(noNewlines).slice(0, 200);
      return `
        <li class="note-history-item" data-idx="${idx}" style="cursor:pointer;">
          <div style="font-weight:600;">${escapeHtml(n.title || "Note")}</div>
          <div style="font-size:0.9rem;margin-top:4px;">${preview}${String(rawSummary).length > 200 ? "…" : ""}</div>
        </li>`;
    }).join("");

    // attach click handlers for history items — show the clicked note in active area
    list.querySelectorAll(".note-history-item").forEach(item => {
      item.onclick = () => {
        const idx = Number(item.dataset.idx);
        const note = notes[idx];
        if (!note) return;
        const html = formatSummaryForHtml(note.summary || "");
        active.classList.remove("empty");
        active.innerHTML = `<div class="note-output" style="white-space:normal; line-height:1.5;">${html}</div>`;
      };
    });
  });
}


  function refreshHistory() {
    const list = document.getElementById("history-list");
    if (!list) return;
    chrome.runtime.sendMessage({ type: "get_storage", key: "history" }, (resp) => {
      const items = resp && resp.history ? resp.history : [];
      if (items.length === 0) {
        list.innerHTML = `<li>No recent actions.</li>`;
        return;
      }
      list.innerHTML = items.map(h => `<li><b>${h.action}</b> — ${h.time}</li>`).join("");
    });

    
  }

  function refreshPatterns() {
    const list = document.getElementById("patterns-list");
    if (!list) return;
    chrome.runtime.sendMessage({ type: "get_storage", key: "patterns" }, (resp) => {
      const items = resp && resp.patterns ? resp.patterns : [];
      if (items.length === 0) {
        list.innerHTML = `<li>No patterns detected yet.</li>`;
        return;
      }
      list.innerHTML = items.map(p => {
        if (p.pattern === "study_notes") return `<li>📝 Study Notes (at ${p.detectedAt}) — highlights: ${ (p.highlights||[]).length }</li>`;
        return `<li>${p.pattern} — ${p.detectedAt}</li>`;
      }).join("");
    });
  }

  // react to storage updates (background sends storage_updated or chrome.storage.onChanged)
  chrome.runtime.onMessage.addListener((msg) => {
    try {
      if (!msg || msg.type !== "storage_updated") return;
      const section = msg.section;
      if (section === "notes" && document.querySelector('#notes-list')) refreshNotes();
      if (section === "history" && document.querySelector('#history-list')) refreshHistory();
      if (section === "patterns" && document.querySelector('#patterns-list')) refreshPatterns();
    } catch (e) {
      console.error("panel message handler error:", e);
    }
  });

  // Also listen to chrome.storage changes (in case other parts write)
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.notes) refreshNotes();
    if (changes.history) refreshHistory();
    if (changes.patterns) refreshPatterns();
  });
})();


// panel.js — Universal AI Tab Grouper using Gemini Nano

// panel.js

// Utility: Wait for an element to appear in the DOM
function waitForElement(selector, timeout = 500000) {
  return new Promise((resolve, reject) => {
    const el = document.querySelector(selector);
    if (el) return resolve(el);

    const observer = new MutationObserver(() => {
      const found = document.querySelector(selector);
      if (found) {
        observer.disconnect();
        resolve(found);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeout);
  });
}

// Initialize Automator section (waits until elements actually exist)
async function initAutomatorSection() {
  
    const runBtn = await waitForElement("#run-sample-automator");

    console.log("✅ Automator elements found, attaching listeners…");
    
    runBtn.addEventListener("click", handleRunAutomation);
    
  
}


// ---- Event Handlers ----
async function handleRunAutomation() {
  // Ensure the Automator tab is visible and its DOM is injected
  const automatorBtn = document.querySelector('[data-tab="automator"]');
  if (automatorBtn) automatorBtn.click();
 
try {
  const tabs = await chrome.tabs.query({});
  if (!tabs || tabs.length === 0) {
    return;
  }

  const prompt = `
You are an intelligent assistant that organizes browser tabs.
Given the list of tabs (title + URL + id), group them logically by topic or purpose.
Return valid JSON like:
[
  { "groupName": "Work Docs", "tabIds": [123,124] },
  { "groupName": "Shopping", "tabIds": [125] }
]

Tabs:
${tabs.map(t => `(${t.id}) ${t.title} — ${t.url}`).join("\n")}
  `;

  const session = await LanguageModel.create({ model: "gemini-nano" });
  const response = await session.prompt(prompt);
  console.log("RESPONSE:___          " , response);
  
  let groups = [];
try {
  // Clean any markdown fences or language hints
  const cleaned = response
    .replace(/```json/i, "")   // remove starting ```json
    .replace(/```/g, "")       // remove remaining ```
    .trim();

  // Try to find the JSON array explicitly
  const match = cleaned.match(/\[[\s\S]*\]/);
  if (match) {
    groups = JSON.parse(match[0]);
  } else {
    console.warn("No JSON array found in response:", response);
    groups = [];
  }
} catch (err) {
  console.error("Parsing error:", err, response);
  groups = [];
}
 console.log("GROUPS:____       " ,groups);

  if (!Array.isArray(groups)) {
    console.warn("Unexpected format, wrapping in array:", groups);
    groups = [groups];
  }


  groups = groups.map(g => ({
    groupName: g.groupName || "Untitled Group",
    tabIds: (g.tabIds || []).map(id => Number(id)).filter(Boolean)
  }));

  console.log("✅ Parsed groups from Nano:", groups);



  // Save to storage 
  await chrome.storage.local.set({ aiTabGroups: groups });

  
  // Create Chrome tab groups with correct names
let created = 0;
for (const g of groups) {
  const tabIds = (g.tabIds || []).map(Number).filter(Boolean);

  if (tabIds.length > 0) {
    
    chrome.tabs.group({ tabIds }, async (groupId) => {
      if (chrome.runtime.lastError) {
        console.warn("Group creation failed:", chrome.runtime.lastError.message);
        return;
      }

      if (typeof groupId === "number") {
        created++;
        console.log(`Created group '${g.groupName}' with ID: ${groupId}`);

        
        setTimeout(() => {
          chrome.tabGroups.update(groupId, { 
            title: g.groupName || "Untitled Group",
            color: "blue"
          }, () => {
            if (chrome.runtime.lastError) {
              console.warn("Name update failed:", chrome.runtime.lastError.message);
            } else {
              console.log(`Group '${g.groupName}' updated`);
            }
          });
        }, 150); // small delay to ensure group is ready
      }
    });
  }
}

  
  // Log history 
  const newEntry = {
    time: new Date().toLocaleTimeString(),
    summary: `Grouped ${tabs.length} tabs into ${groups.length} groups.`
  };
  const { automationHistory = [] } = await chrome.storage.local.get("automationHistory");
  automationHistory.unshift(newEntry);
  await chrome.storage.local.set({ automationHistory });

} catch (err) {
  console.error("Gemini Nano grouping failed:", err);
}
}




document.addEventListener("DOMContentLoaded", () => {
  initAutomatorSection();
   
  // Listen for requests from popup/background to open a specific tab in the panel
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.action === "OPEN_TAB" && msg.tabName) {
      const btn = document.querySelector(`[data-tab="${msg.tabName}"]`);
      if (btn) {
        // emulate user click so loadTab runs as usual
        btn.click();
        console.log("PANEL: opened tab from message:", msg.tabName);
      } else {
        // if tab button not found, try loadTab if it's global (defensive)
        if (typeof loadTab === "function") {
          try { loadTab(msg.tabName); } catch (e) { console.warn("loadTab failed:", e); }
        }
      }
    }
  });
  
  // 👂 Listen for background messages (from context menu)
  chrome.runtime.onMessage.addListener(async (msg) => {
    if (msg.action === "RUN_GROUP_TABS") {
      console.log("Triggered from context menu → Running AI grouping");
      await handleRunAutomation(); // use your existing grouping function
    }
    
    if (msg.action === "RUN_SUMMARIZE" && msg.tabId) {
      console.log("Triggered from context menu → Summarizing tab:", msg.tabId);
      console.log(msg.tabId);
      await summarizeTab(msg.tabId);
    }
  });
});
async function summarizeTab(tabId) {
  try {
    // Get the correct tab
    let targetTab;
    if (tabId) {
      targetTab = await chrome.tabs.get(tabId);
    } else {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      targetTab = activeTab;
    }

    if (!targetTab || !targetTab.url) {
      console.warn("No valid tab found to summarize.");
      return;
    }

    // Make sure session object is available
   // Create a LanguageModel session for summarization (gemini-nano).
    // This ensures summarizeTab works independently of other flows.
    let session;
    try {
      
      session = await LanguageModel.create({ model: "gemini-nano" });
      
    } catch (e) {
      console.error("Failed to create language model session:", e);
      return;
    }


    const prompt = `
Summarize the key content of this web page in 3–4 bullet points.
Return plain text only.

Page:
${targetTab.title}
${targetTab.url}
`;
    console.log(prompt);
    // Run summarization
    const rawSummary = await session.prompt(prompt);
    const summary = (typeof rawSummary === "string")
      ? rawSummary
      : (rawSummary?.summary || rawSummary?.text || JSON.stringify(rawSummary));

    // Display summary in the automation panel (if available)
    const list = document.getElementById("active-note");
    if (list) {
      list.innerHTML = `
        <li><b>🧾 Summary of ${targetTab.title}</b></li>
        <li>${summary.replace(/\n/g, "<br>")}</li>
      `;
    } else {
      console.log("🧾 Summary of", targetTab.title, ":\n", summary);
    }

    // Save to chrome.storage
    const stored = await chrome.storage.local.get("summaries");
    const summaries = stored.summaries || [];
    summaries.unshift({
      tabId: targetTab.id,
      title: targetTab.title,
      url: targetTab.url,
      summary,
      timestamp: new Date().toISOString(),
    });

    await chrome.storage.local.set({ summaries });

  } catch (err) {
    console.error("❌ Summarization failed:", err);
  }
}
 