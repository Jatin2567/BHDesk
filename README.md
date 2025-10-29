# BHDesk -😁 Browser Helper for Productivity Desk  

**Offline-first AI Chrome Extension powered by Gemini Nano**  

BHDesk is an **AI-powered productivity hub** designed to help you summarize, translate, organize, and analyze your browsing activity — all **locally** on your device, ensuring **maximum privacy**.  

It intelligently detects patterns in your browsing behavior and assists you with smart suggestions like creating study notes, tracking topics, or grouping related tabs — all without an internet connection.

---

## 🚀 Problem Solved

Modern browsing often leads to **tab chaos, scattered notes, and context switching**.  
People waste time jumping between note apps, translators, and summarizers.  

**BHDesk solves this problem by:**
- Bringing **summarization, translation, and tab organization** inside the browser itself.  
- Using **Gemini Nano (on-device AI)** for **offline intelligence**.  
- Offering **contextual suggestions** like creating study notes or grouping similar tabs.  
- Keeping all data **fully private and offline** — no external APIs or cloud calls.

---

## 💡 Key Features

### 🔹 Panel Interface
- **Quick Notes:** Summarize and translate highlighted text (Hindi ↔ English).  
- **Automator:** Automatically group tabs using AI.  
- **Action Tracker:** View your last five productivity actions.  
- **Pattern Detection:** See all your past AI-triggered suggestions.  
- **Analyzer:** *(Coming soon)* — will use online AI models for advanced analysis.

### 🔹 Context Menu (Right-click)
1. **Group My Tabs with Gemini Nano** → Automatically groups similar tabs.  
2. **Summarize This Page with Gemini Nano** → Generates a summary for the current page (view in Quick Notes).  

### 🔹 AI Pattern Detection
1. **Study Notes:**  
   - When text ≥ 50 characters is highlighted on 3+ unique pages, BHDesk suggests creating Quick Notes.  
   - On acceptance, summaries are auto-generated and saved.  

2. **Topic Tracker:**  
   - Detects similar-topic tabs and suggests grouping them with a meaningful name.  

---

## 🧩 Tech Stack & APIs Used

| Component | Description |
|------------|-------------|
| **Chrome Extensions API** | Handles storage, tab grouping, messaging, and UI rendering. |
| **Gemini Nano (Chrome AI)** | Powers offline summarization, pattern recognition, and suggestions. |
| **Prompt API** | Used in summarization, grouping, and prompt-driven AI responses. |
| **Summarizer API** | Generates concise summaries from highlighted text and tabs. |
| **Translator API** | Enables translation (Hindi ↔ English) in Quick Notes. |

**Offline-first by design:**  
Gemini Nano ensures everything runs locally — no cloud dependency, ensuring privacy and responsiveness.

---

## 🧠 System Design (SDD Overview)

### 1️⃣ Architecture
- **Frontend:** Chrome Extension UI (Popup, Panel, and Tabs).  
- **Backend:** Local AI task handler using Gemini Nano.  
- **Storage:** Chrome Local Storage for saving notes and actions.  
- **Pattern Engine:** Lightweight rule-based + AI-assisted detection logic.  

### 2️⃣ Core Modules
- **Panel UI Module:** Displays features and navigation tabs.  
- **Content Script:** Interacts with webpage highlights.  
- **Background Service:** Manages AI sessions, context menu logic, and grouping.  
- **Pattern Engine:** Detects recurring user behaviors.  
- **Storage Controller:** Handles data persistence.  

### 3️⃣ Data Flow
1. User highlights or acts on content →  
2. Content script sends data →  
3. Gemini Nano processes locally →  
4. Result (summary/translation/suggestion) stored →  
5. Panel retrieves and displays output.  

---

## ⚙️ Installation

1. Download the ZIP file from **[Demo](https://github.com/Jatin2567/BHDesk/blob/main/demo/BHDesk.zip)**.  
2. Unzip it on your system.  
3. Go to `chrome://extensions`.  
4. Enable **Developer Mode**.  
5. Click **Load Unpacked** → Select the unzipped project folder.  

---

## 🧪 Detailed Testing Procedure (For Reviewers & Judges)

Follow these steps carefully to test all implemented features.  
💡 *Wait times (1–2 minutes) may vary depending on system speed.*

---
(Follow the order for smooth performance -> Panel features , then Context menu features , then pattern and suggestion testing )
### **Panel Features**

1️⃣ **Group Tabs using Automator**
- Close all previous Chrome windows and open a new one (for smooth performance).  
- Open a few tabs.  
- Open the BHDesk pop-up → Click **View (Suggestions Panel)** → Go to **Automator Tab** → Click **Group Tabs**.  
- Your tabs will be grouped automatically in ~1–2 minutes.  

2️⃣ **Summarize Highlighted Text**
- Close all previous Chrome windows and open a new one.  
- Open any webpage with text.  
- Highlight the desired text.  
- Open BHDesk pop-up → Click **View (Suggestions Panel)** → Go to **Quick Notes Tab** → Click **Summarize**.  
- Your summary will appear in the **Active Note Section**.  

3️⃣ **Translate Highlighted Text (Hindi → English)**
- Close all previous Chrome windows and open a new one.  
- Open a webpage with Hindi text.  
- Highlight it → Open BHDesk pop-up → Click **View (Suggestions Panel)** → Go to **Quick Notes Tab** → Click **Translate**.  
- Translation will appear in the **Active Note Section**.  
- Wait ~1–2 minutes for results.  

---

### **Context Menu Features**

4️⃣ **Group Tabs via Right-click**
- Close previous Chrome windows and open a new one.  
- Open several tabs.  
- Right-click anywhere → `BHDesk → Group My Tabs with Gemini Nano`.  
- Tabs will automatically group.  

5️⃣ **Summarize Current Tab via Right-click**
- Close previous Chrome windows and open a new one.  
- Open any tab → Right-click → `BHDesk → Summarize This Page with Gemini Nano`.  
- The summary will be stored in Quick Notes → Active Note.  
- Wait ~1–2 minutes.  

---

### **Pattern & Suggestion Testing**

6️⃣ **Study Notes Pattern**
- Close previous Chrome windows and open a new one.  
- Open 3 or more tabs (recommended: 3) with readable text.  
- Highlight text (≥50 characters) in each tab.  
- A suggestion will appear: **“Make Quick Notes”** → Click **Accept**.  
- Summaries for all highlights will appear in **Quick Notes → Active Note**.  

7️⃣ **Topic Tracker Pattern**
- Close previous Chrome windows and open a new one.  
- Open 5–7 tabs on similar topics (e.g., search “Google” 5–7 times).  
- A suggestion will appear to **Group Tabs by Topic** → Click **Accept**.  
- Tabs will be grouped automatically.  

---

## 📸 Demo

[Demo Video](https://youtu.be/qBTDHTuzS1o) 

---

## 🛠️ Developer Notes

- Requires a Chrome version supporting **Gemini Nano (on-device AI)**.  
- Restart Chrome once after installation for best performance.  
- All AI computations are **offline** — no cloud dependency.


---

## 📬 Contact

**Developer:** Jatin Aggarwal
📧 Email: jatin946work@yahoo.com 
🌐 GitHub: https://github.com/Jatin2567

---

## 🪄 Future Roadmap

- [ ] Analyzer Tab with online AI model support  
- [ ] Multi-language summarization  
- [ ] Cloud sync (optional & privacy-conscious)  
- [ ] UI redesign for accessibility  

---

> 🧩 **BHDesk — Your AI-powered, privacy-first productivity assistant inside Chrome.**  
> ✨ Simplify. Summarize. Organize. All offline.
