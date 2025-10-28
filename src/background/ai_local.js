// background/ai.js
console.log("AI API layer loaded");

// Generic model availability check
export async function getNanoStatus() {


  const checks = {
    summarizer: true ? await self.Summarizer.availability() : "unavailable",
    translator: true ? await self.Translator.availability({sourceLanguage:'hi',targetLanguage:'en'}) : "unavailable",
  };
  return checks;
}

// Summarizer API
export async function runSummarizer(text) {
  try {
    console.log("runSummarizer: checking availability...");
    const status = await (self.Summarizer && self.Summarizer.availability ? self.Summarizer.availability() : "unavailable");
    console.log("runSummarizer: status:", status);

    // If downloadable, kick off download then wait briefly for readiness
    if (status === "downloadable" || status === "after-download") {
      console.log("runSummarizer: starting model download...");
      try {
        await self.Summarizer.create({
          type: "key-points",
          format: "markdown",
          monitor(m) {
            m.addEventListener && m.addEventListener('downloadprogress', (e) => {
              console.log("summarizer download:", e.loaded, "/", e.total);
            });
          }
        });
      } catch (e) {
        console.warn("runSummarizer: create(start) error:", e);
      }
      // poll for availability up to short timeout
      const start = Date.now();
      while (Date.now() - start < 10000) {
        const s2 = await self.Summarizer.availability();
        if (s2 === "available" || s2 === "readily") break;
        await new Promise(r => setTimeout(r, 500));
      }
    }

    if (!self.Summarizer || !self.Summarizer.create) {
      console.warn("runSummarizer: Summarizer API not present, using fallback.");
      return fallback(text);
    }

    const model = await self.Summarizer.create({
      type: "key-points",
      format: "markdown",
      monitor(m) {
        m.addEventListener && m.addEventListener('downloadprogress', (e) => {
          console.log(`Summarizer download progress: ${e.loaded}/${e.total}`);
        });
      }
    });
    console.log("runSummarizer: model created:", !!model);

    const result = await (model.summarize ? model.summarize(text) : (model.run ? model.run(text) : null));
    console.log("runSummarizer: raw result:", result);

    // Normalize to a plain string (handle many shapes)
    if (typeof result === "string") return result;
    if (result && typeof result === "object") {
      const candidate = result.summary || result.text || result.output || result.generatedText || result.result;
      if (typeof candidate === "string") return candidate;
      if (Array.isArray(result.choices) && result.choices[0]) {
        const c = result.choices[0].text || result.choices[0].content || result.choices[0].output;
        if (typeof c === "string") return c;
      }
      return JSON.stringify(result);
    }

    return fallback(text);
  } catch (e) {
    console.warn("runSummarizer fallback used:", e);
    return fallback(text);
  }
}

// Translator API
export async function runTranslator(text, lang = "en") {
  try {
    if (!self.ai || !self.translator) throw new Error("Translator not available");
    const status = await ai.translator.availability({sourceLanguage:'hi', targetLanguage: 'en'});
    if (status !== "readily") throw new Error(status);
    const translator = await ai.translator.create({ targetLanguage: lang });
    const result = await translator.translate(text);
    return result.translatedText;
  } catch (e) {
    console.warn("Translator fallback used:", e);
    return `[Translated to ${lang}]: ${text}`;
  }
}



// Generic fallback
export function fallback(text) {
  const sentences = text.split(/[.!?]/).map(s => s.trim()).filter(Boolean);
  return "• " + sentences.slice(0, 3).join("\n• ") + ".";
}

