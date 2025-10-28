(() => {
  const ID = "gemini-suggestion-card";
  const STYLE_ID = "gemini-suggestion-style";

  // --- Styles ---
  if (!document.getElementById(STYLE_ID)) {
    const css = `
      /* Card */
      #${ID} {
        position: fixed;
        right: 20px;
        bottom: 20px;
        width: 340px;
        max-width: calc(100% - 40px);
        background: #ffffff;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(8,15,30,0.14);
        border: 1px solid rgba(15,23,42,0.06);
        padding: 14px;
        font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
        z-index: 2147483647;
        transition: transform .18s ease, opacity .18s ease;
        display: flex;
        gap: 12px;
        align-items: flex-start;
      }
      #${ID}[data-hidden="true"] { opacity: 0; transform: translateY(8px); pointer-events: none; }

      /* Icon */
      #${ID} .g-icon {
        flex: 0 0 44px;
        height: 44px;
        border-radius: 10px;
        display: grid;
        place-items: center;
        font-size: 18px;
        background: linear-gradient(135deg,#f0f9ff,#eef6ff);
      }

      /* Body */
      #${ID} .g-body { flex: 1 1 auto; min-width: 0; }
      #${ID} .g-title {
        font-size: 14px;
        font-weight: 600;
        color: #0f172a;
        margin-bottom: 6px;
        line-height: 1.2;
        overflow-wrap: normal;
        word-break: normal;
        hyphens: none;
      }
      #${ID} .g-title strong { white-space: nowrap; display: inline-block; }
      #${ID} .g-desc { font-size: 13px; color: #000000ff; margin-bottom: 10px; }

      /* Actions */
      #${ID} .g-actions { display:flex; gap:8px; justify-content:flex-end; align-items:center; }
      button.g-btn {
        border: none;
        padding: 8px 12px;
        border-radius: 8px;
        font-size: 13px;
        cursor: pointer;
        white-space: nowrap;
      }
      button.g-primary { background: #003b75ff; color: #fff; box-shadow: 0 6px 12px rgba(11,116,222,0.12); }
      button.g-secondary { background: transparent; border: 1px solid rgba(15,23,42,0.08); color:#0f172a; }
      button.g-ghost { background: transparent; color: #001b52ff; font-weight: 600; padding: 6px 8px; }

      /* compact mode */
      #${ID}[data-compact="true"] { width: 260px; padding:10px; }
      @media (max-width:420px){ #${ID} { left:12px; right:12px; bottom:12px; width:auto; } }
    `.trim();
    const s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = css;
    document.head.appendChild(s);
  }

  // --- Utilities ---
  const safe = (v) => v == null ? "" : String(v);
  const escapeHtml = s => safe(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  const sendMsg = m => { try { chrome.runtime.sendMessage(m); } catch (_) { /* noop */ } };

  function removeCard() {
    const ex = document.getElementById(ID);
    if (!ex) return;
    ex.setAttribute("data-hidden", "true");
    setTimeout(() => ex.remove(), 200);
  }

  function showSuggestionCard({ type = "", feature, message = "", payload = null, topic = null, count = 0, compact = false } = {}) {
    removeCard();

    const card = document.createElement("div");
    card.id = ID;
    if (compact) card.setAttribute("data-compact", "true");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-live", "polite");
    card.tabIndex = -1;

    const icon = document.createElement("div");
    icon.className = "g-icon";
    icon.textContent = topic ? "😁" : "✍️";

    const body = document.createElement("div");
    body.className = "g-body";

    const title = document.createElement("div");
    title.className = "g-title";
    if (topic) {
      title.innerHTML = `Researching <strong>${escapeHtml(topic)}</strong>`;
    } else {
      title.innerText = safe(message) || "Suggestion";
    }

    const desc = document.createElement("div");
    desc.className = "g-desc";
    desc.innerText = topic ? `${Number(count) || 0} related tabs — group or save.` : "";

    body.appendChild(title);
    if (desc.innerText) body.appendChild(desc);

    const actions = document.createElement("div");
    actions.className = "g-actions";

    const groupBtn = document.createElement("button");
    groupBtn.className = "g-btn g-ghost";
    groupBtn.type = "button";
    groupBtn.innerText = "Group";
    groupBtn.style.display = topic ? "" : "none";
    groupBtn.addEventListener("click", () => {
      if (!topic) return;
      sendMsg({ type: "GROUP_TOPIC_TABS", topic });
      title.innerHTML = `✅ Grouped <strong>${escapeHtml(topic)}</strong>`;
      desc.innerText = "";
      groupBtn.style.display = "none";
      dismissBtn.style.display = "none";
      setTimeout(removeCard, 900);
    });

    const acceptBtn = document.createElement("button");
    acceptBtn.className = "g-btn g-primary";
    acceptBtn.type = "button";
    acceptBtn.innerText = "Accept";
    acceptBtn.style.display = topic ? "none" : "";
    acceptBtn.addEventListener("click", () => {
      sendMsg({ type: "suggestion_accepted", feature, payload });
      removeCard();
    });

    const dismissBtn = document.createElement("button");
    dismissBtn.className = "g-btn g-secondary";
    dismissBtn.type = "button";
    dismissBtn.innerText = "Dismiss";
    dismissBtn.addEventListener("click", () => {
      sendMsg({ type: "suggestion_declined", feature, payload, topic });
      removeCard();
    });

    actions.appendChild(groupBtn);
    actions.appendChild(acceptBtn);
    actions.appendChild(dismissBtn);

    card.appendChild(icon);
    card.appendChild(body);
    card.appendChild(actions);
    document.body.appendChild(card);

    setTimeout(() => card.focus(), 20);

    const keyHandler = (e) => {
      if (e.key === "Escape") removeCard();
      else if (e.key === "Enter") {
        if (topic) groupBtn.click(); else acceptBtn.click();
      } else if ((e.key === "g" || e.key === "G") && topic) {
        groupBtn.click();
      }
    };
    card.addEventListener("keydown", keyHandler);

    let timer = null;
    const AUTO = 8000;
    const startAuto = () => { timer = setTimeout(removeCard, AUTO); };
    const stopAuto = () => { clearTimeout(timer); timer = null; };
    card.addEventListener("mouseenter", stopAuto);
    card.addEventListener("mouseleave", startAuto);
    card.addEventListener("focusin", stopAuto);
    card.addEventListener("focusout", startAuto);
    startAuto();
  }

  // Listen for messages to show suggestions
  chrome.runtime.onMessage.addListener(msg => {
    try {
      if (!msg || typeof msg !== "object") return;
      const t = msg.type || "";
      if (["show_suggestion","SHOW_SUGGESTION","show_topic_suggestion","SHOW_TOPIC_SUGGESTION"].includes(t)) {
        showSuggestionCard({
          type: t,
          feature: msg.feature,
          message: msg.message,
          payload: msg.payload,
          topic: msg.topic,
          count: msg.count,
          compact: !!msg.compact
        });
      }
    } catch (e) {
      console.error("suggestion handler error", e);
    }
  });

})();
