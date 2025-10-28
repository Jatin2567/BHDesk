// content/highlight.js
(function () {
  if (window.__gemini_highlight_installed) return;
  window.__gemini_highlight_installed = true;

  console.log("content/highlight.js loaded on", location.href);

  document.addEventListener("mouseup", () => {
    const selected = window.getSelection().toString().trim();
    if (!selected || selected.length < 30) return;

    const payload = {
      type: "highlight_detected",
      text: selected,
      url: location.href,
      title: document.title || "",
      time: Date.now(),
      lang: document.documentElement.lang || ""
    };

    try {
      chrome.runtime.sendMessage(payload, (response) => {
        if (chrome.runtime.lastError) {
          console.warn("Message failed:", chrome.runtime.lastError.message);
        } else {
          console.log("Highlight sent successfully:", payload.text.slice(0, 60));
        }
      });
    } catch (err) {
      console.error("Highlight send failed:", err);
    }
  });
})();
