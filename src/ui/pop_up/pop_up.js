//POP_UP Controls
async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function fallbackGroupTabs(tab) {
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

// Open side panel button (already present)
document.getElementById('open-panel').addEventListener('click', async () => {
  const tab = await getActiveTab();
  try {
    await chrome.sidePanel.open({ tabId: tab?.id });
  } catch (e) {
    console.warn("sidePanel.open failed:", e);
  }
});

// Group Tabs button
document.getElementById('group-tabs').addEventListener('click', async () => {
  const tab = await getActiveTab();

  // 1) Open side panel so panel registers listener
  try {
    if (tab?.id) await chrome.sidePanel.open({ tabId: tab.id });
    else await chrome.sidePanel.open();
  } catch (e) {
    console.warn("sidePanel.open failed or not supported:", e);
  }

  await new Promise(r => setTimeout(r, 350));

  
    chrome.runtime.sendMessage({ action: "RUN_GROUP_TABS" }, (resp) => {
      if (chrome.runtime.lastError) {
        console.warn("RUN_GROUP_TABS sendMessage failed:", chrome.runtime.lastError.message);
        fallbackGroupTabs(tab);
      } else {
        console.log("Forwarded RUN_GROUP_TABS to panel");
      }
    }); 
});

// View History button -> open side panel and request tracker tab
document.getElementById('view-history').addEventListener('click', async () => {
  const tab = await getActiveTab();

  try {
    if (tab?.id) await chrome.sidePanel.open({ tabId: tab.id });
    else await chrome.sidePanel.open();
  } catch (e) {
    console.warn("sidePanel.open failed:", e);
  }

  await new Promise(r => setTimeout(r, 350));

    chrome.runtime.sendMessage({ action: "OPEN_TAB", tabName: "tracker" }, (resp) => {
      if (chrome.runtime.lastError) {
        console.warn("OPEN_TAB sendMessage failed:", chrome.runtime.lastError.message);
      } else {
        console.log("Requested panel to open tracker tab");
      }
    });
  } 
);
