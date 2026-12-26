// Comprehensive verification suite for مصحف قالون v3.0.0.
// Usage: npm test  (or node scripts/verify.js)
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { JSDOM, ResourceLoader, VirtualConsole } from "jsdom";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const readBuf = (rel) => readFileSync(path.join(ROOT, rel));

let pass = 0;
let fail = 0;

function ok(cond, name) {
  if (cond) {
    pass++;
    console.log("  ok   " + name);
  } else {
    fail++;
    console.log("  FAIL " + name);
  }
}

function eq(a, b, name) {
  ok(a === b, name + " (" + JSON.stringify(a) + " === " + JSON.stringify(b) + ")");
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(pred, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (pred()) return true;
    await sleep(10);
  }
  return false;
}

function click(win, el) {
  el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
}

function stripJsComments(src) {
  let out = "";
  let i = 0;
  let state = "code";
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    if (state === "code") {
      if (ch === "/" && next === "/") { state = "line"; i += 2; continue; }
      if (ch === "/" && next === "*") { state = "block"; i += 2; continue; }
      if (ch === "'") state = "single";
      else if (ch === '"') state = "double";
      out += ch;
      i++;
    } else if (state === "single") {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) { out += next; i += 2; continue; }
      if (ch === "'") state = "code";
      i++;
    } else if (state === "double") {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) { out += next; i += 2; continue; }
      if (ch === '"') state = "code";
      i++;
    } else if (state === "line") {
      if (ch === "\n") { state = "code"; out += "\n"; }
      i++;
    } else if (state === "block") {
      if (ch === "*" && next === "/") { state = "code"; out += " "; i += 2; continue; }
      if (ch === "\n") out += "\n";
      i++;
    }
  }
  return out;
}

function stripJavaStringsAndComments(src) {
  let out = "";
  let i = 0;
  let state = "code";
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    if (state === "code") {
      if (ch === "/" && next === "/") { state = "line"; i += 2; continue; }
      if (ch === "/" && next === "*") { state = "block"; i += 2; continue; }
      if (ch === '"') { state = "string"; i++; continue; }
      if (ch === "'") { state = "char"; i++; continue; }
      out += ch;
      i++;
    } else if (state === "string") {
      if (ch === "\\") { i += 2; continue; }
      if (ch === '"') state = "code";
      i++;
    } else if (state === "char") {
      if (ch === "\\") { i += 2; continue; }
      if (ch === "'") state = "code";
      i++;
    } else if (state === "line") {
      if (ch === "\n") { state = "code"; out += "\n"; }
      i++;
    } else if (state === "block") {
      if (ch === "*" && next === "/") { state = "code"; i += 2; continue; }
      i++;
    }
  }
  return out;
}

class LocalResourceLoader extends ResourceLoader {
  constructor(opts = {}) {
    super();
    this.failOnce = opts.failOnce || new Set();
  }
  fetch(urlString) {
    let parsed;
    try { parsed = new URL(urlString); } catch (e) {
      const p = Promise.reject(e);
      p.abort = () => {};
      return p;
    }
    if (parsed.origin !== "https://quran.local") {
      const p = Promise.reject(new Error("Blocked external fetch in offline test: " + urlString));
      p.abort = () => {};
      return p;
    }
    let rel = decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
    if (!rel) rel = "index.html";
    if (rel.indexOf("..") !== -1 || rel.indexOf("\\") !== -1) {
      const p = Promise.reject(new Error("Path traversal blocked: " + rel));
      p.abort = () => {};
      return p;
    }
    if (this.failOnce.has(rel)) {
      this.failOnce.delete(rel);
      const p = Promise.reject(new Error("Simulated chunk fetch failure: " + rel));
      p.abort = () => {};
      return p;
    }
    const fullPath = path.join(ROOT, rel);
    const promise = new Promise((resolve, reject) => {
      try { resolve(readFileSync(fullPath)); } catch (err) { reject(err); }
    });
    promise.abort = () => {};
    return promise;
  }
}

async function bootApp(options = {}) {
  const html = read("index.html");
  const jsdomErrors = [];
  const expectedErrorSubstr = options.expectedErrorSubstr || null;

  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (err) => {
    const msg = (err && err.message) ? err.message : String(err);
    const detail = (err && err.detail && err.detail.message) ? err.detail.message : String((err && err.detail) || "");
    if (expectedErrorSubstr && (msg.indexOf(expectedErrorSubstr) !== -1 || detail.indexOf(expectedErrorSubstr) !== -1)) return;
    jsdomErrors.push(msg);
  });

  const scrollCalls = [];
  const bridgeCalls = {
    keepScreenOn: [],
    themeColor: [],
    checkForUpdate: 0,
    startUpdateDownload: [],
    cancelUpdateDownload: 0,
    openExternalUrl: [],
    shareText: [],
    exit: 0
  };

  let curScrollY = 0;
  const loader = new LocalResourceLoader({ failOnce: options.failOnce });

  const dom = new JSDOM(html, {
    url: "https://quran.local/index.html",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    resources: loader,
    virtualConsole,
    beforeParse(win) {
      if (options.seedStorage) {
        for (const [k, v] of Object.entries(options.seedStorage)) {
          win.localStorage.setItem(k, v);
        }
      }
      if (options.onLine === false) {
        Object.defineProperty(win.navigator, "onLine", {
          configurable: true,
          get() { return false; }
        });
      }
      win.scrollTo = (xOrOpts, yVal) => {
        const y = (typeof xOrOpts === "object" && xOrOpts !== null) ? (xOrOpts.top || 0) : (yVal || 0);
        curScrollY = y;
        scrollCalls.push(y);
        if (win.document && win.document.documentElement) {
          win.document.documentElement.scrollTop = y;
        }
      };
      Object.defineProperty(win, "pageYOffset", { configurable: true, get() { return curScrollY; } });
      Object.defineProperty(win, "scrollY", { configurable: true, get() { return curScrollY; } });
      win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
      win.cancelAnimationFrame = (id) => clearTimeout(id);

      if (options.mockBridge !== false) {
        win.AndroidBridge = {
          setKeepScreenOn(on) { bridgeCalls.keepScreenOn.push(!!on); },
          setThemeColor(hex, lightBar) { bridgeCalls.themeColor.push({ hex, lightBar: !!lightBar }); },
          checkForUpdate() { bridgeCalls.checkForUpdate++; },
          startUpdateDownload(url, ver) { bridgeCalls.startUpdateDownload.push({ url, ver }); },
          cancelUpdateDownload() { bridgeCalls.cancelUpdateDownload++; },
          openExternalUrl(url) { bridgeCalls.openExternalUrl.push(url); },
          shareText(txt) { bridgeCalls.shareText.push(txt); },
          exit() { bridgeCalls.exit++; }
        };
      }
    }
  });

  const loaded = await waitFor(() => !!dom.window.App, 5000);
  if (!loaded) {
    throw new Error("Timed out waiting for window.App to boot. jsdomErrors: " + JSON.stringify(jsdomErrors));
  }
  await sleep(30);

  return {
    dom,
    window: dom.window,
    document: dom.window.document,
    App: dom.window.App,
    jsdomErrors,
    scrollCalls,
    bridgeCalls,
    getScrollY: () => curScrollY
  };
}

// ============================================================================
// 1. AUTHENTIC QALOON 604-PAGE DATA INTEGRITY
// ============================================================================
console.log("1. Qaloon 604-page Mushaf data integrity");

const metaSandbox = { window: {} };
vm.runInNewContext(read("data/meta.js"), metaSandbox);
const meta = metaSandbox.window.QURAN_META;
ok(!!meta && typeof meta === "object", "data/meta.js defines window.QURAN_META");
eq(meta.riwaya, "قالون عن نافع", "riwaya is قالون عن نافع");
eq(meta.totalPages, 604, "totalPages is 604");
eq(meta.totalAyahs, 6214, "totalAyahs is 6214 (Madani Akhir)");
eq(meta.surahs.length, 114, "meta has 114 surahs");
eq(meta.juz.length, 30, "meta has 30 juz");
eq(meta.hizb.length, 60, "meta has 60 hizb");
eq(meta.sajdahs.length, 11, "meta has 11 authentic Maliki/Qaloon sajdahs");
eq(meta.pageMeta.length, 604, "meta has 604 pageMeta entries");

const chunks = {};
const chunkSandbox = { window: { __Q_CHUNK(id, obj) { chunks[id] = obj; } } };
for (let c = 1; c <= 6; c++) {
  vm.runInNewContext(read("data/c" + c + ".js"), chunkSandbox);
  ok(!!chunks[c] && typeof chunks[c] === "object", "data/c" + c + ".js loads cleanly via __Q_CHUNK");
}

function getChunkForP(p) {
  if (p <= 100) return 1;
  if (p <= 200) return 2;
  if (p <= 300) return 3;
  if (p <= 400) return 4;
  if (p <= 500) return 5;
  return 6;
}

let uniqueAyahs = 0;
let splitStarts = 0;
let splitEnds = 0;
let linesExact = true;
const surahCounts = {};
for (let p = 1; p <= 604; p++) {
  const rows = chunks[getChunkForP(p)][String(p)];
  if (!Array.isArray(rows) || !rows.length) linesExact = false;
  for (const r of rows) {
    const [s, a, txt, ls, le, flags = 0] = r;
    if (ls < 1 || le > 15 || le < ls || txt.split("\n").length !== (le - ls + 1)) linesExact = false;
    if (flags & 1) splitStarts++;
    else {
      if (flags & 2) splitEnds++;
      uniqueAyahs++;
      surahCounts[s] = (surahCounts[s] || 0) + 1;
    }
  }
}
eq(uniqueAyahs, 6214, "all 604 page chunks contain exactly 6214 Qaloon ayahs");
eq(splitStarts, 4, "exactly 4 split-page verse starts (4:44, 20:86, 24:36, 24:42)");
eq(splitEnds, 4, "exactly 4 split-page verse continuations");
ok(linesExact, "all 604 pages have valid 1..15 printed line spans matching \\n line breaks");

// Verify Qaloon-specific Surah details
eq(meta.surahs[0].count, 7, "Surah 1 (Fatiha) has 7 ayahs");
eq(meta.surahs[0].bsl, true, "Surah 1 has bsl:true in Qaloon (Basmala printed above Ayah 1)");
ok(chunks[1]["1"][0][2].indexOf("لْحَمْدُ") !== -1, "Surah 1 Ayah 1 starts with الحمد لله (not Basmala)");
ok(chunks[1]["1"][2][2].indexOf("مَلِكِ") !== -1, "Surah 1 Ayah 3 is مَلِكِ (authentic Qaloon)");
eq(meta.surahs[1].count, 285, "Surah 2 (Baqarah) has 285 ayahs in Qaloon Madani Akhir");
eq(meta.surahs[8].bsl, false, "Surah 9 (Tawbah) has bsl:false");
eq(meta.surahs[17].pStart + "-" + meta.surahs[17].pEnd, "293-304", "Surah 18 (Kahf) spans Qaloon pages 293-304");
eq(meta.surahs[66].pStart + "-" + meta.surahs[66].pEnd, "562-564", "Surah 67 (Mulk) spans Qaloon pages 562-564");
eq(meta.surahs[111].pStart + "-" + meta.surahs[111].pEnd, "604-604", "Surah 112 (Ikhlas) is on Qaloon page 604");
eq(meta.hizb[59].surah + ":" + meta.hizb[59].ayah + "@p" + meta.hizb[59].page, "87:1@p591", "Hizb 60 starts at 87:1 (الأعلى) on page 591");

// ============================================================================
// 2. AUTHENTIC PARTIAL SURAH PAGES & FULL MUSHAF PAGES
// ============================================================================
console.log("2. authentic Qaloon partial surah pages & full Mushaf mode");

const env = await bootApp();
const { window: win, document: doc, App, jsdomErrors, bridgeCalls } = env;

eq(doc.getElementById("home").hidden, false, "Home visible on initial launch");
eq(doc.getElementById("reader").hidden, true, "Reader hidden on initial launch");
eq(doc.querySelectorAll("#tabBar .tabBtn").length, 4, "4 everyday tabs in tab bar");

// Pick Surah 18 (Al-Kahf): first page is p.293 which in Qaloon has ONLY verses 1-4 (partial page!)
App.openSurah(18, false);
ok(await waitFor(() => doc.querySelectorAll("#surahBody .verseSeg").length > 0), "Surah 18 (Kahf) opened in default 15-line printed Qaloon mode");
const kahfP1Ayahs = Array.from(new Set(Array.from(doc.querySelectorAll("#surahBody .verseSeg")).map((el) => el.getAttribute("data-ayah"))));
eq(kahfP1Ayahs.length, 4, "Surah 18 page 1 (Qaloon p.293) shows ONLY 4 verses (1-4), NOT stuffed to a full page");
eq(kahfP1Ayahs.join(","), "1,2,3,4", "Surah 18 p.293 exact verses are 1,2,3,4");
eq(doc.querySelectorAll("#surahBody .mLine").length, 4, "Surah 18 p.293 renders ONLY its 4 authentic printed lines (L12-L15)");
ok(!!doc.querySelector("#surahBody .partialNotice"), "Surah 18 p.293 displays partial-page notice with full-page option");
ok(doc.querySelector("#surahBody .mushafPageNum").textContent.indexOf("٢٩٣") !== -1, "Mushaf page medallion displays authentic Qaloon page ٢٩٣");

// Click next page -> Qaloon p.294 (full 15-line page of Al-Kahf: verses 5-15, NO partialNotice!)
click(win, doc.querySelector("#surahBody .nextPage"));
ok(await waitFor(() => doc.querySelector("#surahBody .mushafPageNum").textContent.indexOf("٢٩٤") !== -1), "Next page opens Qaloon p.294");
const kahfP2Verses = Array.from(doc.querySelectorAll("#surahBody .verseSeg"));
eq(kahfP2Verses[0].getAttribute("data-ayah"), "5", "Surah 18 p.294 starts at Ayah 5");
eq(doc.querySelectorAll("#surahBody .mLine").length, 15, "Surah 18 p.294 renders exact 15 printed Qaloon lines");
eq(doc.querySelector("#surahBody .partialNotice"), null, "Surah 18 p.294 is a full page (no partialNotice)");

// Pick Surah 67 (Al-Mulk): last page p.564 has ONLY verses 28-31 (partial page!)
App.openSurah(67, { ayah: 30, mode: "jump" });
ok(await waitFor(() => doc.querySelector("#surahBody .mushafPageNum") && doc.querySelector("#surahBody .mushafPageNum").textContent.indexOf("٥٦٤") !== -1),
  "Surah 67 Ayah 30 jumps directly to Qaloon p.564");
const mulkLastAyahs = Array.from(new Set(Array.from(doc.querySelectorAll("#surahBody .verseSeg")).map((el) => el.getAttribute("data-ayah"))));
eq(mulkLastAyahs.join(","), "28,29,30,31", "Surah 67 last page (p.564) shows ONLY verses 28-31 (partial page)");
ok(!!doc.querySelector("#surahBody .partialNotice"), "Surah 67 last page (p.564) displays partial-page notice");

// Pick Surah 112 (Al-Ikhlas) on p.604 -> ONLY 4 verses of Surah 112!
App.openSurah(112, false);
ok(await waitFor(() => doc.querySelector("#surahBody .mushafPageNum") && doc.querySelector("#surahBody .mushafPageNum").textContent.indexOf("٦٠٤") !== -1),
  "Surah 112 opens on Qaloon p.604");
const ikhlasAyahs = Array.from(new Set(Array.from(doc.querySelectorAll("#surahBody .verseSeg")).map((el) => el.getAttribute("data-ayah"))));
eq(ikhlasAyahs.length, 4, "Surah 112 in Surah mode shows ONLY its 4 verses (partial page of p.604)");

// Click "عرض الصفحة كاملة" -> Full Mushaf Mode shows ALL 3 surahs (112, 113, 114) = 15 verses!
click(win, doc.querySelector("#surahBody .partialFullBtn"));
ok(await waitFor(() => doc.querySelectorAll("#surahBody .surahBanner").length === 3),
  "Switching to Full Mushaf Page 604 shows all 3 surah banners (الإخلاص، الفلق، الناس)");
const p604Unique = new Set(Array.from(doc.querySelectorAll("#surahBody .verseSeg")).map((el) => el.getAttribute("data-surah") + ":" + el.getAttribute("data-ayah")));
eq(p604Unique.size, 15, "Full Mushaf Page 604 renders all 15 verses across 112+113+114");

// Split-page verse check (4:44 spanning p.85 -> p.86)
App.openMushafPage(85, { viewMode: "mushaf" });
ok(await waitFor(() => doc.querySelector("#surahBody .mushafPageNum") && doc.querySelector("#surahBody .mushafPageNum").textContent.indexOf("٨٥") !== -1),
  "Opened Qaloon page 85");
ok(!!doc.querySelector('#surahBody .verseSeg[data-surah="4"][data-ayah="44"] .contMark'),
  "Split verse 4:44 on page 85 renders continuation mark (…)");
App.openMushafPage(86, { viewMode: "mushaf" });
ok(await waitFor(() => doc.querySelector("#surahBody .mushafPageNum") && doc.querySelector("#surahBody .mushafPageNum").textContent.indexOf("٨٦") !== -1),
  "Opened Qaloon page 86");
ok(!!doc.querySelector('#surahBody .verseSeg[data-surah="4"][data-ayah="44"] .enum'),
  "Split verse 4:44 continuation on page 86 completes with ayah number marker");

// ============================================================================
// 3. NO-YELLOW-HIGHLIGHT FEATURE & 3 READING MODES (INCLUDING 15-LINE MODE)
// ============================================================================
console.log("3. yellow highlight toggle (.no-hl) & 3 reading modes");

const readerEl = doc.getElementById("reader");
eq(App.getState().highlightAyah, false, "yellow verse highlight is OFF by default");
eq(readerEl.classList.contains("no-hl"), true, "#reader has .no-hl class when highlight is OFF (no yellow thing!)");
eq(doc.getElementById("hlToggleBtn").getAttribute("aria-pressed"), "false", "reader highlight button shows aria-pressed=false");

// Toggle highlight ON from Reader toolbar
click(win, doc.getElementById("hlToggleBtn"));
eq(App.getState().highlightAyah, true, "tapping highlight toggle turns highlight ON");
eq(readerEl.classList.contains("no-hl"), false, "#reader removes .no-hl class when highlight is ON");

// Toggle highlight OFF from Settings modal
click(win, doc.getElementById("readerSettingsBtn"));
click(win, doc.querySelector('#highlightChoices [data-hl="off"]'));
eq(App.getState().highlightAyah, false, "Settings highlight toggle turns highlight back OFF");
eq(readerEl.classList.contains("no-hl"), true, "#reader restores .no-hl class");

// 3 reading modes: default lines (15-line printed Qaloon) -> flowing -> verse -> lines
eq(doc.querySelectorAll("#surahBody .mLine").length, 15, "Full Qaloon page 86 renders exact 15 printed lines by default!");
click(win, doc.querySelector('#readingModeChoices [data-mode="flowing"]'));
ok(!!doc.querySelector("#surahBody .quran.mode-flowing"), "Flowing Mushaf mode renders .mode-flowing");
click(win, doc.querySelector('#readingModeChoices [data-mode="verse"]'));
ok(!!doc.querySelector("#surahBody .quran.mode-verse"), "Verse-by-verse mode renders .mode-verse");
click(win, doc.querySelector('#readingModeChoices [data-mode="lines"]'));
ok(doc.querySelectorAll("#surahBody .quran.mode-lines .mLine").length === 15, "Switching back to 15-line mode restores exact 15 lines");

// Tapping أ+ while in 15-line mode switches seamlessly to flowing mode with bigger font
click(win, doc.getElementById("closeSettingsBtn"));
click(win, doc.getElementById("fsUp"));
eq(App.getState().readingMode, "flowing", "tapping أ+ in 15-line mode switches smoothly to flowing mode");
ok(App.getState().size >= 3, "tapping أ+ enlarges font size");
// 4 themes cycle: cream -> sepia -> night -> contrast -> cream
eq(doc.documentElement.getAttribute("data-theme"), "cream", "initial theme is cream");
click(win, doc.getElementById("themeCycleBtn"));
eq(doc.documentElement.getAttribute("data-theme"), "sepia", "1st cycle -> sepia");
click(win, doc.getElementById("themeCycleBtn"));
eq(doc.documentElement.getAttribute("data-theme"), "night", "2nd cycle -> night");
click(win, doc.getElementById("themeCycleBtn"));
eq(doc.documentElement.getAttribute("data-theme"), "contrast", "3rd cycle -> contrast");
click(win, doc.getElementById("themeCycleBtn"));
eq(doc.documentElement.getAttribute("data-theme"), "cream", "4th cycle -> cream");

// ============================================================================
// 4. AYAH ACTIONS, BOOKMARKS, KHATMAH, OFFLINE SEARCH & BACKUP
// ============================================================================
console.log("4. ayah sheet, bookmarks, Khatmah, offline search & backup");

// Tap a verse on page 86 -> opens Ayah Sheet
const firstV = doc.querySelector("#surahBody .verse");
click(win, firstV);
eq(doc.getElementById("ayahSheet").hidden, false, "tapping a verse opens Ayah Action Sheet");
doc.getElementById("ayahNoteInput").value = "ورد المراجعة";
click(win, doc.getElementById("ayahBookmarkBtn"));
eq(doc.getElementById("ayahSheet").hidden, true, "adding bookmark closes Ayah Action Sheet");
eq(App.getState().bookmarks.length, 1, "bookmark saved in state.bookmarks");
eq(App.getState().bookmarks[0].note, "ورد المراجعة", "bookmark note preserved");

// Mark page 86 as read for Khatmah
click(win, doc.querySelector('#surahBody [data-toggle-read="86"]'));
ok(App.getState().khatmah.readPages.indexOf(86) !== -1, "marking page 86 read updates Khatmah progress");
eq(App.getState().khatmah.streak, 1, "marking a page read starts reading streak");

// Share verse via AndroidBridge
click(win, doc.querySelector("#surahBody .verse"));
click(win, doc.getElementById("ayahShareBtn"));
eq(bridgeCalls.shareText.length, 1, "Share button calls AndroidBridge.shareText");
ok(bridgeCalls.shareText[0].indexOf("برواية قالون عن نافع") !== -1, "shared text includes Qaloon attribution");

// Offline Full-Text Search across all 6,214 Qaloon ayahs (testing Kursi phrase without tashkeel!)
App.back();
eq(doc.getElementById("home").hidden, false, "App.back() exits Reader to Home");
click(win, doc.getElementById("homeSearchBtn"));
eq(doc.getElementById("searchModal").hidden, false, "Search modal opens");
doc.getElementById("globalSearchInput").value = "الحي القيوم";
click(win, doc.getElementById("runSearchBtn"));
ok(await waitFor(() => doc.querySelectorAll("#searchResults .srItem").length > 0, 5000),
  "Offline full-text Qaloon search finds 'الحي القيوم' without diacritics");
ok(doc.getElementById("searchResults").textContent.indexOf("البقرة") !== -1,
  "Search results include Surah Al-Baqarah (Ayat al-Kursi)");
click(win, doc.getElementById("closeSearchBtn"));

// Surahs tab: live filter + Meccan/Medinan chips
click(win, doc.getElementById("tabBtn-surahs"));
eq(doc.querySelectorAll("#surahList .srow").length, 114, "Surahs tab renders all 114 surahs");
doc.getElementById("surahFilterInput").value = "الكهف";
doc.getElementById("surahFilterInput").dispatchEvent(new win.Event("input", { bubbles: true }));
eq(doc.querySelectorAll("#surahList .srow").length, 1, "live surah filter narrows list to سورة الكهف");
click(win, doc.getElementById("clearSurahFilter"));
eq(doc.querySelectorAll("#surahList .srow").length, 114, "clearing filter restores all 114 surahs");

// Juz / Hizb / Sajdah sub-tabs
click(win, doc.getElementById("tabBtn-juz"));
eq(doc.querySelectorAll("#juzList .juzCard").length, 30, "30 Juz cards rendered");
click(win, doc.querySelector('#juzSubTabs [data-subtab="hizb"]'));
eq(doc.querySelectorAll("#hizbList .juzCard").length, 60, "60 Hizb cards rendered");
click(win, doc.querySelector('#juzSubTabs [data-subtab="sajdah"]'));
eq(doc.querySelectorAll("#sajdahList .juzCard").length, 11, "11 Qaloon Sajdah cards rendered");

// Backup import verification
const backupJson = JSON.stringify({
  app: "quran-qaloon",
  state: {
    favs: [18, 67],
    bookmarks: [{ surah: 2, ayah: 253, page: 42, note: "آية الكرسي", snippet: "" }],
    khatmah: { dailyGoal: 40, readPages: [1, 2, 3], streak: 3 },
    theme: "sepia",
    highlightAyah: false
  }
});
eq(App.importBackupJson(backupJson), true, "importBackupJson restores valid backup cleanly");
eq(App.getState().khatmah.dailyGoal, 40, "imported backup restores Khatmah dailyGoal=40");
eq(App.getState().theme, "sepia", "imported backup restores theme=sepia");

// ============================================================================
// 5. IN-APP BACKGROUND UPDATER LOCK & CANCEL + V2 -> V3 MIGRATION
// ============================================================================
console.log("5. background updater concurrency lock/cancel & v2 -> v3 migration");

click(win, doc.getElementById("homeSettingsBtn"));
click(win, doc.getElementById("checkUpdateBtn"));
eq(bridgeCalls.checkForUpdate, 1, "checkUpdateBtn calls AndroidBridge.checkForUpdate");
// Duplicate click while checking must be ignored
click(win, doc.getElementById("checkUpdateBtn"));
eq(bridgeCalls.checkForUpdate, 1, "duplicate click while checking update is blocked by lock");

win.__onUpdateResult(JSON.stringify({
  ok: true,
  tag_name: "v3.1.0",
  apk_url: "https://github.com/DALI951/quran-grandma/releases/download/v3.1.0/mushaf-qaloon-v3.1.0.apk"
}));
eq(doc.getElementById("downloadUpdateBtn").hidden, false, "download button shown when v3.1.0 available");
click(win, doc.getElementById("downloadUpdateBtn"));
eq(bridgeCalls.startUpdateDownload.length, 1, "clicking download starts background AndroidBridge.startUpdateDownload");
// Duplicate download click ignored
click(win, doc.getElementById("downloadUpdateBtn"));
eq(bridgeCalls.startUpdateDownload.length, 1, "duplicate click while downloading is blocked by lock");
eq(doc.getElementById("cancelUpdateBtn").hidden, false, "Cancel Download button visible while downloading");
click(win, doc.getElementById("cancelUpdateBtn"));
eq(bridgeCalls.cancelUpdateDownload, 1, "Cancel Download button invokes AndroidBridge.cancelUpdateDownload");
win.__onUpdateDownloadProgress(JSON.stringify({ status: "cancelled", percent: -1 }));
eq(doc.getElementById("cancelUpdateBtn").hidden, true, "Cancel button hides after cancellation");

// XSS safety
win.__onUpdateResult({ ok: true, tag_name: "v9.9.9<script>window.__xss=1</script>" });
eq(win.__xss, undefined, "__onUpdateResult safely escapes HTML (zero XSS)");

// v2 -> v3 migration preserves user metadata
const migEnv = await bootApp({
  seedStorage: {
    "quran-grandma:v2": JSON.stringify({
      last: { surah: 36, ayah: 50 },
      positions: { "36": 50, "2": 286 },
      favs: [18, 36],
      theme: "night",
      numerals: "western",
      size: 3
    })
  }
});
const migState = migEnv.App.getState();
eq(migState.last.surah, 36, "v2 -> v3 migration preserves last.surah (36)");
eq(migState.positions["2"], 285, "v2 -> v3 migration safely clamps Baqarah 286 -> Qaloon max 285");
eq(JSON.stringify(migState.favs), JSON.stringify([18, 36]), "v2 -> v3 migration preserves favs [18, 36]");
eq(migState.theme, "night", "v2 -> v3 migration preserves theme=night");
eq(migState.numerals, "western", "v2 -> v3 migration preserves numerals=western");
eq(migState.highlightAyah, false, "v2 -> v3 migration defaults highlightAyah=false (no yellow)");
eq(migEnv.jsdomErrors.length, 0, "zero jsdomErrors during migration");

// Chunk retry recovery
const retryEnv = await bootApp({
  failOnce: new Set(["data/c3.js"]),
  expectedErrorSubstr: "Simulated chunk fetch failure"
});
retryEnv.App.openSurah(18, false);
ok(await waitFor(() => !retryEnv.document.getElementById("readerStatus").hidden && !!retryEnv.document.getElementById("retryChunkBtn")),
  "chunk load error shows friendly retry button");
click(retryEnv.window, retryEnv.document.getElementById("retryChunkBtn"));
ok(await waitFor(() => retryEnv.document.getElementById("readerStatus").hidden && retryEnv.document.querySelectorAll("#surahBody .mLine").length === 4),
  "clicking retry loads chunk c3 and renders Al-Kahf p.293 cleanly");
eq(retryEnv.jsdomErrors.length, 0, "no unexpected jsdomErrors during chunk retry");

// ============================================================================
// 6. UNIVERSAL ARABIC COPY (NO GRANDMA-ONLY FEMININE PHRASING) & ZERO RAW EMOJIS
// ============================================================================
console.log("6. universal normal-user Arabic copy & zero raw UI emojis");

const indexHtml = read("index.html");
const appConfigJs = read("app-config.js");
const appJs = read("app.js");
const stylesCss = read("styles.css");

const RAW_EMOJIS = ["🔎", "📖", "🔖", "☰", "⭐"];
let emojisClean = true;
for (const em of RAW_EMOJIS) {
  for (const [fname, content] of [["index.html", indexHtml], ["app-config.js", appConfigJs], ["app.js", appJs], ["styles.css", stylesCss]]) {
    if (content.indexOf(em) !== -1) {
      emojisClean = false;
      console.log("    found raw emoji " + em + " in " + fname);
    }
  }
}
ok(emojisClean, "zero raw UI emojis in HTML/CSS/JS");

const GRANDMA_ONLY_STRINGS = ["أكملي", "وصلتِ", "اضغطي", "تريدين", "توقفتِ", "اذهبي", "مكانكِ", "حاولي", "أنتِ على", "لكِ"];
let universalArabic = true;
for (const bad of GRANDMA_ONLY_STRINGS) {
  for (const [fname, content] of [["index.html", indexHtml], ["app-config.js", appConfigJs], ["app.js", appJs]]) {
    if (content.indexOf(bad) !== -1) {
      universalArabic = false;
      console.log("    found grandma-only phrasing '" + bad + "' in " + fname);
    }
  }
}
ok(universalArabic, "universal normal-user Arabic across all UI copy (zero grandma-only feminine addressing)");

// ============================================================================
// 7. OLD-ANDROID WEBVIEW COMPAT GUARD (ES5 & CSS FALLBACKS)
// ============================================================================
console.log("7. old-Android WebView compatibility guard");

const jsFilesToCheck = [
  ["app-config.js", appConfigJs],
  ["app.js", appJs],
  ["data/meta.js", read("data/meta.js")]
];
for (let c = 1; c <= 6; c++) jsFilesToCheck.push(["data/c" + c + ".js", read("data/c" + c + ".js")]);

let vmSyntaxOk = true;
for (const [fname, content] of jsFilesToCheck) {
  try { new vm.Script(content, { filename: fname }); } catch (e) {
    vmSyntaxOk = false;
    console.log("    syntax error in " + fname + ": " + e.message);
  }
}
ok(vmSyntaxOk, "all JS files parse cleanly in vm.Script");

const ES5_FORBIDDEN = [
  ["const ", "const is ES6"],
  ["let ", "let is ES6"],
  ["=>", "arrow functions are ES6"],
  ["`", "template literals are ES6"],
  [".includes(", "includes needs modern Chromium"],
  [".startsWith(", "startsWith needs Chromium 41+"],
  ["closest(", "closest needs Chromium 41+"],
  ["Array.from", "Array.from needs Chromium 45+"],
  ["Object.assign", "Object.assign needs Chromium 45+"],
  ["fetch(", "fetch() needs Chromium 42+"]
];

for (const [tok, why] of ES5_FORBIDDEN) {
  let clean = true;
  for (const [fname, content] of [["app-config.js", appConfigJs], ["app.js", appJs]]) {
    if (stripJsComments(content).indexOf(tok) !== -1) {
      clean = false;
      console.log("    forbidden token '" + tok + "' found in " + fname);
    }
  }
  ok(clean, "no ES5-incompatible token '" + tok + "' (" + why + ")");
}

const cssNoComments = stylesCss.replace(/\/\*[\s\S]*?\*\//g, "");
for (const [tok, why] of [["gap:", "flex gap needs Chromium 84+"], ["clamp(", "clamp() needs Chromium 79+"], ["backdrop-filter", "backdrop-filter needs Chromium 76+"]]) {
  ok(cssNoComments.indexOf(tok) === -1, "styles.css has no '" + tok + "' (" + why + ")");
}

const varMatches = stylesCss.match(/var\(--/g) || [];
const markerMatch = stylesCss.match(/LEGACY-FALLBACKS:(\d+)/);
ok(!!markerMatch && parseInt(markerMatch[1], 10) === varMatches.length,
  "styles.css LEGACY-FALLBACKS marker matches var(-- count (" + varMatches.length + ")");

let missingFallbacks = [];
const blockRe = /\{([^{}]*)\}/g;
let bm;
while ((bm = blockRe.exec(cssNoComments)) !== null) {
  const decls = bm[1].split(";").map((d) => d.trim()).filter(Boolean);
  for (let i = 0; i < decls.length; i++) {
    const ci = decls[i].indexOf(":");
    if (ci === -1) continue;
    const prop = decls[i].slice(0, ci).trim();
    const val = decls[i].slice(ci + 1).trim();
    if (prop.indexOf("--") === 0) continue;
    if (val.indexOf("var(--") !== -1) {
      if (i === 0) { missingFallbacks.push(decls[i]); continue; }
      const pci = decls[i - 1].indexOf(":");
      const prevProp = pci !== -1 ? decls[i - 1].slice(0, pci).trim() : "";
      const prevVal = pci !== -1 ? decls[i - 1].slice(pci + 1).trim() : "";
      if (prevProp !== prop || prevVal.indexOf("var(--") !== -1) missingFallbacks.push(decls[i]);
    }
  }
}
ok(missingFallbacks.length === 0, "every CSS var(-- declaration has an immediate literal fallback (" + varMatches.length + " checked)");

// ============================================================================
// 8. ANDROID, SW, FONTS, MANIFEST, ICONS & CI CROSS-CHECKS
// ============================================================================
console.log("8. Android, SW, Fonts, Manifest, Icons & CI cross-checks");

const mainJava = read("android/app/src/main/java/com/dali951/quran/MainActivity.java");
ok(mainJava.indexOf("shouldInterceptRequest") !== -1 && mainJava.indexOf("quran.local") !== -1, "MainActivity intercepts https://quran.local/");
ok(mainJava.indexOf("DownloadManager") !== -1 && mainJava.indexOf("startUpdateDownload") !== -1 && mainJava.indexOf("cancelUpdateDownload") !== -1,
  "MainActivity implements background DownloadManager updater with cancel");
ok(mainJava.indexOf("shareText") !== -1, "MainActivity implements shareText bridge");
ok(mainJava.indexOf("androidx.") === -1, "MainActivity uses pure Android framework (zero AndroidX)");
ok(mainJava.indexOf("@TargetApi(33)") !== -1 && mainJava.indexOf("RECEIVER_EXPORTED") !== -1,
  "MainActivity guards API 33 BroadcastReceiver registration");
ok(mainJava.indexOf("@TargetApi(26)") !== -1 && mainJava.indexOf("NotificationChannel") !== -1,
  "MainActivity guards API 26 NotificationChannel");

const javaCode = stripJavaStringsAndComments(mainJava);
let bd = 0, pd = 0, balanced = true;
for (const ch of javaCode) {
  if (ch === "{") bd++; else if (ch === "}") { bd--; if (bd < 0) balanced = false; }
  else if (ch === "(") pd++; else if (ch === ")") { pd--; if (pd < 0) balanced = false; }
}
ok(balanced && bd === 0 && pd === 0, "MainActivity.java has balanced {} and () braces");

const buildGradle = read("android/app/build.gradle");
ok(/versionCode\s+5\b/.test(buildGradle), "build.gradle has versionCode 5");
ok(/versionName\s+"3\.0\.0"/.test(buildGradle), 'build.gradle has versionName "3.0.0"');

const pkgJson = JSON.parse(read("package.json"));
eq(pkgJson.version, "3.0.0", 'package.json version is "3.0.0"');
eq(win.QURAN_CONFIG.version, "3.0.0", 'app-config.js version is "3.0.0"');
eq(win.QURAN_CONFIG.versionCode, 5, "app-config.js versionCode is 5");

ok(existsSync(path.join(ROOT, "qaloon.10.woff2")), "official qaloon.10.woff2 font exists on disk");
ok(existsSync(path.join(ROOT, "amiri-quran.woff2")), "amiri-quran.woff2 font exists on disk");

const workflowYml = read(".github/workflows/build.yml");
for (const item of ["index.html", "styles.css", "app-config.js", "app.js", "qaloon.10.woff2", "amiri-quran.woff2", "cp -r data"]) {
  ok(workflowYml.indexOf(item) !== -1, ".github/workflows/build.yml bundles " + item);
}
ok(workflowYml.indexOf("qaloon-source.json") === -1, ".github/workflows/build.yml excludes qaloon-source.json from bundle");

const swJs = read("sw.js");
ok(swJs.indexOf("v3.0.0") !== -1 && swJs.indexOf("qaloon.10.woff2") !== -1, "sw.js caches v3.0.0 and qaloon.10.woff2");
const swAssetsMatch = swJs.match(/ASSETS\s*=\s*(\[[\s\S]*?\]);/);
const swAssets = swAssetsMatch ? JSON.parse(swAssetsMatch[1]) : [];
ok(swAssets.length >= 18 && swAssets.every((a) => existsSync(path.join(ROOT, a === "./" ? "index.html" : a.replace(/^\.\//, "")))),
  "every asset listed in sw.js exists on disk (" + swAssets.length + ")");

eq(jsdomErrors.length, 0, "ZERO uncaught jsdomErrors in main verification run");

console.log("\n" + pass + " passed, " + fail + " failed");
if (fail > 0) process.exit(1);
