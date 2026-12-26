"use strict";
(function () {
  var CONFIG = window.QURAN_CONFIG || {};
  var META = window.QURAN_META || {
    basmala: "",
    totalPages: 604,
    totalAyahs: 6214,
    surahs: [],
    juz: [],
    hizb: [],
    sajdahs: [],
    pageMeta: []
  };
  var SURAHS = META.surahs || [];
  var JUZ_LIST = META.juz || [];
  var HIZB_LIST = META.hizb || [];
  var SAJDAH_LIST = META.sajdahs || [];
  var PAGE_META = META.pageMeta || [];
  var TOTAL_PAGES = META.totalPages || CONFIG.totalPages || 604;

  var FONT_SIZES = CONFIG.fontSizes || [18, 22, 26, 30, 36, 44, 52];
  var DEFAULT_SIZE = typeof CONFIG.defaultSizeIdx === "number" ? CONFIG.defaultSizeIdx : 2;
  var THEMES = CONFIG.themes || ["cream", "sepia", "night", "contrast"];
  var RECITERS = CONFIG.reciters || [];
  var STORAGE_KEY = CONFIG.storageKey || "quran-qaloon:v3";
  var BACKUP_KEY = CONFIG.backupStorageKey || "quran-qaloon:backup";
  var LEGACY_KEYS = CONFIG.legacyStorageKeys || ["quran-grandma:v2", "quran-grandma:v1"];
  var APP_VERSION = CONFIG.version || "3.0.0";

  var THEME_META = {
    cream: { label: "ورقي", hex: "#0b6b4a", lightBar: false },
    sepia: { label: "بني", hex: "#6b4423", lightBar: false },
    night: { label: "ليلي", hex: "#111714", lightBar: false },
    contrast: { label: "واضح", hex: "#000000", lightBar: false }
  };

  window.QURAN_CHUNKS = window.QURAN_CHUNKS || {};
  var pendingChunkCbs = {};
  var loadingChunkIds = {};

  function getPageChunk(pageNum) {
    if (pageNum <= 100) return 1;
    if (pageNum <= 200) return 2;
    if (pageNum <= 300) return 3;
    if (pageNum <= 400) return 4;
    if (pageNum <= 500) return 5;
    return 6;
  }

  function flushChunkCbs(chunkId, err, data) {
    var list = pendingChunkCbs[chunkId];
    delete pendingChunkCbs[chunkId];
    loadingChunkIds[chunkId] = false;
    if (!list || !list.length) return;
    for (var i = 0; i < list.length; i++) {
      if (typeof list[i] === "function") list[i](err, data);
    }
  }

  window.__Q_CHUNK = function (chunkId, obj) {
    window.QURAN_CHUNKS[chunkId] = obj;
    flushChunkCbs(chunkId, null, obj);
  };

  function loadChunk(chunkId, cb) {
    if (window.QURAN_CHUNKS && window.QURAN_CHUNKS[chunkId]) {
      if (typeof cb === "function") cb(null, window.QURAN_CHUNKS[chunkId]);
      return;
    }
    if (!pendingChunkCbs[chunkId]) pendingChunkCbs[chunkId] = [];
    if (typeof cb === "function") pendingChunkCbs[chunkId].push(cb);
    if (loadingChunkIds[chunkId]) return;
    loadingChunkIds[chunkId] = true;

    var script = document.createElement("script");
    script.src = "data/c" + chunkId + ".js";
    script.async = true;
    script.onload = function () {
      if (window.QURAN_CHUNKS && window.QURAN_CHUNKS[chunkId]) {
        flushChunkCbs(chunkId, null, window.QURAN_CHUNKS[chunkId]);
      } else {
        flushChunkCbs(chunkId, new Error("Chunk did not register"), null);
      }
    };
    script.onerror = function () {
      if (script.parentNode) script.parentNode.removeChild(script);
      flushChunkCbs(chunkId, new Error("Failed to load chunk " + chunkId), null);
    };
    var parent = document.head || document.body || document.documentElement;
    parent.appendChild(script);
  }

  function prefetchAdjacentChunks(pageNum) {
    var curC = getPageChunk(pageNum);
    if (pageNum < TOTAL_PAGES) {
      var nextC = getPageChunk(pageNum + 1);
      if (nextC !== curC && !window.QURAN_CHUNKS[nextC]) loadChunk(nextC);
    }
    if (pageNum > 1) {
      var prevC = getPageChunk(pageNum - 1);
      if (prevC !== curC && !window.QURAN_CHUNKS[prevC]) loadChunk(prevC);
    }
  }

  // ===== DOM references =====
  function $(id) { return document.getElementById(id); }

  var home = $("home");
  var reader = $("reader");
  var continueBtn = $("continueBtn");
  var continueKicker = $("continueKicker");
  var continueText = $("continueText");
  var continueSub = $("continueSub");
  var openMushafBtn = $("openMushafBtn");
  var openPageNavBtn = $("openPageNavBtn");
  var openDuaBtn = $("openDuaBtn");
  var homeSearchBtn = $("homeSearchBtn");
  var homeSettingsBtn = $("homeSettingsBtn");

  var tabBar = $("tabBar");
  var wirdHomeCard = $("wirdHomeCard");
  var defaultFavsGrid = $("defaultFavsGrid");
  var specialShortcutsEl = $("specialShortcuts");
  var savedFavsList = $("savedFavsList");
  var surahFilterInput = $("surahFilterInput");
  var clearSurahFilter = $("clearSurahFilter");
  var revFilterChips = $("revFilterChips");
  var rangePills = $("rangePills");
  var surahList = $("surahList");
  var juzSubTabs = $("juzSubTabs");
  var juzList = $("juzList");
  var hizbList = $("hizbList");
  var pagesPicker = $("pagesPicker");
  var sajdahList = $("sajdahList");
  var khatmahPanel = $("khatmahPanel");
  var bookmarksList = $("bookmarksList");
  var homeVersion = $("homeVersion");

  var readerTop = $("readerTop");
  var backBtn = $("backBtn");
  var readerNavBtn = $("readerNavBtn");
  var readerTitle = $("readerTitle");
  var readerMeta = $("readerMeta");
  var favBtn = $("favBtn");
  var favBtnLabel = $("favBtnLabel");
  var focusModeBtn = $("focusModeBtn");
  var focusExitBtn = $("focusExitBtn");
  var jumpBanner = $("jumpBanner");
  var readerStatus = $("readerStatus");
  var surahBody = $("surahBody");

  var audioBar = $("audioBar");
  var audioTitle = $("audioTitle");
  var audioReciterLabel = $("audioReciterLabel");
  var audioSpeedBtn = $("audioSpeedBtn");
  var audioCloseBtn = $("audioCloseBtn");
  var audioPlayBtn = $("audioPlayBtn");
  var audioCurTime = $("audioCurTime");
  var audioSeek = $("audioSeek");
  var audioDurTime = $("audioDurTime");
  var audioStatusMsg = $("audioStatusMsg");

  var fsDown = $("fsDown");
  var fsUp = $("fsUp");
  var hlToggleBtn = $("hlToggleBtn");
  var hlToggleLabel = $("hlToggleLabel");
  var audioToggleBtn = $("audioToggleBtn");
  var themeCycleBtn = $("themeCycleBtn");
  var themeCycleLabel = $("themeCycleLabel");
  var readerSettingsBtn = $("readerSettingsBtn");

  var ayahSheet = $("ayahSheet");
  var ayahSheetBackdrop = $("ayahSheetBackdrop");
  var ayahSheetTitle = $("ayahSheetTitle");
  var ayahSheetPreview = $("ayahSheetPreview");
  var ayahNoteInput = $("ayahNoteInput");
  var closeAyahSheetBtn = $("closeAyahSheetBtn");
  var ayahSavePosBtn = $("ayahSavePosBtn");
  var ayahBookmarkBtn = $("ayahBookmarkBtn");
  var ayahCopyBtn = $("ayahCopyBtn");
  var ayahShareBtn = $("ayahShareBtn");

  var searchModal = $("searchModal");
  var searchBackdrop = $("searchBackdrop");
  var closeSearchBtn = $("closeSearchBtn");
  var globalSearchInput = $("globalSearchInput");
  var runSearchBtn = $("runSearchBtn");
  var searchScopeChoices = $("searchScopeChoices");
  var cancelSearchBtn = $("cancelSearchBtn");
  var searchStatus = $("searchStatus");
  var searchResults = $("searchResults");

  var navModal = $("navModal");
  var navBackdrop = $("navBackdrop");
  var closeNavBtn = $("closeNavBtn");
  var navPageInput = $("navPageInput");
  var navPageGoBtn = $("navPageGoBtn");
  var navPageSlider = $("navPageSlider");
  var navPagePreview = $("navPagePreview");
  var navQuickPages = $("navQuickPages");

  var duaModal = $("duaModal");
  var duaBackdrop = $("duaBackdrop");
  var closeDuaBtn = $("closeDuaBtn");
  var duaBody = $("duaBody");

  var settingsModal = $("settingsModal");
  var settingsBackdrop = $("settingsBackdrop");
  var closeSettingsBtn = $("closeSettingsBtn");
  var readingModeChoices = $("readingModeChoices");
  var highlightChoices = $("highlightChoices");
  var themeChoices = $("themeChoices");
  var numeralsChoices = $("numeralsChoices");
  var uiScaleChoices = $("uiScaleChoices");
  var reciterChoices = $("reciterChoices");
  var exportBackupBtn = $("exportBackupBtn");
  var importBackupBtn = $("importBackupBtn");
  var importBackupFile = $("importBackupFile");
  var settingsVersion = $("settingsVersion");
  var checkUpdateBtn = $("checkUpdateBtn");
  var updateStatus = $("updateStatus");
  var updateMsg = $("updateMsg");
  var downloadUpdateBtn = $("downloadUpdateBtn");
  var cancelUpdateBtn = $("cancelUpdateBtn");
  var toastEl = $("toast");
  var metaThemeColor = $("metaThemeColor");

  // ===== State =====
  var state = {
    version: 3,
    tab: "favs",
    last: { surah: 0, ayah: 0, page: 0, viewMode: "surah" },
    positions: {},
    favs: [],
    bookmarks: [],
    khatmah: {
      dailyGoal: 20,
      readPages: [],
      todayDate: "",
      todayCount: 0,
      streak: 0,
      lastReadDate: ""
    },
    size: DEFAULT_SIZE,
    theme: "cream",
    readingMode: "lines",
    highlightAyah: false,
    numerals: "arabic",
    uiScale: "normal",
    reciter: "husary",
    openView: { view: "home", viewMode: "surah", surah: 0, ayah: 0, page: 0 }
  };

  // Runtime reader state
  var curViewMode = "surah"; // "surah" | "mushaf"
  var curSurah = 0;          // active surah in surah mode, or primary surah on page in mushaf mode
  var curPageNum = 1;        // authentic Qaloon Mushaf page (1..604)
  var curAyah = 1;           // active/focused ayah number
  var curPageEntries = [];   // entries rendered on current page
  var resumeTarget = null;   // { surah, ayah, page } when opening surah in browse mode with saved pos
  var userInteractedInReader = false;
  var scrollDirty = false;
  var focusMode = false;

  var pendingUnstarSurah = 0;
  var activeRangeFrom = 1;
  var surahFilterText = "";
  var surahRevFilter = "all";
  var activeJuzSubTab = "juz";
  var openRequestSeq = 0;

  var ayahNodes = [];
  var tops = [];
  var lastProgrammaticScrollAt = 0;
  var scrollRafPending = false;
  var scrollSaveTimer = null;
  var toastTimer = null;
  var flashTimer = null;
  var settleTimer = null;

  // Ayah sheet selection
  var pickedVerse = null; // { surah, ayah, page, text }

  // Search state
  var searchScope = "all";
  var searchSeq = 0;
  var searchingNow = false;

  // Update locks & state
  var checkingUpdate = false;
  var downloadingUpdate = false;
  var pendingUpdateUrl = "";
  var pendingUpdateVer = "";

  // Audio player state
  var audioEl = null;
  var audioSurah = 0;
  var audioSpeedIdx = 1;
  var AUDIO_SPEEDS = [0.75, 1, 1.25, 1.5];

  // Touch swipe tracking
  var touchStartX = 0;
  var touchStartY = 0;
  var touchTracking = false;

  // ===== Strict ES5 Helpers =====
  var AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

  function toArabicDigits(val) {
    return String(val).replace(/[0-9]/g, function (d) {
      return AR_DIGITS.charAt(parseInt(d, 10));
    });
  }

  function fmtNum(val) {
    if (state.numerals === "western") return String(val);
    return toArabicDigits(val);
  }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pad3(n) {
    var s = String(n);
    while (s.length < 3) s = "0" + s;
    return s;
  }

  function todayStr() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function yesterdayStr() {
    var d = new Date((new Date()).getTime() - 86400000);
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function clampInt(val, min, max) {
    var n = parseInt(val, 10);
    if (isNaN(n)) return min;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function setClass(el, cls, on) {
    if (!el) return;
    if (on) el.classList.add(cls);
    else el.classList.remove(cls);
  }

  function walkUp(el, pred) {
    var cur = el;
    while (cur && cur.nodeType === 1) {
      if (pred(cur)) return cur;
      cur = cur.parentElement || cur.parentNode;
    }
    return null;
  }

  function hasAttr(name) {
    return function (el) {
      return el.getAttribute && el.getAttribute(name) !== null;
    };
  }

  function getSurahMeta(n) {
    return SURAHS[n - 1] || null;
  }

  function getPageInfo(p) {
    var safeP = clampInt(p, 1, TOTAL_PAGES);
    var pm = PAGE_META[safeP - 1];
    if (!pm) return { page: safeP, juz: 1, hizb: 1, firstSurah: 1, lastSurah: 1 };
    return { page: safeP, juz: pm[0], hizb: pm[1], firstSurah: pm[2], lastSurah: pm[3] };
  }

  function ayahWord(count) {
    var mod100 = count % 100;
    if (mod100 >= 3 && mod100 <= 10) return "آيات";
    return "آية";
  }

  function revLabel(rev) {
    return rev === "d" ? "مدنية" : "مكية";
  }

  function getScrollY() {
    if (typeof window.pageYOffset === "number") return window.pageYOffset;
    if (document.documentElement && typeof document.documentElement.scrollTop === "number") {
      return document.documentElement.scrollTop;
    }
    return 0;
  }

  function programmaticScrollTo(y) {
    lastProgrammaticScrollAt = (new Date()).getTime();
    var target = Math.max(0, Math.round(y));
    if (window.scrollTo) window.scrollTo(0, target);
  }

  function raf(fn) {
    if (window.requestAnimationFrame) return window.requestAnimationFrame(fn);
    return setTimeout(fn, 16);
  }

  // Smart Arabic normalizer for Qaloon & general Arabic search
  function normalizeArabic(str) {
    if (!str) return "";
    return String(str)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200F\u00A0]/g, " ")
      .replace(/ءا/g, "ا")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/[ىے]/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeArabicTight(str) {
    if (!str) return "";
    return String(str)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200F]/g, "")
      .replace(/ءا/g, "ا")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/[ىے]/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[\u00A0\s]+/g, " ")
      .trim();
  }

  function starSvg(filled) {
    return '<svg class="ico ico-sm ico-star" aria-hidden="true" focusable="false" viewBox="0 0 24 24" ' +
      'fill="' + (filled ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>' +
      "</svg>";
  }

  function bookmarkSvg() {
    return '<svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>';
  }

  function arrowLeftSvg() {
    return '<svg class="ico ico-sm" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
      '<line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>';
  }

  function arrowRightSvg() {
    return '<svg class="ico ico-sm" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
      '<line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
  }

  // ===== AndroidBridge helpers =====
  function bridgeKeepScreenOn(on) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.setKeepScreenOn === "function") {
        window.AndroidBridge.setKeepScreenOn(!!on);
      }
    } catch (e) {}
  }

  function bridgeSetThemeColor(hex, lightBarIcons) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.setThemeColor === "function") {
        window.AndroidBridge.setThemeColor(hex, !!lightBarIcons);
      }
    } catch (e) {}
  }

  function bridgeOpenUrl(url) {
    if (!url) return;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
        window.AndroidBridge.openExternalUrl(url);
        return;
      }
    } catch (e) {}
    try { window.open(url, "_blank"); } catch (e2) {}
  }

  function bridgeShareText(text) {
    if (!text) return false;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.shareText === "function") {
        window.AndroidBridge.shareText(text);
        return true;
      }
    } catch (e) {}
    return false;
  }

  // ===== Storage, Sanitization & Migration =====
  function sanitizeFavs(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    for (var i = 0; i < raw.length; i++) {
      var n = parseInt(raw[i], 10);
      if (!isNaN(n) && n >= 1 && n <= 114 && out.indexOf(n) === -1) out.push(n);
    }
    return out;
  }

  function sanitizePositions(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    for (var k in raw) {
      if (Object.prototype.hasOwnProperty.call(raw, k)) {
        var sNum = parseInt(k, 10);
        var sm = getSurahMeta(sNum);
        var aNum = parseInt(raw[k], 10);
        if (sm && !isNaN(aNum) && aNum >= 1) {
          out[String(sNum)] = Math.min(aNum, sm.count);
        }
      }
    }
    return out;
  }

  function sanitizeBookmarks(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    var seen = {};
    for (var i = 0; i < raw.length; i++) {
      var b = raw[i];
      if (!b || typeof b !== "object") continue;
      var s = parseInt(b.surah, 10);
      var sm = getSurahMeta(s);
      if (!sm) continue;
      var a = clampInt(b.ayah || 1, 1, sm.count);
      var p = clampInt(b.page || sm.pStart, 1, TOTAL_PAGES);
      var key = s + ":" + a;
      if (seen[key]) continue;
      seen[key] = true;
      out.push({
        surah: s,
        ayah: a,
        page: p,
        note: String(b.note || "").slice(0, 80),
        snippet: String(b.snippet || "").slice(0, 120),
        at: parseInt(b.at, 10) || 0
      });
    }
    return out;
  }

  function sanitizeKhatmah(raw) {
    var out = {
      dailyGoal: 20,
      readPages: [],
      todayDate: "",
      todayCount: 0,
      streak: 0,
      lastReadDate: ""
    };
    if (!raw || typeof raw !== "object") return out;
    out.dailyGoal = clampInt(raw.dailyGoal || 20, 1, 100);
    if (Array.isArray(raw.readPages)) {
      for (var i = 0; i < raw.readPages.length; i++) {
        var p = parseInt(raw.readPages[i], 10);
        if (!isNaN(p) && p >= 1 && p <= TOTAL_PAGES && out.readPages.indexOf(p) === -1) {
          out.readPages.push(p);
        }
      }
      out.readPages.sort(function (a, b) { return a - b; });
    }
    out.todayDate = String(raw.todayDate || "");
    out.todayCount = clampInt(raw.todayCount || 0, 0, TOTAL_PAGES);
    out.streak = clampInt(raw.streak || 0, 0, 3650);
    out.lastReadDate = String(raw.lastReadDate || "");
    if (out.todayDate && out.todayDate !== todayStr()) {
      out.todayCount = 0;
      out.todayDate = todayStr();
    }
    return out;
  }

  function saveState() {
    try {
      var serialized = JSON.stringify(state);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      window.localStorage.setItem(BACKUP_KEY, serialized);
    } catch (e) {}
  }

  function applyParsedV3(parsed) {
    if (!parsed || typeof parsed !== "object") return false;
    if (parsed.tab === "favs" || parsed.tab === "surahs" || parsed.tab === "juz" || parsed.tab === "bookmarks") {
      state.tab = parsed.tab;
    }
    state.positions = sanitizePositions(parsed.positions);
    state.favs = sanitizeFavs(parsed.favs);
    state.bookmarks = sanitizeBookmarks(parsed.bookmarks);
    state.khatmah = sanitizeKhatmah(parsed.khatmah);
    if (parsed.last && typeof parsed.last === "object") {
      var ls = parseInt(parsed.last.surah, 10);
      var la = parseInt(parsed.last.ayah, 10);
      var lp = parseInt(parsed.last.page, 10);
      var lsm = getSurahMeta(ls);
      if (lsm) {
        state.last = {
          surah: ls,
          ayah: clampInt(la || 1, 1, lsm.count),
          page: clampInt(lp || lsm.pStart, 1, TOTAL_PAGES),
          viewMode: parsed.last.viewMode === "mushaf" ? "mushaf" : "surah"
        };
      } else if (lp >= 1 && lp <= TOTAL_PAGES) {
        var pi = getPageInfo(lp);
        state.last = { surah: pi.firstSurah, ayah: 1, page: lp, viewMode: "mushaf" };
      }
    }
    var sz = parseInt(parsed.size, 10);
    if (!isNaN(sz) && sz >= 0 && sz < FONT_SIZES.length) state.size = sz;
    if (THEMES.indexOf(parsed.theme) !== -1) state.theme = parsed.theme;
    if (parsed.readingMode === "flowing" || parsed.readingMode === "lines" || parsed.readingMode === "verse") {
      state.readingMode = parsed.readingMode;
    }
    if (typeof parsed.highlightAyah === "boolean") {
      state.highlightAyah = parsed.highlightAyah;
    }
    if (parsed.numerals === "arabic" || parsed.numerals === "western") {
      state.numerals = parsed.numerals;
    }
    if (parsed.uiScale === "normal" || parsed.uiScale === "large") {
      state.uiScale = parsed.uiScale;
    }
    if (parsed.reciter && getReciterById(parsed.reciter)) {
      state.reciter = parsed.reciter;
    }
    if (parsed.openView && typeof parsed.openView === "object") {
      var ov = parsed.openView;
      var os = parseInt(ov.surah, 10);
      var osm = getSurahMeta(os);
      var op = parseInt(ov.page, 10);
      if (ov.view === "reader" && ov.viewMode === "mushaf" && op >= 1 && op <= TOTAL_PAGES) {
        state.openView = { view: "reader", viewMode: "mushaf", surah: osm ? os : getPageInfo(op).firstSurah, ayah: clampInt(ov.ayah || 1, 1, 285), page: op };
      } else if (ov.view === "reader" && osm) {
        state.openView = {
          view: "reader",
          viewMode: "surah",
          surah: os,
          ayah: clampInt(ov.ayah || 1, 1, osm.count),
          page: clampInt(op || osm.pStart, osm.pStart, osm.pEnd)
        };
      } else {
        state.openView = { view: "home", viewMode: "surah", surah: 0, ayah: 0, page: 0 };
      }
    }
    return true;
  }

  function loadState() {
    var rawV3 = null;
    try { rawV3 = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(BACKUP_KEY); } catch (e) {}
    if (rawV3) {
      try {
        if (applyParsedV3(JSON.parse(rawV3))) return;
      } catch (e2) {}
    }

    // Migrate seamlessly from v2 or v1 without losing user metadata
    for (var kIdx = 0; kIdx < LEGACY_KEYS.length; kIdx++) {
      var rawOld = null;
      try { rawOld = window.localStorage.getItem(LEGACY_KEYS[kIdx]); } catch (e3) {}
      if (!rawOld) continue;
      try {
        var old = JSON.parse(rawOld);
        if (!old || typeof old !== "object") continue;
        state.favs = sanitizeFavs(old.favs);
        state.positions = sanitizePositions(old.positions);
        var ls = old.last ? parseInt(old.last.surah, 10) : parseInt(old.surah, 10);
        var la = old.last ? parseInt(old.last.ayah, 10) : parseInt(old.ayah, 10);
        var lsm = getSurahMeta(ls);
        if (lsm) {
          var safeA = clampInt(la || 1, 1, lsm.count);
          state.last = { surah: ls, ayah: safeA, page: lsm.pStart, viewMode: "surah" };
          state.positions[String(ls)] = safeA;
        }
        if (THEMES.indexOf(old.theme) !== -1) state.theme = old.theme;
        if (old.numerals === "arabic" || old.numerals === "western") state.numerals = old.numerals;
        if (old.readingMode === "verse" || old.readingMode === "flowing") state.readingMode = old.readingMode;
        var oldSz = parseInt(old.size, 10);
        if (!isNaN(oldSz) && oldSz >= 0 && oldSz < FONT_SIZES.length) state.size = oldSz;
        saveState();
        return;
      } catch (e4) {}
    }
  }

  function getReciterById(id) {
    for (var i = 0; i < RECITERS.length; i++) {
      if (RECITERS[i].id === id) return RECITERS[i];
    }
    return RECITERS[0] || { id: "husary", name: "محمود خليل الحصري", note: "قالون عن نافع", base: "https://cdn.mp3quran.net/audio/mahmoud-husary/r5/" };
  }

  // ===== Toast =====
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 2400);
  }

  // ===== Favorites & Bookmarks Helpers =====
  function isFav(n) { return state.favs.indexOf(n) !== -1; }

  function toggleFav(n) {
    var idx = state.favs.indexOf(n);
    if (idx === -1) state.favs.push(n);
    else state.favs.splice(idx, 1);
    saveState();
  }

  function findBookmarkIdx(surah, ayah) {
    for (var i = 0; i < state.bookmarks.length; i++) {
      if (state.bookmarks[i].surah === surah && state.bookmarks[i].ayah === ayah) return i;
    }
    return -1;
  }

  function isBookmarked(surah, ayah) {
    return findBookmarkIdx(surah, ayah) !== -1;
  }

  function isPageRead(pageNum) {
    return state.khatmah.readPages.indexOf(pageNum) !== -1;
  }

  function togglePageRead(pageNum) {
    var p = clampInt(pageNum, 1, TOTAL_PAGES);
    var idx = state.khatmah.readPages.indexOf(p);
    var td = todayStr();
    if (state.khatmah.todayDate !== td) {
      state.khatmah.todayDate = td;
      state.khatmah.todayCount = 0;
    }
    if (idx === -1) {
      state.khatmah.readPages.push(p);
      state.khatmah.readPages.sort(function (a, b) { return a - b; });
      state.khatmah.todayCount++;
      if (state.khatmah.lastReadDate !== td) {
        if (state.khatmah.lastReadDate === yesterdayStr()) state.khatmah.streak++;
        else state.khatmah.streak = 1;
        state.khatmah.lastReadDate = td;
      }
      saveState();
      return true;
    } else {
      state.khatmah.readPages.splice(idx, 1);
      if (state.khatmah.todayCount > 0) state.khatmah.todayCount--;
      saveState();
      return false;
    }
  }

  function nextUnreadPage() {
    var rp = state.khatmah.readPages;
    if (!rp.length) return 1;
    var lastRead = rp[rp.length - 1];
    if (lastRead < TOTAL_PAGES) return lastRead + 1;
    for (var p = 1; p <= TOTAL_PAGES; p++) {
      if (rp.indexOf(p) === -1) return p;
    }
    return 1;
  }

  function updateReaderFavBtn() {
    var fav = isFav(curSurah);
    setClass(favBtn, "on", fav);
    favBtn.setAttribute("aria-pressed", fav ? "true" : "false");
    favBtn.setAttribute("aria-label", fav ? "إزالة السورة من المفضلة" : "حفظ السورة في المفضلة");
    var poly = favBtn.querySelector("polygon");
    if (poly) poly.setAttribute("fill", fav ? "currentColor" : "none");
    if (favBtnLabel) favBtnLabel.textContent = fav ? "محفوظة" : "حفظ";
  }

  function toggleFavAndRefresh(n) {
    var num = n || curSurah;
    if (!getSurahMeta(num)) return false;
    toggleFav(num);
    if (!reader.hidden && curSurah === num) updateReaderFavBtn();
    if (!home.hidden) {
      renderDefaultFavs();
      renderSavedFavs();
      renderSurahsList();
    }
    return isFav(num);
  }

  // ===== Home Rendering =====
  function renderContinue() {
    if (state.last && (state.last.surah || state.last.page)) {
      var p = clampInt(state.last.page || 1, 1, TOTAL_PAGES);
      var sm = getSurahMeta(state.last.surah) || getSurahMeta(getPageInfo(p).firstSurah);
      var pi = getPageInfo(p);
      var ayah = sm ? clampInt(state.last.ayah || 1, 1, sm.count) : 1;
      continueKicker.textContent = "متابعة القراءة";
      if (state.last.viewMode === "mushaf") {
        continueText.textContent = "المصحف الكامل — صفحة " + fmtNum(p);
        continueSub.textContent = "سورة " + (sm ? sm.an : "") + " · الجزء " + fmtNum(pi.juz) + " · الحزب " + fmtNum(pi.hizb);
      } else {
        continueText.textContent = "سورة " + (sm ? sm.an : "") + " — الآية " + fmtNum(ayah);
        continueSub.textContent = "صفحة " + fmtNum(p) + " · الجزء " + fmtNum(pi.juz) + " · الحزب " + fmtNum(pi.hizb);
      }
    } else {
      continueKicker.textContent = "ابدأ القراءة";
      continueText.textContent = "مصحف قالون — الصفحة " + fmtNum(1);
      continueSub.textContent = "سورة الفاتحة · الجزء " + fmtNum(1) + " · الحزب " + fmtNum(1);
    }
  }

  function renderWirdHome() {
    var readCount = state.khatmah.readPages.length;
    var pct = Math.min(100, Math.round((readCount / TOTAL_PAGES) * 100));
    var goal = state.khatmah.dailyGoal || 20;
    var todayC = state.khatmah.todayDate === todayStr() ? state.khatmah.todayCount : 0;
    var nextP = nextUnreadPage();

    wirdHomeCard.innerHTML =
      '<div class="wirdTop">' +
      '<span class="wirdHeading">الورد اليومي والختمة</span>' +
      '<span class="wirdStats">' + fmtNum(readCount) + " / " + fmtNum(TOTAL_PAGES) + " صفحة (" + fmtNum(pct) + "٪)</span>" +
      "</div>" +
      '<div class="progressTrack"><div class="progressFill" style="width:' + pct + '%"></div></div>' +
      '<div class="wirdBottom">' +
      '<span class="wirdMeta">اليوم: ' + fmtNum(todayC) + " من " + fmtNum(goal) + " صفحة" +
      (state.khatmah.streak > 0 ? " · سلسلة " + fmtNum(state.khatmah.streak) + " يوم" : "") + "</span>" +
      '<button type="button" class="wirdActionBtn" data-open-mushaf-page="' + nextP + '">إكمال الورد (ص ' + fmtNum(nextP) + ")</button>" +
      "</div>";
  }

  function renderDefaultFavs() {
    var favList = CONFIG.defaultFavs || [1, 18, 36, 55, 56, 67];
    var html = "";
    for (var i = 0; i < favList.length; i++) {
      var n = favList[i];
      var sm = getSurahMeta(n);
      if (!sm) continue;
      var pos = state.positions[String(n)] || 0;
      var fav = isFav(n);
      html += '<div class="favCell">' +
        '<button type="button" class="favCard" data-surah="' + n + '" aria-label="قراءة سورة ' + esc(sm.an) + '">' +
        '<span class="favCardTop">' +
        '<span class="favCardName">' + esc(sm.an) + "</span>" +
        (fav ? '<span class="favCardStar">' + starSvg(true) + "</span>" : "") +
        "</span>" +
        '<span class="favCardMeta">' + fmtNum(sm.count) + " " + ayahWord(sm.count) + " · ص " + fmtNum(sm.pStart) + "</span>" +
        (pos > 1 ? '<span class="favCardProg">الآية ' + fmtNum(pos) + "</span>" : "") +
        "</button></div>";
    }
    defaultFavsGrid.innerHTML = html;
  }

  function renderSpecialShortcuts() {
    var shortcuts = CONFIG.specialShortcuts || [];
    var html = "";
    for (var i = 0; i < shortcuts.length; i++) {
      var sc = shortcuts[i];
      var sm = getSurahMeta(sc.surah);
      var subText = sc.subtitle || "";
      if (sc.id === "kursi" && sm) {
        subText = "سورة " + sm.an + " · الآية " + fmtNum(253) + "–" + fmtNum(254) + " · صفحة " + fmtNum(42);
      } else if (sc.id === "baqarah-end" && sm) {
        subText = "سورة " + sm.an + " · الآية " + fmtNum(284) + "–" + fmtNum(285) + " · صفحة " + fmtNum(49);
      } else if (sc.id === "muawwidhat") {
        subText = "المصحف الكامل · صفحة " + fmtNum(604);
      }
      html += '<button type="button" class="specialCard" data-shortcut-id="' + esc(sc.id) + '" ' +
        'data-surah="' + sc.surah + '" data-ayah="' + (sc.ayah || 1) + '" ' +
        'data-page="' + (sc.page || 1) + '" data-vmode="' + esc(sc.viewMode || "surah") + '">' +
        '<span class="specialIcon" aria-hidden="true">' + bookmarkSvg() + "</span>" +
        '<span class="specialBody">' +
        '<span class="specialTitle">' + esc(sc.title) + "</span>" +
        '<span class="specialSub">' + esc(subText) + "</span>" +
        "</span>" +
        '<span aria-hidden="true">' + arrowLeftSvg() + "</span>" +
        "</button>";
    }
    specialShortcutsEl.innerHTML = html;
  }

  function renderSavedFavs() {
    if (!state.favs.length) {
      pendingUnstarSurah = 0;
      savedFavsList.innerHTML = '<div class="hintCard">لا توجد سور محفوظة بعد — اضغط على زر «حفظ» أثناء القراءة لتظهر هنا دائماً.</div>';
      return;
    }
    var html = "";
    for (var i = 0; i < state.favs.length; i++) {
      var n = state.favs[i];
      var sm = getSurahMeta(n);
      if (!sm) continue;
      var pos = state.positions[String(n)] || 0;
      var confirming = pendingUnstarSurah === n;
      html += '<div class="savedItem">' +
        '<div class="savedRow">' +
        '<button type="button" class="savedOpenBtn" data-surah="' + n + '">' +
        '<span class="snum">' + fmtNum(n) + "</span>" +
        '<span class="sinfo">' +
        '<span class="sname">' + esc(sm.an) + "</span>" +
        '<span class="smetaRow">' +
        '<span class="smeta">' + fmtNum(sm.count) + " " + ayahWord(sm.count) + " · ص " + fmtNum(sm.pStart) + "</span>" +
        (pos > 1 ? '<span class="sprog">آخر قراءة: الآية ' + fmtNum(pos) + "</span>" : "") +
        "</span></span>" +
        "</button>" +
        '<button type="button" class="savedRemoveBtn" data-ask-unstar="' + n + '" aria-label="إزالة سورة ' + esc(sm.an) + ' من المحفوظات">' +
        starSvg(true) + "<span>إزالة</span>" +
        "</button>" +
        "</div>";
      if (confirming) {
        html += '<div class="savedConfirm">' +
          '<p class="savedConfirmText">هل تريد إزالة سورة ' + esc(sm.an) + " من السور المحفوظة؟</p>" +
          '<div class="savedConfirmBtns">' +
          '<button type="button" class="confirmYesBtn" data-confirm-unstar="' + n + '">نعم، إزالة</button>' +
          '<button type="button" class="confirmNoBtn" data-cancel-unstar="' + n + '">إبقاء</button>' +
          "</div></div>";
      }
      html += "</div>";
    }
    savedFavsList.innerHTML = html;
  }

  function renderRangePills() {
    var ranges = CONFIG.surahRanges || [];
    var showRanges = !surahFilterText && surahRevFilter === "all";
    rangePills.hidden = !showRanges;
    if (!showRanges) return;
    var html = "";
    for (var i = 0; i < ranges.length; i++) {
      var r = ranges[i];
      var lbl = fmtNum(r.from) + " – " + fmtNum(r.to);
      var activeCls = activeRangeFrom === r.from ? " is-active" : "";
      html += '<button type="button" class="rangePill' + activeCls + '" data-from="' + r.from + '" data-to="' + r.to + '">' +
        "<span>" + esc(lbl) + "</span>" +
        (r.sub ? '<span class="rangeSub">' + esc(r.sub) + "</span>" : "") +
        "</button>";
    }
    rangePills.innerHTML = html;
  }

  function renderSurahsList() {
    var qNorm = normalizeArabicTight(surahFilterText);
    var qNum = parseInt(surahFilterText, 10);
    var html = "";
    var matchCount = 0;
    for (var i = 0; i < SURAHS.length; i++) {
      var sm = SURAHS[i];
      if (surahRevFilter !== "all" && sm.rev !== surahRevFilter) continue;
      if (qNorm) {
        var nameNorm = normalizeArabicTight(sm.an);
        var matchNum = !isNaN(qNum) && sm.n === qNum;
        if (!matchNum && nameNorm.indexOf(qNorm) === -1) continue;
      }
      matchCount++;
      var pos = state.positions[String(sm.n)] || 0;
      var fav = isFav(sm.n);
      var pageSpan = sm.pStart === sm.pEnd ? ("ص " + fmtNum(sm.pStart)) : ("ص " + fmtNum(sm.pStart) + "–" + fmtNum(sm.pEnd));
      html += '<li id="surahRow-' + sm.n + '">' +
        '<button type="button" class="srow" data-surah="' + sm.n + '" aria-label="قراءة سورة ' + esc(sm.an) + '">' +
        '<span class="snum">' + fmtNum(sm.n) + "</span>" +
        '<span class="sinfo">' +
        '<span class="snameRow"><span class="sname">' + esc(sm.an) + '</span><span class="revTag">' + revLabel(sm.rev) + "</span></span>" +
        '<span class="smetaRow">' +
        '<span class="smeta">' + fmtNum(sm.count) + " " + ayahWord(sm.count) + " · الجزء " + fmtNum(sm.juz) + "</span>" +
        (pos > 1 ? '<span class="sprog">الآية ' + fmtNum(pos) + "</span>" : "") +
        "</span></span>" +
        '<span class="spageBadge">' + pageSpan + "</span>" +
        (fav ? '<span class="sstar" aria-label="سورة محفوظة">' + starSvg(true) + "</span>" : "") +
        "</button></li>";
    }
    if (!matchCount) {
      html = '<li class="hintCard">لا توجد سورة مطابقة للبحث.</li>';
    }
    surahList.innerHTML = html;
  }

  function renderJuzList() {
    var html = "";
    for (var i = 0; i < JUZ_LIST.length; i++) {
      var j = JUZ_LIST[i];
      var sm = getSurahMeta(j.surah);
      var sName = sm ? sm.an : "";
      var hasLabel = j.label && j.label.length > 0;
      html += '<button type="button" class="juzCard' + (hasLabel ? " is-famous" : "") + '" data-mushaf-page="' + j.page + '" data-surah="' + j.surah + '" data-ayah="' + j.ayah + '">' +
        '<span class="juzNum">' + fmtNum(j.j) + "</span>" +
        '<span class="juzBody">' +
        '<span class="juzTopLine">' +
        '<span class="juzTitle">الجزء ' + fmtNum(j.j) + "</span>" +
        (hasLabel ? '<span class="juzBadge">' + esc(j.label) + "</span>" : "") +
        "</span>" +
        '<span class="juzSub">يبدأ من سورة ' + esc(sName) + " · الآية " + fmtNum(j.ayah) + " · صفحة " + fmtNum(j.page) + "</span>" +
        "</span>" +
        '<span aria-hidden="true">' + arrowLeftSvg() + "</span>" +
        "</button>";
    }
    juzList.innerHTML = html;
  }

  function renderHizbList() {
    var html = "";
    for (var i = 0; i < HIZB_LIST.length; i++) {
      var h = HIZB_LIST[i];
      var sm = getSurahMeta(h.surah);
      var sName = sm ? sm.an : "";
      html += '<button type="button" class="juzCard" data-mushaf-page="' + h.page + '" data-surah="' + h.surah + '" data-ayah="' + h.ayah + '">' +
        '<span class="juzNum">' + fmtNum(h.h) + "</span>" +
        '<span class="juzBody">' +
        '<span class="juzTopLine"><span class="juzTitle">الحزب ' + fmtNum(h.h) + '</span><span class="revTag">الجزء ' + fmtNum(h.juz) + "</span></span>" +
        '<span class="juzSub">سورة ' + esc(sName) + " · الآية " + fmtNum(h.ayah) + " · صفحة " + fmtNum(h.page) + "</span>" +
        "</span>" +
        '<span aria-hidden="true">' + arrowLeftSvg() + "</span>" +
        "</button>";
    }
    hizbList.innerHTML = html;
  }

  function renderPagesPicker() {
    var quickNums = [1, 2, 50, 100, 150, 200, 250, 293, 300, 350, 400, 440, 450, 500, 550, 582, 604];
    var html = '<p class="settingLabel">الانتقال المباشر إلى أي صفحة في مصحف قالون (١ – ٦٠٤)</p>' +
      '<div class="pageJumpRow">' +
      '<input type="number" id="inlinePageInput" class="textInput numInput" min="1" max="604" value="' + (state.last.page || 1) + '" aria-label="أدخل رقم الصفحة">' +
      '<button type="button" id="inlinePageGoBtn" class="primaryInlineBtn">فتح الصفحة</button>' +
      "</div>" +
      '<div class="quickPageGrid">';
    for (var i = 0; i < quickNums.length; i++) {
      var p = quickNums[i];
      var pi = getPageInfo(p);
      var sm = getSurahMeta(pi.firstSurah);
      html += '<button type="button" class="quickPageBtn" data-mushaf-page="' + p + '">ص ' + fmtNum(p) +
        "<br><small>" + esc(sm ? sm.an : "") + "</small></button>";
    }
    html += "</div>";
    pagesPicker.innerHTML = html;
  }

  function renderSajdahList() {
    var html = "";
    for (var i = 0; i < SAJDAH_LIST.length; i++) {
      var sj = SAJDAH_LIST[i];
      var sm = getSurahMeta(sj.surah);
      html += '<button type="button" class="juzCard is-famous" data-mushaf-page="' + sj.page + '" data-surah="' + sj.surah + '" data-ayah="' + sj.ayah + '">' +
        '<span class="juzNum">' + fmtNum(i + 1) + "</span>" +
        '<span class="juzBody">' +
        '<span class="juzTopLine"><span class="juzTitle">سورة ' + esc(sm ? sm.an : "") + '</span><span class="juzBadge">سجدة تلاوة</span></span>' +
        '<span class="juzSub">الآية ' + fmtNum(sj.ayah) + " · صفحة " + fmtNum(sj.page) + " (مواضع السجدة برواية قالون)</span>" +
        "</span>" +
        '<span aria-hidden="true">' + arrowLeftSvg() + "</span>" +
        "</button>";
    }
    sajdahList.innerHTML = html;
  }

  function renderKhatmahPanel() {
    var readCount = state.khatmah.readPages.length;
    var pct = Math.min(100, Math.round((readCount / TOTAL_PAGES) * 100));
    var goal = state.khatmah.dailyGoal || 20;
    var todayC = state.khatmah.todayDate === todayStr() ? state.khatmah.todayCount : 0;
    var remain = Math.max(0, TOTAL_PAGES - readCount);
    var daysLeft = goal > 0 ? Math.ceil(remain / goal) : 0;
    var nextP = nextUnreadPage();

    var goals = [
      { pages: 10, label: "١٠ ص/يوم (شهرين)" },
      { pages: 20, label: "٢٠ ص/يوم (ختمة شهر)" },
      { pages: 40, label: "٤٠ ص/يوم (١٥ يوماً)" }
    ];
    var goalHtml = "";
    for (var i = 0; i < goals.length; i++) {
      var g = goals[i];
      goalHtml += '<button type="button" class="chipBtn' + (goal === g.pages ? " is-active" : "") + '" data-kgoal="' + g.pages + '">' + g.label + "</button>";
    }

    khatmahPanel.innerHTML =
      '<div class="progressTrack"><div class="progressFill" style="width:' + pct + '%"></div></div>' +
      '<div class="khatmahGrid">' +
      '<div class="kStatBox"><span class="kStatVal">' + fmtNum(readCount) + '</span><span class="kStatLbl">صفحة مقروءة</span></div>' +
      '<div class="kStatBox"><span class="kStatVal">' + fmtNum(todayC) + "/" + fmtNum(goal) + '</span><span class="kStatLbl">ورد اليوم</span></div>' +
      '<div class="kStatBox"><span class="kStatVal">' + fmtNum(daysLeft) + '</span><span class="kStatLbl">يوم متبقٍ</span></div>' +
      "</div>" +
      '<p class="settingLabel">هدف الورد اليومي</p>' +
      '<div class="kGoalRow">' + goalHtml + "</div>" +
      '<div class="kActionRow">' +
      '<button type="button" class="kActionBtn is-primary" data-open-mushaf-page="' + nextP + '">قراءة الصفحة ' + fmtNum(nextP) + "</button>" +
      '<button type="button" class="kActionBtn" data-open-dua="1">دعاء ختم القرآن</button>' +
      (readCount > 0 ? '<button type="button" class="kActionBtn" data-reset-khatmah="1">بدء ختمة جديدة</button>' : "") +
      "</div>";
  }

  function renderBookmarksList() {
    if (!state.bookmarks.length) {
      bookmarksList.innerHTML = '<div class="hintCard">لا توجد علامات مرجعية بعد — اضغط على أي آية أثناء القراءة لإضافة علامة مرجعية أو ملاحظة.</div>';
      return;
    }
    var html = "";
    for (var i = 0; i < state.bookmarks.length; i++) {
      var b = state.bookmarks[i];
      var sm = getSurahMeta(b.surah);
      html += '<div class="bmCard">' +
        '<button type="button" class="bmOpenBtn" data-bm-surah="' + b.surah + '" data-bm-ayah="' + b.ayah + '" data-bm-page="' + b.page + '">' +
        '<span class="bmTitle">سورة ' + esc(sm ? sm.an : "") + " · الآية " + fmtNum(b.ayah) + " · صفحة " + fmtNum(b.page) + "</span>" +
        (b.snippet ? '<span class="bmSnippet">' + esc(b.snippet) + "</span>" : "") +
        (b.note ? '<span class="bmNote">' + esc(b.note) + "</span>" : "") +
        "</button>" +
        '<button type="button" class="bmDelBtn" data-del-bm="' + i + '" aria-label="حذف العلامة">حذف</button>' +
        "</div>";
    }
    bookmarksList.innerHTML = html;
  }

  function renderHomeAll() {
    renderContinue();
    renderWirdHome();
    renderDefaultFavs();
    renderSpecialShortcuts();
    renderSavedFavs();
    renderRangePills();
    renderSurahsList();
    renderJuzList();
    renderHizbList();
    renderPagesPicker();
    renderSajdahList();
    renderKhatmahPanel();
    renderBookmarksList();
  }

  // ===== Tabs =====
  function openTab(tabId) {
    var valid = (tabId === "favs" || tabId === "surahs" || tabId === "juz" || tabId === "bookmarks") ? tabId : "favs";
    state.tab = valid;
    saveState();

    var tabs = ["favs", "surahs", "juz", "bookmarks"];
    for (var i = 0; i < tabs.length; i++) {
      var id = tabs[i];
      var isCur = id === valid;
      var btn = $("tabBtn-" + id);
      var panel = $("panel-" + id);
      if (btn) {
        setClass(btn, "is-active", isCur);
        btn.setAttribute("aria-selected", isCur ? "true" : "false");
      }
      if (panel) panel.hidden = !isCur;
    }
  }

  function setJuzSubTab(subId) {
    activeJuzSubTab = subId;
    var btns = juzSubTabs.querySelectorAll("[data-subtab]");
    for (var i = 0; i < btns.length; i++) {
      setClass(btns[i], "is-active", btns[i].getAttribute("data-subtab") === subId);
    }
    juzList.hidden = subId !== "juz";
    hizbList.hidden = subId !== "hizb";
    pagesPicker.hidden = subId !== "pages";
    sajdahList.hidden = subId !== "sajdah";
  }

  // ===== Authentic Qaloon 604-Page Reader Engine =====
  function findPageForSurahAyah(surahNum, ayahNum, cb) {
    var sm = getSurahMeta(surahNum);
    if (!sm) { cb(1); return; }
    var targetA = clampInt(ayahNum || 1, 1, sm.count);
    if (targetA <= 1 || sm.pStart === sm.pEnd) {
      cb(sm.pStart);
      return;
    }
    // Check needed chunks covering sm.pStart..sm.pEnd
    var cStart = getPageChunk(sm.pStart);
    var cEnd = getPageChunk(sm.pEnd);
    var needed = [];
    for (var c = cStart; c <= cEnd; c++) needed.push(c);

    function scanLoaded() {
      for (var p = sm.pStart; p <= sm.pEnd; p++) {
        var ch = window.QURAN_CHUNKS[getPageChunk(p)];
        var rows = ch && ch[String(p)];
        if (!rows) continue;
        for (var i = 0; i < rows.length; i++) {
          if (rows[i][0] === surahNum && rows[i][1] === targetA) {
            cb(p);
            return;
          }
        }
      }
      cb(sm.pStart);
    }

    var remaining = needed.length;
    for (var j = 0; j < needed.length; j++) {
      loadChunk(needed[j], function () {
        remaining--;
        if (remaining <= 0) scanLoaded();
      });
    }
  }

  function formatVerseTextHtml(rawText) {
    return esc(rawText).replace(/\u06DE/g, '<span class="hizbMark">\u06DE</span>');
  }

  function groupEntriesBySurah(entries) {
    var groups = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var lastG = groups.length ? groups[groups.length - 1] : null;
      if (!lastG || lastG.surah !== e[0]) {
        lastG = { surah: e[0], entries: [] };
        groups.push(lastG);
      }
      lastG.entries.push(e);
    }
    return groups;
  }

  function renderSurahBannerHtml(surahNum) {
    var sm = getSurahMeta(surahNum);
    if (!sm) return "";
    var html = '<div class="surahBanner">' +
      '<span class="surahBannerMeta">' + revLabel(sm.rev) + "</span>" +
      '<span class="surahBannerName">سورة ' + esc(sm.an) + "</span>" +
      '<span class="surahBannerMeta">' + fmtNum(sm.count) + " " + ayahWord(sm.count) + "</span>" +
      "</div>";
    if (sm.bsl && META.basmala) {
      html += '<p class="bsml">' + esc(META.basmala) + "</p>";
    }
    return html;
  }

  function renderGroupFlowingHtml(group) {
    var html = '<div class="quran mode-flowing">';
    for (var i = 0; i < group.entries.length; i++) {
      var e = group.entries[i];
      var sNum = e[0];
      var aNum = e[1];
      var txt = String(e[2]).replace(/\n/g, " ");
      var flags = e[5] || 0;
      var isContStart = (flags & 1) !== 0;
      var hasSajdah = (flags & 4) !== 0;
      var isCur = (sNum === curSurah && aNum === curAyah);
      var bm = isBookmarked(sNum, aNum);

      html += '<span class="verse' + (isCur ? " cur" : "") + '" data-surah="' + sNum + '" data-ayah="' + aNum + '">' +
        formatVerseTextHtml(txt) +
        (hasSajdah ? '<span class="sajdahBadge" aria-label="موضع سجدة تلاوة">سجدة</span>' : "") +
        (bm ? '<span class="bmDot" aria-label="آية محفوظة في العلامات"></span>' : "") +
        (isContStart
          ? '<span class="contMark" aria-label="تتمة الآية في الصفحة التالية">…</span>'
          : '<span class="enum" aria-label="نهاية الآية ' + fmtNum(aNum) + '">﴿' + fmtNum(aNum) + "﴾</span>") +
        "</span> ";
    }
    html += "</div>";
    return html;
  }

  function renderGroupVerseHtml(group) {
    var html = '<div class="quran mode-verse">';
    for (var i = 0; i < group.entries.length; i++) {
      var e = group.entries[i];
      var sNum = e[0];
      var aNum = e[1];
      var txt = String(e[2]).replace(/\n/g, " ");
      var flags = e[5] || 0;
      var isContStart = (flags & 1) !== 0;
      var hasSajdah = (flags & 4) !== 0;
      var isCur = (sNum === curSurah && aNum === curAyah);
      var bm = isBookmarked(sNum, aNum);

      html += '<span class="verse' + (isCur ? " cur" : "") + '" data-surah="' + sNum + '" data-ayah="' + aNum + '">' +
        formatVerseTextHtml(txt) +
        (hasSajdah ? '<span class="sajdahBadge" aria-label="موضع سجدة تلاوة">سجدة تلاوة</span>' : "") +
        (bm ? '<span class="bmDot" aria-label="آية محفوظة في العلامات"></span>' : "") +
        (isContStart
          ? '<span class="contMark" aria-label="تتمة الآية في الصفحة التالية">…</span>'
          : '<span class="enum" aria-label="نهاية الآية ' + fmtNum(aNum) + '">﴿' + fmtNum(aNum) + "﴾</span>") +
        "</span>";
    }
    html += "</div>";
    return html;
  }

  function renderGroupLinesHtml(group, isOpeningPage) {
    // Reconstruct exact printed KFGQPC Qaloon lines (1..15) for this surah group
    var lineMap = {};
    var lineNums = [];
    for (var i = 0; i < group.entries.length; i++) {
      var e = group.entries[i];
      var sNum = e[0];
      var aNum = e[1];
      var parts = String(e[2]).split("\n");
      var ls = e[3] || 1;
      var flags = e[5] || 0;
      var isContStart = (flags & 1) !== 0;
      var hasSajdah = (flags & 4) !== 0;
      var isCur = (sNum === curSurah && aNum === curAyah);
      var bm = isBookmarked(sNum, aNum);

      for (var k = 0; k < parts.length; k++) {
        var ln = ls + k;
        if (!lineMap[ln]) {
          lineMap[ln] = { html: "", plainLen: 0 };
          lineNums.push(ln);
        }
        var isLastPart = (k === parts.length - 1);
        var segHtml = '<span class="verseSeg' + (isCur ? " cur" : "") + '" data-surah="' + sNum + '" data-ayah="' + aNum + '">' +
          formatVerseTextHtml(parts[k]);
        if (isLastPart) {
          if (hasSajdah) segHtml += '<span class="sajdahBadge">سجدة</span>';
          if (bm) segHtml += '<span class="bmDot"></span>';
          if (isContStart) {
            segHtml += '<span class="contMark">…</span>';
          } else {
            segHtml += '<span class="enum">﴿' + fmtNum(aNum) + "﴾</span>";
          }
        }
        segHtml += "</span> ";
        lineMap[ln].html += segHtml;
        lineMap[ln].plainLen += parts[k].replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").length;
      }
    }

    lineNums.sort(function (a, b) { return a - b; });
    var html = '<div class="quran mode-lines">';
    for (var j = 0; j < lineNums.length; j++) {
      var lNum = lineNums[j];
      var item = lineMap[lNum];
      var isLastLine = (j === lineNums.length - 1);
      var shouldCenter = isOpeningPage || (isLastLine && item.plainLen < 28);
      html += '<div class="mLine' + (shouldCenter ? " is-center" : "") + '" data-line="' + lNum + '">' +
        item.html + "</div>";
    }
    html += "</div>";
    return html;
  }

  function fitLinesLayout() {
    if (reader.hidden || state.readingMode !== "lines") return;
    var blocks = surahBody.querySelectorAll(".quran.mode-lines");
    if (!blocks.length) return;
    for (var b = 0; b < blocks.length; b++) {
      var block = blocks[b];
      var availW = block.clientWidth;
      if (!availW || availW < 120) continue;
      var lines = block.querySelectorAll(".mLine");
      if (!lines.length) continue;

      // Start at a generous probe size (so opening pages 1-2 look rich) and scale down cleanly to fit every line on 1 row
      var probe = Math.min(34, Math.max(15, Math.floor(availW / 14)));
      block.style.fontSize = probe + "px";

      var maxScroll = 0;
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].scrollWidth > maxScroll) maxScroll = lines[i].scrollWidth;
      }
      if (maxScroll > availW) {
        var fitted = Math.max(12, Math.floor((probe * (availW - 4)) / maxScroll));
        block.style.fontSize = fitted + "px";
      }
    }
  }

  function renderCurrentMushafPage() {
    var chunkId = getPageChunk(curPageNum);
    var chunkObj = window.QURAN_CHUNKS[chunkId];
    var allEntries = chunkObj && chunkObj[String(curPageNum)];
    if (!allEntries || !allEntries.length) return;

    var pi = getPageInfo(curPageNum);
    var entriesToShow = allEntries;
    var isPartialSurahPage = false;

    if (curViewMode === "surah" && curSurah >= 1) {
      entriesToShow = [];
      for (var i = 0; i < allEntries.length; i++) {
        if (allEntries[i][0] === curSurah) entriesToShow.push(allEntries[i]);
        else isPartialSurahPage = true;
      }
      if (!entriesToShow.length) {
        // Fallback safety if curPageNum moved outside surah range
        entriesToShow = allEntries;
        curViewMode = "mushaf";
      }
    }

    curPageEntries = entriesToShow;
    var groups = groupEntriesBySurah(entriesToShow);
    var primarySurah = (curViewMode === "surah" && curSurah >= 1) ? curSurah : groups[0].surah;
    curSurah = primarySurah;
    var sm = getSurahMeta(primarySurah);
    var isOpeningPage = (curPageNum === 1 || curPageNum === 2);

    // Update top header bar
    if (curViewMode === "surah" && sm) {
      var surahPageIdx = (curPageNum - sm.pStart) + 1;
      var surahTotalPages = (sm.pEnd - sm.pStart) + 1;
      readerTitle.textContent = "سورة " + sm.an;
      var metaParts = "صفحة " + fmtNum(curPageNum);
      if (surahTotalPages > 1) {
        metaParts += " (" + fmtNum(surahPageIdx) + " من " + fmtNum(surahTotalPages) + ")";
      }
      metaParts += " · الجزء " + fmtNum(pi.juz) + " · الحزب " + fmtNum(pi.hizb);
      readerMeta.textContent = metaParts;
    } else {
      var titleNames = [];
      for (var g = 0; g < groups.length; g++) {
        var gsm = getSurahMeta(groups[g].surah);
        if (gsm) titleNames.push(gsm.an);
      }
      readerTitle.textContent = titleNames.join(" · ");
      readerMeta.textContent = "صفحة " + fmtNum(curPageNum) + " من " + fmtNum(TOTAL_PAGES) +
        " · الجزء " + fmtNum(pi.juz) + " · الحزب " + fmtNum(pi.hizb);
    }
    updateReaderFavBtn();
    syncAudioHeader();

    // Compute line span of shown verses
    var minLine = 15;
    var maxLine = 1;
    for (var k = 0; k < entriesToShow.length; k++) {
      if (entriesToShow[k][3] < minLine) minLine = entriesToShow[k][3];
      if (entriesToShow[k][4] > maxLine) maxLine = entriesToShow[k][4];
    }

    var readFlag = isPageRead(curPageNum);
    var html = '<div class="mushafPage' + (isOpeningPage ? " mushafOpening" : "") + '">';
    html += '<div class="mushafPageInner">';

    // Mushaf running top header inside the page frame
    html += '<div class="mushafHeadBar">' +
      '<span class="mushafHeadSurah">' + esc(sm ? ("سورة " + sm.an) : "") + "</span>" +
      '<span>الجزء ' + fmtNum(pi.juz) + " · الحزب " + fmtNum(pi.hizb) + "</span>" +
      "</div>";

    // Explicit honest indicator ONLY when picking a surah and this page is a partial Mushaf page!
    if (isPartialSurahPage) {
      html += '<div class="partialNotice">' +
        '<span>جزء من صفحة ' + fmtNum(curPageNum) + " · الأسطر " + fmtNum(minLine) + "–" + fmtNum(maxLine) + "</span>" +
        '<button type="button" class="partialFullBtn" data-show-full-page="' + curPageNum + '">عرض الصفحة كاملة</button>' +
        "</div>";
    }

    // Render each surah block on this page
    for (var gi = 0; gi < groups.length; gi++) {
      var grp = groups[gi];
      var firstEntry = grp.entries[0];
      var firstFlags = firstEntry[5] || 0;
      var startsNewSurah = (firstEntry[1] === 1 && (firstFlags & 2) === 0);
      if (startsNewSurah) {
        html += renderSurahBannerHtml(grp.surah);
      }
      if (state.readingMode === "lines") {
        html += renderGroupLinesHtml(grp, isOpeningPage);
      } else if (state.readingMode === "verse") {
        html += renderGroupVerseHtml(grp);
      } else {
        html += renderGroupFlowingHtml(grp);
      }
    }

    // Mushaf page footer inside page card
    html += '<div class="mushafFootBar">' +
      '<span class="mushafFootNote">رواية قالون عن نافع</span>' +
      '<span class="mushafPageNum">' + fmtNum(curPageNum) + "</span>" +
      '<button type="button" class="markReadBtn' + (readFlag ? " is-read" : "") + '" data-toggle-read="' + curPageNum + '">' +
      (readFlag ? "تمت القراءة ✓" : "تحديد كمقروءة") +
      "</button>" +
      "</div>";

    html += "</div></div>"; // end mushafPageInner + mushafPage

    // Page Navigation Controls
    html += '<div class="pageNav">';
    var canPrev = false;
    var canNext = false;
    if (curViewMode === "surah" && sm) {
      canPrev = curPageNum > sm.pStart;
      canNext = curPageNum < sm.pEnd;
    } else {
      canPrev = curPageNum > 1;
      canNext = curPageNum < TOTAL_PAGES;
    }

    if (canPrev || canNext) {
      html += '<div class="pageBtns">';
      if (canPrev) {
        html += '<button type="button" class="pageBtn prevPage" data-goto-page="' + (curPageNum - 1) + '">' +
          arrowRightSvg() + "<span>الصفحة السابقة (" + fmtNum(curPageNum - 1) + ")</span></button>";
      }
      if (canNext) {
        html += '<button type="button" class="pageBtn nextPage" data-goto-page="' + (curPageNum + 1) + '">' +
          "<span>الصفحة التالية (" + fmtNum(curPageNum + 1) + ")</span>" + arrowLeftSvg() + "</button>";
      }
      html += "</div>";
    }

    // Surah end buttons (in surah mode on last page) or Khatm Dua on page 604
    if (curViewMode === "surah" && sm && curPageNum === sm.pEnd) {
      var prevMeta = sm.n > 1 ? getSurahMeta(sm.n - 1) : null;
      var nextMeta = sm.n < 114 ? getSurahMeta(sm.n + 1) : null;
      html += '<div class="navEnd">';
      if (nextMeta) {
        html += '<button type="button" class="nextS" data-surah="' + nextMeta.n + '">السورة التالية: ' + esc(nextMeta.an) + " ←</button>";
      }
      if (prevMeta) {
        html += '<button type="button" class="prevS" data-surah="' + prevMeta.n + '">→ السورة السابقة: ' + esc(prevMeta.an) + "</button>";
      }
      if (curPageNum === TOTAL_PAGES) {
        html += '<button type="button" data-open-dua="1">دعاء ختم القرآن الكريم</button>';
      }
      html += '<button type="button" class="toList">العودة إلى الرئيسية</button>';
      html += "</div>";
    } else if (curViewMode === "mushaf" && curPageNum === TOTAL_PAGES) {
      html += '<div class="navEnd">' +
        '<button type="button" class="nextS" data-open-dua="1">دعاء ختم القرآن الكريم</button>' +
        '<button type="button" class="toList">العودة إلى الرئيسية</button>' +
        "</div>";
    }
    html += "</div>";

    surahBody.innerHTML = html;
    ayahNodes = surahBody.querySelectorAll(".verse, .verseSeg");
    fitLinesLayout();
    measureTops();
    prefetchAdjacentChunks(curPageNum);
  }

  function measureTops() {
    tops = [];
    if (reader.hidden) return;
    ayahNodes = surahBody.querySelectorAll(".verse, .verseSeg");
    for (var i = 0; i < ayahNodes.length; i++) {
      tops.push(ayahNodes[i].offsetTop);
    }
  }

  function setActiveVerseVisual(surahNum, ayahNum) {
    curAyah = ayahNum;
    for (var i = 0; i < ayahNodes.length; i++) {
      var ns = parseInt(ayahNodes[i].getAttribute("data-surah"), 10);
      var na = parseInt(ayahNodes[i].getAttribute("data-ayah"), 10);
      setClass(ayahNodes[i], "cur", ns === surahNum && na === ayahNum);
    }
  }

  function findVerseNodeOnPage(surahNum, ayahNum) {
    for (var i = 0; i < ayahNodes.length; i++) {
      var ns = parseInt(ayahNodes[i].getAttribute("data-surah"), 10);
      var na = parseInt(ayahNodes[i].getAttribute("data-ayah"), 10);
      if (ns === surahNum && na === ayahNum) return i;
    }
    return -1;
  }

  function scrollToAyahOnCurrentPage(surahNum, ayahNum, shouldFlash) {
    if (!tops.length) measureTops();
    var nodeIdx = findVerseNodeOnPage(surahNum, ayahNum);
    if (nodeIdx === -1) return;

    var headerH = (readerTop && readerTop.offsetHeight) ? readerTop.offsetHeight : 0;
    var targetTop = (typeof tops[nodeIdx] === "number" ? tops[nodeIdx] : ayahNodes[nodeIdx].offsetTop);
    programmaticScrollTo(Math.max(0, targetTop - (headerH + 16)));
    setActiveVerseVisual(surahNum, ayahNum);

    if (shouldFlash !== false) {
      var matched = [];
      for (var i = 0; i < ayahNodes.length; i++) {
        var ns = parseInt(ayahNodes[i].getAttribute("data-surah"), 10);
        var na = parseInt(ayahNodes[i].getAttribute("data-ayah"), 10);
        if (ns === surahNum && na === ayahNum) {
          ayahNodes[i].classList.remove("flash");
          ayahNodes[i].classList.add("flash");
          matched.push(ayahNodes[i]);
        }
      }
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(function () {
        for (var j = 0; j < matched.length; j++) matched[j].classList.remove("flash");
      }, 1300);
    }
  }

  function renderJumpBanner() {
    if (resumeTarget && resumeTarget.ayah > 1) {
      jumpBanner.hidden = false;
      jumpBanner.innerHTML = '<span class="jumpText">توقفت سابقاً عند الآية <b>' + fmtNum(resumeTarget.ayah) + "</b></span>" +
        '<button type="button" id="jumpGo">انتقل إليها</button>';
    } else {
      jumpBanner.hidden = true;
      jumpBanner.innerHTML = "";
    }
  }

  function openMushafPage(pageNum, opts) {
    var safeP = clampInt(pageNum, 1, TOTAL_PAGES);
    var options = opts || {};
    var viewMode = options.viewMode === "surah" ? "surah" : "mushaf";
    var pi = getPageInfo(safeP);
    var targetSurah = options.surah || pi.firstSurah;
    var targetAyah = options.ayah || 0;
    var shouldScrollAyah = !!options.scrollAyah;
    var shouldPersist = options.persist !== false;

    openRequestSeq++;
    var mySeq = openRequestSeq;
    clearScrollTimer();
    scrollDirty = false;
    closeAyahSheet();

    home.hidden = true;
    reader.hidden = false;
    bridgeKeepScreenOn(true);

    curViewMode = viewMode;
    curPageNum = safeP;
    curSurah = targetSurah;
    resumeTarget = options.resumeTarget || null;

    var sm = getSurahMeta(curSurah);
    readerTitle.textContent = sm ? ("سورة " + sm.an) : ("صفحة " + fmtNum(safeP));
    readerMeta.textContent = "صفحة " + fmtNum(safeP) + " · الجزء " + fmtNum(pi.juz);
    updateReaderFavBtn();
    jumpBanner.hidden = true;
    surahBody.innerHTML = "";
    readerStatus.hidden = false;
    readerStatus.innerHTML = "<p>جاري فتح الصفحة " + fmtNum(safeP) + "\u2026</p>";

    var chunkId = getPageChunk(safeP);
    loadChunk(chunkId, function (err, chunkObj) {
      if (mySeq !== openRequestSeq) return;
      if (err || !chunkObj || !chunkObj[String(safeP)]) {
        readerStatus.hidden = false;
        readerStatus.innerHTML = '<p>تعذّر فتح الصفحة الآن</p><button type="button" class="retryBtn" id="retryChunkBtn">إعادة المحاولة</button>';
        var retry = $("retryChunkBtn");
        if (retry) retry.onclick = function () { openMushafPage(safeP, options); };
        return;
      }

      readerStatus.hidden = true;
      readerStatus.innerHTML = "";

      var allRows = chunkObj[String(safeP)];
      var firstMatching = null;
      for (var i = 0; i < allRows.length; i++) {
        if (viewMode !== "surah" || allRows[i][0] === targetSurah) {
          firstMatching = allRows[i];
          break;
        }
      }
      if (!firstMatching) firstMatching = allRows[0];

      curAyah = targetAyah > 0 ? targetAyah : firstMatching[1];
      if (viewMode === "mushaf" && !options.surah) {
        curSurah = firstMatching[0];
      }

      userInteractedInReader = shouldPersist;
      if (shouldPersist) {
        state.positions[String(curSurah)] = curAyah;
        state.last = { surah: curSurah, ayah: curAyah, page: curPageNum, viewMode: curViewMode };
        state.openView = { view: "reader", viewMode: curViewMode, surah: curSurah, ayah: curAyah, page: curPageNum };
        saveState();
      } else {
        state.openView = { view: "reader", viewMode: curViewMode, surah: curSurah, ayah: curAyah, page: curPageNum };
        saveState();
      }

      renderCurrentMushafPage();
      renderJumpBanner();

      if (shouldScrollAyah && targetAyah > 0) {
        scrollToAyahOnCurrentPage(curSurah, targetAyah, true);
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(function () {
          if (mySeq !== openRequestSeq || reader.hidden) return;
          fitLinesLayout();
          measureTops();
          scrollToAyahOnCurrentPage(curSurah, targetAyah, false);
        }, 80);
      } else {
        programmaticScrollTo(0);
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(function () {
          if (mySeq !== openRequestSeq || reader.hidden) return;
          fitLinesLayout();
          measureTops();
        }, 80);
      }
    });
  }

  function openSurah(n, opts) {
    var sm = getSurahMeta(n);
    if (!sm) return;

    var mode = "browse";
    var explicitAyah = 0;
    var explicitPage = 0;
    if (opts === true) {
      mode = "resume";
      explicitAyah = state.positions[String(n)] || (state.last.surah === n ? state.last.ayah : 1) || 1;
    } else if (opts && typeof opts === "object") {
      mode = opts.mode || (opts.ayah ? "jump" : "browse");
      explicitAyah = opts.ayah ? parseInt(opts.ayah, 10) : 0;
      explicitPage = opts.page ? parseInt(opts.page, 10) : 0;
    }

    if (mode === "resume" || mode === "jump") {
      var safeA = clampInt(explicitAyah || 1, 1, sm.count);
      if (explicitPage >= sm.pStart && explicitPage <= sm.pEnd) {
        openMushafPage(explicitPage, {
          viewMode: "surah",
          surah: n,
          ayah: safeA,
          scrollAyah: true,
          persist: true
        });
      } else {
        findPageForSurahAyah(n, safeA, function (foundPage) {
          openMushafPage(foundPage, {
            viewMode: "surah",
            surah: n,
            ayah: safeA,
            scrollAyah: true,
            persist: true
          });
        });
      }
    } else {
      var saved = parseInt(state.positions[String(n)], 10) || 0;
      var rTarget = (saved > 1 && saved <= sm.count) ? { surah: n, ayah: saved } : null;
      openMushafPage(sm.pStart, {
        viewMode: "surah",
        surah: n,
        ayah: 1,
        scrollAyah: false,
        persist: false,
        resumeTarget: rTarget
      });
    }
  }

  function goToPage(pageNum) {
    var safeP = clampInt(pageNum, 1, TOTAL_PAGES);
    if (curViewMode === "surah") {
      var sm = getSurahMeta(curSurah);
      if (sm) safeP = clampInt(safeP, sm.pStart, sm.pEnd);
    }
    openMushafPage(safeP, {
      viewMode: curViewMode,
      surah: curViewMode === "surah" ? curSurah : 0,
      ayah: 0,
      scrollAyah: false,
      persist: true
    });
  }

  function flipNextPage() {
    if (reader.hidden) return;
    if (curViewMode === "surah") {
      var sm = getSurahMeta(curSurah);
      if (sm && curPageNum < sm.pEnd) goToPage(curPageNum + 1);
    } else if (curPageNum < TOTAL_PAGES) {
      goToPage(curPageNum + 1);
    }
  }

  function flipPrevPage() {
    if (reader.hidden) return;
    if (curViewMode === "surah") {
      var sm = getSurahMeta(curSurah);
      if (sm && curPageNum > sm.pStart) goToPage(curPageNum - 1);
    } else if (curPageNum > 1) {
      goToPage(curPageNum - 1);
    }
  }

  // ===== Scroll Progress Tracking =====
  function currentAyahIndex() {
    if (!tops.length) return 0;
    var headerH = (readerTop && readerTop.offsetHeight) ? readerTop.offsetHeight : 0;
    var mark = getScrollY() + headerH + (window.innerHeight || 640) * 0.28;
    var lo = 0;
    var hi = tops.length - 1;
    var ans = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (tops[mid] <= mark) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  function clearScrollTimer() {
    if (scrollSaveTimer) {
      clearTimeout(scrollSaveTimer);
      scrollSaveTimer = null;
    }
  }

  function commitVisibleProgress() {
    if (reader.hidden || !ayahNodes.length || !userInteractedInReader || !scrollDirty) return;
    scrollDirty = false;
    scrollSaveTimer = null;
    var idx = currentAyahIndex();
    var node = ayahNodes[idx];
    if (!node) return;
    var sNum = parseInt(node.getAttribute("data-surah"), 10) || curSurah;
    var aNum = parseInt(node.getAttribute("data-ayah"), 10) || 1;
    curSurah = sNum;
    curAyah = aNum;
    state.positions[String(sNum)] = aNum;
    state.last = { surah: sNum, ayah: aNum, page: curPageNum, viewMode: curViewMode };
    state.openView = { view: "reader", viewMode: curViewMode, surah: sNum, ayah: aNum, page: curPageNum };
    saveState();
  }

  function onReaderScroll() {
    if (reader.hidden || !curPageNum) return;
    var now = (new Date()).getTime();
    if (now - lastProgrammaticScrollAt < 250) return;

    userInteractedInReader = true;
    scrollDirty = true;
    if (!jumpBanner.hidden && getScrollY() > 80) jumpBanner.hidden = true;

    if (!scrollRafPending) {
      scrollRafPending = true;
      raf(function () {
        scrollRafPending = false;
        if (!scrollDirty || reader.hidden || !ayahNodes.length) return;
        var idx = currentAyahIndex();
        var node = ayahNodes[idx];
        if (node) {
          var sNum = parseInt(node.getAttribute("data-surah"), 10) || curSurah;
          var aNum = parseInt(node.getAttribute("data-ayah"), 10) || 1;
          if (aNum !== curAyah || sNum !== curSurah) {
            if (state.highlightAyah) setActiveVerseVisual(sNum, aNum);
            else curAyah = aNum;
          }
        }
      });
    }

    clearScrollTimer();
    scrollSaveTimer = setTimeout(commitVisibleProgress, 550);
  }

  function setFocusMode(on) {
    focusMode = !!on;
    setClass(reader, "focus-mode", focusMode);
    if (focusExitBtn) focusExitBtn.hidden = !focusMode;
    if (focusModeBtn) focusModeBtn.setAttribute("aria-pressed", focusMode ? "true" : "false");
    setTimeout(fitLinesLayout, 50);
  }

  function toHome() {
    clearScrollTimer();
    if (userInteractedInReader && scrollDirty) commitVisibleProgress();
    scrollDirty = false;
    closeAyahSheet();
    stopAudio();
    if (focusMode) setFocusMode(false);

    state.openView = { view: "home", viewMode: "surah", surah: 0, ayah: 0, page: 0 };
    saveState();

    reader.hidden = true;
    home.hidden = false;
    bridgeKeepScreenOn(false);
    renderHomeAll();
    programmaticScrollTo(0);
  }

  // ===== Ayah Action Sheet =====
  function getVerseTextOnCurrentPage(surahNum, ayahNum) {
    for (var i = 0; i < curPageEntries.length; i++) {
      if (curPageEntries[i][0] === surahNum && curPageEntries[i][1] === ayahNum) {
        return String(curPageEntries[i][2]).replace(/\n/g, " ");
      }
    }
    return "";
  }

  function clearPickedHighlight() {
    var prev = surahBody.querySelectorAll(".verse-picked");
    for (var i = 0; i < prev.length; i++) prev[i].classList.remove("verse-picked");
  }

  function openAyahSheet(surahNum, ayahNum) {
    var sm = getSurahMeta(surahNum);
    var vText = getVerseTextOnCurrentPage(surahNum, ayahNum);
    pickedVerse = { surah: surahNum, ayah: ayahNum, page: curPageNum, text: vText };

    clearPickedHighlight();
    for (var i = 0; i < ayahNodes.length; i++) {
      var ns = parseInt(ayahNodes[i].getAttribute("data-surah"), 10);
      var na = parseInt(ayahNodes[i].getAttribute("data-ayah"), 10);
      if (ns === surahNum && na === ayahNum) ayahNodes[i].classList.add("verse-picked");
    }

    ayahSheetTitle.textContent = "سورة " + (sm ? sm.an : "") + " · الآية " + fmtNum(ayahNum) + " · صفحة " + fmtNum(curPageNum);
    ayahSheetPreview.textContent = vText;

    var bmIdx = findBookmarkIdx(surahNum, ayahNum);
    if (bmIdx !== -1) {
      ayahNoteInput.value = state.bookmarks[bmIdx].note || "";
      ayahBookmarkBtn.textContent = "إزالة العلامة المرجعية";
    } else {
      ayahNoteInput.value = "";
      ayahBookmarkBtn.textContent = "إضافة علامة مرجعية";
    }
    ayahSheet.hidden = false;
  }

  function closeAyahSheet() {
    pickedVerse = null;
    clearPickedHighlight();
    if (ayahSheet) ayahSheet.hidden = true;
  }

  function copyTextFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        showToast("تم نسخ الآية بنجاح");
      }).catch(function () {
        legacyCopy(text);
      });
      return;
    }
    legacyCopy(text);
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast("تم نسخ الآية بنجاح");
    } catch (e) {
      showToast("تعذّر النسخ على هذا الجهاز");
    }
  }

  // ===== Offline Unified Search (Surahs + All 6,214 Qaloon Ayahs) =====
  function openSearchModal() {
    searchModal.hidden = false;
    setTimeout(function () {
      if (globalSearchInput) globalSearchInput.focus();
    }, 30);
  }

  function closeSearchModal() {
    searchSeq++;
    searchingNow = false;
    cancelSearchBtn.hidden = true;
    searchModal.hidden = true;
  }

  function setSearchScope(sc) {
    searchScope = sc;
    var btns = searchScopeChoices.querySelectorAll("[data-scope]");
    for (var i = 0; i < btns.length; i++) {
      setClass(btns[i], "is-active", btns[i].getAttribute("data-scope") === sc);
    }
    if (globalSearchInput.value.trim()) runGlobalSearch();
  }

  function runGlobalSearch() {
    var rawQ = String(globalSearchInput.value || "").trim();
    var qNorm = normalizeArabicTight(rawQ);
    if (!qNorm || qNorm.length < 2) {
      searchStatus.textContent = "اكتب كلمتين أو حرفين على الأقل للبحث في السور والآيات";
      searchResults.innerHTML = "";
      return;
    }

    searchSeq++;
    var mySeq = searchSeq;
    searchingNow = true;
    cancelSearchBtn.hidden = false;
    searchResults.innerHTML = "";

    var html = "";
    var surahHits = 0;
    var qNum = parseInt(rawQ, 10);

    if (searchScope === "all" || searchScope === "surahs") {
      for (var s = 0; s < SURAHS.length; s++) {
        var sm = SURAHS[s];
        if ((!isNaN(qNum) && sm.n === qNum) || normalizeArabicTight(sm.an).indexOf(qNorm) !== -1) {
          surahHits++;
          html += '<button type="button" class="srItem" data-sr-surah="' + sm.n + '" data-sr-ayah="1" data-sr-page="' + sm.pStart + '" data-sr-mode="surah">' +
            '<span class="srHead"><span>سورة ' + esc(sm.an) + " (" + revLabel(sm.rev) + ')</span><span>ص ' + fmtNum(sm.pStart) + "</span></span>" +
            '<span class="srText">' + fmtNum(sm.count) + " " + ayahWord(sm.count) + " · الجزء " + fmtNum(sm.juz) + "</span>" +
            "</button>";
        }
      }
    }

    if (searchScope === "surahs") {
      searchingNow = false;
      cancelSearchBtn.hidden = true;
      searchStatus.textContent = surahHits ? ("تم العثور على " + fmtNum(surahHits) + " سورة") : "لا توجد نتائج مطابقة";
      searchResults.innerHTML = html || '<div class="hintCard">لا توجد سورة مطابقة للبحث.</div>';
      return;
    }

    searchStatus.textContent = "جاري البحث في جميع آيات المصحف\u2026";
    var ayahHits = [];
    var MAX_HITS = 60;
    var nextChunk = 1;

    function processChunk(cId) {
      if (mySeq !== searchSeq) return;
      loadChunk(cId, function (err, chunkObj) {
        if (mySeq !== searchSeq) return;
        if (!err && chunkObj) {
          var pFrom = (cId - 1) * 100 + 1;
          var pTo = cId === 6 ? TOTAL_PAGES : cId * 100;
          for (var p = pFrom; p <= pTo && ayahHits.length < MAX_HITS; p++) {
            var rows = chunkObj[String(p)];
            if (!rows) continue;
            for (var r = 0; r < rows.length && ayahHits.length < MAX_HITS; r++) {
              var entry = rows[r];
              var cleanTxt = String(entry[2]).replace(/\n/g, " ");
              if (normalizeArabicTight(cleanTxt).indexOf(qNorm) !== -1) {
                ayahHits.push({ surah: entry[0], ayah: entry[1], page: p, text: cleanTxt });
              }
            }
          }
        }
        nextChunk++;
        if (nextChunk <= 6 && ayahHits.length < MAX_HITS) {
          searchStatus.textContent = "جاري البحث (" + fmtNum(nextChunk - 1) + " / " + fmtNum(6) + ")\u2026";
          processChunk(nextChunk);
        } else {
          searchingNow = false;
          cancelSearchBtn.hidden = true;
          var total = surahHits + ayahHits.length;
          searchStatus.textContent = total
            ? ("النتائج: " + fmtNum(ayahHits.length) + (ayahHits.length >= MAX_HITS ? "+ " : " ") + "آية" + (surahHits ? (" · " + fmtNum(surahHits) + " سورة") : ""))
            : "لم يتم العثور على آيات مطابقة — جرّب كلمة أخرى بدون تشكيل";
          for (var h = 0; h < ayahHits.length; h++) {
            var hit = ayahHits[h];
            var hsm = getSurahMeta(hit.surah);
            html += '<button type="button" class="srItem" data-sr-surah="' + hit.surah + '" data-sr-ayah="' + hit.ayah + '" data-sr-page="' + hit.page + '" data-sr-mode="mushaf">' +
              '<span class="srHead"><span>سورة ' + esc(hsm ? hsm.an : "") + " · الآية " + fmtNum(hit.ayah) + '</span><span>صفحة ' + fmtNum(hit.page) + "</span></span>" +
              '<span class="srText">' + esc(hit.text) + "</span>" +
              "</button>";
          }
          searchResults.innerHTML = html || '<div class="hintCard">لا توجد نتائج مطابقة.</div>';
        }
      });
    }

    processChunk(nextChunk);
  }

  // ===== Quick Navigator Modal & Dua Modal =====
  function updateNavPreview(p) {
    var safeP = clampInt(p, 1, TOTAL_PAGES);
    var pi = getPageInfo(safeP);
    var sm = getSurahMeta(pi.firstSurah);
    navPageInput.value = safeP;
    navPageSlider.value = safeP;
    navPagePreview.textContent = "صفحة " + fmtNum(safeP) + " · سورة " + (sm ? sm.an : "") +
      " · الجزء " + fmtNum(pi.juz) + " · الحزب " + fmtNum(pi.hizb);
  }

  function openNavModal() {
    var startP = !reader.hidden ? curPageNum : (state.last.page || 1);
    updateNavPreview(startP);
    var picks = [1, 2, 42, 50, 106, 208, 293, 440, 531, 562, 582, 604];
    var html = "";
    for (var i = 0; i < picks.length; i++) {
      var p = picks[i];
      var sm = getSurahMeta(getPageInfo(p).firstSurah);
      html += '<button type="button" class="quickPageBtn" data-nav-go="' + p + '">ص ' + fmtNum(p) +
        "<br><small>" + esc(sm ? sm.an : "") + "</small></button>";
    }
    navQuickPages.innerHTML = html;
    navModal.hidden = false;
  }

  function closeNavModal() { navModal.hidden = true; }

  function openDuaModal() {
    var lines = CONFIG.khatmDua || [];
    var html = "";
    for (var i = 0; i < lines.length; i++) {
      html += "<p>" + esc(lines[i]) + "</p>";
    }
    duaBody.innerHTML = html;
    duaModal.hidden = false;
  }

  function closeDuaModal() { duaModal.hidden = true; }

  // ===== Optional On-Demand Qaloon Audio Player =====
  function fmtSec(sec) {
    if (!sec || isNaN(sec) || !isFinite(sec)) return "0:00";
    var s = Math.floor(sec);
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return m + ":" + (rem < 10 ? "0" : "") + rem;
  }

  function syncAudioHeader() {
    if (!audioTitle || !audioReciterLabel) return;
    var sm = getSurahMeta(curSurah || 1);
    var rec = getReciterById(state.reciter);
    audioTitle.textContent = "سورة " + (sm ? sm.an : "");
    audioReciterLabel.textContent = rec.name + " · " + rec.note;
  }

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    if (typeof window.Audio !== "function") return null;
    audioEl = new window.Audio();
    audioEl.preload = "none";
    audioEl.addEventListener("timeupdate", function () {
      if (!audioEl) return;
      audioCurTime.textContent = fmtSec(audioEl.currentTime);
      if (audioEl.duration && isFinite(audioEl.duration)) {
        audioDurTime.textContent = fmtSec(audioEl.duration);
        audioSeek.value = Math.round((audioEl.currentTime / audioEl.duration) * 100);
      }
    });
    audioEl.addEventListener("loadedmetadata", function () {
      if (audioEl && audioEl.duration) audioDurTime.textContent = fmtSec(audioEl.duration);
    });
    audioEl.addEventListener("playing", function () {
      audioPlayBtn.textContent = "إيقاف مؤقت";
      audioStatusMsg.hidden = true;
    });
    audioEl.addEventListener("pause", function () {
      audioPlayBtn.textContent = "تشغيل";
    });
    audioEl.addEventListener("ended", function () {
      audioPlayBtn.textContent = "تشغيل";
      audioSeek.value = 0;
    });
    audioEl.addEventListener("error", function () {
      audioPlayBtn.textContent = "تشغيل";
      audioStatusMsg.hidden = false;
      audioStatusMsg.textContent = "تعذّر تشغيل التلاوة — تأكد من الاتصال بالإنترنت";
    });
    return audioEl;
  }

  function stopAudio() {
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.removeAttribute("src");
        audioEl.load();
      } catch (e) {}
    }
    audioSurah = 0;
    if (audioBar) audioBar.hidden = true;
    if (audioToggleBtn) {
      setClass(audioToggleBtn, "is-on", false);
      audioToggleBtn.setAttribute("aria-pressed", "false");
    }
    if (audioPlayBtn) audioPlayBtn.textContent = "تشغيل";
    if (audioStatusMsg) audioStatusMsg.hidden = true;
  }

  function toggleAudioBar() {
    if (!audioBar.hidden) {
      stopAudio();
      return;
    }
    syncAudioHeader();
    audioStatusMsg.hidden = true;
    audioBar.hidden = false;
    setClass(audioToggleBtn, "is-on", true);
    audioToggleBtn.setAttribute("aria-pressed", "true");
  }

  function toggleAudioPlay() {
    var a = ensureAudioEl();
    if (!a) {
      audioStatusMsg.hidden = false;
      audioStatusMsg.textContent = "تشغيل الصوت غير مدعوم على هذا المتصفح";
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      audioStatusMsg.hidden = false;
      audioStatusMsg.textContent = "الاستماع للتلاوة يحتاج اتصالاً بالإنترنت";
      return;
    }
    var rec = getReciterById(state.reciter);
    var targetSurah = curSurah || 1;
    var url = rec.base + pad3(targetSurah) + ".mp3";
    if (audioSurah !== targetSurah || a.src !== url) {
      audioSurah = targetSurah;
      a.src = url;
      a.playbackRate = AUDIO_SPEEDS[audioSpeedIdx];
    }
    if (a.paused) {
      audioStatusMsg.hidden = true;
      audioPlayBtn.textContent = "جاري التحميل\u2026";
      try {
        var p = a.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () {
            audioPlayBtn.textContent = "تشغيل";
            audioStatusMsg.hidden = false;
            audioStatusMsg.textContent = "تعذّر تشغيل التلاوة — تأكد من الاتصال بالإنترنت";
          });
        }
      } catch (e) {
        audioPlayBtn.textContent = "تشغيل";
      }
    } else {
      a.pause();
    }
  }

  // ===== Settings: Size, Theme, ReadingMode, Highlight, Numerals, UI Scale, Reciter =====
  function setSize(idx) {
    var clamped = clampInt(idx, 0, FONT_SIZES.length - 1);
    state.size = clamped;
    for (var i = 0; i < FONT_SIZES.length; i++) {
      setClass(reader, "fs-" + i, i === clamped);
    }
    try { document.documentElement.style.setProperty("--qfs", FONT_SIZES[clamped] + "px"); } catch (e) {}
    if (fsDown) fsDown.disabled = state.readingMode !== "lines" && clamped <= 0;
    if (fsUp) fsUp.disabled = state.readingMode !== "lines" && clamped >= FONT_SIZES.length - 1;
    saveState();
    if (!reader.hidden) setTimeout(measureTops, 60);
  }

  function setHighlightAyah(on) {
    state.highlightAyah = !!on;
    setClass(reader, "no-hl", !state.highlightAyah);
    if (hlToggleBtn) {
      setClass(hlToggleBtn, "is-on", state.highlightAyah);
      hlToggleBtn.setAttribute("aria-pressed", state.highlightAyah ? "true" : "false");
    }
    if (hlToggleLabel) hlToggleLabel.textContent = state.highlightAyah ? "التظليل" : "بلا تظليل";
    syncSettingsChoices();
    saveState();
  }

  function setUiScale(scale) {
    state.uiScale = (scale === "large") ? "large" : "normal";
    setClass(document.documentElement, "ui-large", state.uiScale === "large");
    syncSettingsChoices();
    saveState();
  }

  function setReciter(id) {
    var rec = getReciterById(id);
    state.reciter = rec.id;
    syncSettingsChoices();
    syncAudioHeader();
    if (audioEl && !audioEl.paused) {
      audioEl.pause();
      audioSurah = 0;
    }
    saveState();
  }

  function renderReciterChoices() {
    var html = "";
    for (var i = 0; i < RECITERS.length; i++) {
      var r = RECITERS[i];
      html += '<button type="button" class="choiceBtn' + (state.reciter === r.id ? " is-active" : "") + '" data-reciter="' + esc(r.id) + '">' + esc(r.name) + "</button>";
    }
    reciterChoices.innerHTML = html;
  }

  function syncSettingsChoices() {
    var modeBtns = readingModeChoices.querySelectorAll("[data-mode]");
    for (var i = 0; i < modeBtns.length; i++) {
      setClass(modeBtns[i], "is-active", modeBtns[i].getAttribute("data-mode") === state.readingMode);
    }
    var hlBtns = highlightChoices.querySelectorAll("[data-hl]");
    for (i = 0; i < hlBtns.length; i++) {
      var isOnBtn = hlBtns[i].getAttribute("data-hl") === "on";
      setClass(hlBtns[i], "is-active", isOnBtn === state.highlightAyah);
    }
    var numBtns = numeralsChoices.querySelectorAll("[data-numerals]");
    for (i = 0; i < numBtns.length; i++) {
      setClass(numBtns[i], "is-active", numBtns[i].getAttribute("data-numerals") === state.numerals);
    }
    var thBtns = themeChoices.querySelectorAll("[data-theme]");
    for (i = 0; i < thBtns.length; i++) {
      setClass(thBtns[i], "is-active", thBtns[i].getAttribute("data-theme") === state.theme);
    }
    var uiBtns = uiScaleChoices.querySelectorAll("[data-uiscale]");
    for (i = 0; i < uiBtns.length; i++) {
      setClass(uiBtns[i], "is-active", uiBtns[i].getAttribute("data-uiscale") === state.uiScale);
    }
    var recBtns = reciterChoices.querySelectorAll("[data-reciter]");
    for (i = 0; i < recBtns.length; i++) {
      setClass(recBtns[i], "is-active", recBtns[i].getAttribute("data-reciter") === state.reciter);
    }
  }

  function setTheme(themeName) {
    var t = THEMES.indexOf(themeName) !== -1 ? themeName : "cream";
    state.theme = t;
    document.documentElement.setAttribute("data-theme", t);
    var tm = THEME_META[t] || THEME_META.cream;
    if (metaThemeColor) metaThemeColor.setAttribute("content", tm.hex);
    if (themeCycleLabel) themeCycleLabel.textContent = tm.label;
    bridgeSetThemeColor(tm.hex, tm.lightBar);
    syncSettingsChoices();
    saveState();
  }

  function cycleTheme() {
    var idx = THEMES.indexOf(state.theme);
    setTheme(THEMES[(idx + 1) % THEMES.length]);
  }

  function setReadingMode(mode) {
    var m = (mode === "verse" || mode === "lines" || mode === "flowing") ? mode : "flowing";
    state.readingMode = m;
    syncSettingsChoices();
    setSize(state.size);
    saveState();
    if (!reader.hidden && curPageNum) {
      var anchorS = curSurah;
      var anchorA = curAyah;
      renderCurrentMushafPage();
      if (anchorA > 1) scrollToAyahOnCurrentPage(anchorS, anchorA, false);
    }
  }

  function setNumerals(numStyle) {
    var ns = (numStyle === "western" || numStyle === "arabic") ? numStyle : "arabic";
    state.numerals = ns;
    syncSettingsChoices();
    saveState();
    renderHomeAll();
    if (!reader.hidden && curPageNum) {
      renderCurrentMushafPage();
      renderJumpBanner();
    }
  }

  function openSettings() {
    renderReciterChoices();
    syncSettingsChoices();
    if (settingsVersion) settingsVersion.textContent = "النسخة " + APP_VERSION;
    settingsModal.hidden = false;
  }

  function closeSettings() { settingsModal.hidden = true; }

  // ===== Backup Export / Import =====
  function exportBackup() {
    var payload = JSON.stringify({
      app: "quran-qaloon",
      exportedAt: (new Date()).toISOString(),
      state: state
    }, null, 2);

    if (bridgeShareText(payload)) {
      showToast("تم تجهيز النسخة الاحتياطية للمشاركة أو الحفظ");
      return;
    }
    try {
      var blob = new Blob([payload], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "mushaf-qaloon-backup-" + todayStr() + ".json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 500);
      showToast("تم تصدير النسخة الاحتياطية");
    } catch (e2) {
      copyTextFallback(payload);
    }
  }

  function importBackupJson(jsonText) {
    try {
      var parsed = JSON.parse(jsonText);
      var target = (parsed && parsed.state && typeof parsed.state === "object") ? parsed.state : parsed;
      if (!applyParsedV3(target)) {
        showToast("ملف النسخة الاحتياطية غير صالح");
        return false;
      }
      saveState();
      setSize(state.size);
      setTheme(state.theme);
      setHighlightAyah(state.highlightAyah);
      setUiScale(state.uiScale);
      renderHomeAll();
      if (!reader.hidden && curPageNum) renderCurrentMushafPage();
      showToast("تم استعادة النسخة الاحتياطية بنجاح");
      return true;
    } catch (e) {
      showToast("تعذّر قراءة ملف النسخة الاحتياطية");
      return false;
    }
  }

  // ===== In-App Updates (with Concurrency Lock, Background Download & Cancel) =====
  function parseSemver(v) {
    var clean = String(v || "").replace(/^[vV]/, "").split("-")[0];
    var parts = clean.split(".");
    return [
      parseInt(parts[0], 10) || 0,
      parseInt(parts[1], 10) || 0,
      parseInt(parts[2], 10) || 0
    ];
  }

  function compareSemver(a, b) {
    var pa = parseSemver(a);
    var pb = parseSemver(b);
    for (var i = 0; i < 3; i++) {
      if (pa[i] > pb[i]) return 1;
      if (pa[i] < pb[i]) return -1;
    }
    return 0;
  }

  function setUpdateUiBusy(isChecking, isDownloading) {
    checkingUpdate = !!isChecking;
    downloadingUpdate = !!isDownloading;
    if (checkUpdateBtn) checkUpdateBtn.disabled = checkingUpdate || downloadingUpdate;
    if (downloadUpdateBtn) downloadUpdateBtn.disabled = downloadingUpdate;
    if (cancelUpdateBtn) cancelUpdateBtn.hidden = !downloadingUpdate;
  }

  function handleUpdateResult(raw) {
    var res = raw;
    if (typeof raw === "string") {
      try { res = JSON.parse(raw); } catch (e) { res = { ok: false, reason: "error" }; }
    }
    setUpdateUiBusy(false, false);
    updateStatus.hidden = false;
    pendingUpdateUrl = "";
    pendingUpdateVer = "";
    downloadUpdateBtn.hidden = true;
    cancelUpdateBtn.hidden = true;

    if (!res || !res.ok) {
      if (res && res.reason === "offline") {
        updateMsg.textContent = "التحقق يحتاج اتصالاً بالإنترنت";
      } else {
        updateMsg.textContent = "تعذّر التحقق الآن، حاول لاحقاً";
      }
      return;
    }

    var remoteVer = String(res.tag_name || res.version || "").replace(/^[vV]/, "");
    if (remoteVer && compareSemver(remoteVer, APP_VERSION) > 0) {
      updateMsg.textContent = "تحديث جديد متاح: النسخة " + remoteVer;
      pendingUpdateUrl = res.apk_url || res.downloadUrl || res.html_url || "";
      pendingUpdateVer = remoteVer;
      if (pendingUpdateUrl) downloadUpdateBtn.hidden = false;
    } else {
      updateMsg.textContent = "أنت على أحدث نسخة (" + APP_VERSION + ")";
    }
  }

  function handleUpdateDownloadProgress(raw) {
    var ev = raw;
    if (typeof raw === "string") {
      try { ev = JSON.parse(raw); } catch (e) { ev = { status: "failed" }; }
    }
    if (!ev || typeof ev !== "object") return;
    updateStatus.hidden = false;

    if (ev.status === "started" || ev.status === "downloading") {
      setUpdateUiBusy(false, true);
      var pct = typeof ev.percent === "number" && ev.percent >= 0 ? (" (" + fmtNum(ev.percent) + "٪)") : "";
      updateMsg.textContent = "جاري تحميل التحديث في الخلفية" + pct + " — سيصلك إشعار عند الاكتمال";
    } else if (ev.status === "completed") {
      setUpdateUiBusy(false, false);
      updateMsg.textContent = "اكتمل تحميل التحديث — جاري فتح المثبّت";
      showToast("اكتمل تحميل التحديث بنجاح");
    } else if (ev.status === "cancelled") {
      setUpdateUiBusy(false, false);
      updateMsg.textContent = "تم إلغاء تحميل التحديث وتنظيف الملفات المؤقتة";
    } else {
      setUpdateUiBusy(false, false);
      updateMsg.textContent = "فشل تحميل التحديث — يمكنك المحاولة مرة أخرى";
    }
  }

  window.__onUpdateResult = handleUpdateResult;
  window.__onUpdateDownloadProgress = handleUpdateDownloadProgress;

  function checkUpdate() {
    if (checkingUpdate || downloadingUpdate) return;
    setUpdateUiBusy(true, false);
    updateStatus.hidden = false;
    updateMsg.textContent = "جاري التحقق من التحديثات\u2026";
    downloadUpdateBtn.hidden = true;
    cancelUpdateBtn.hidden = true;
    pendingUpdateUrl = "";
    pendingUpdateVer = "";

    if (window.AndroidBridge && typeof window.AndroidBridge.checkForUpdate === "function") {
      try {
        window.AndroidBridge.checkForUpdate();
      } catch (e) {
        handleUpdateResult({ ok: false, reason: "error" });
      }
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      handleUpdateResult({ ok: false, reason: "offline" });
      return;
    }

    try {
      var xhr = new XMLHttpRequest();
      var repo = CONFIG.repo || "DALI951/quran-grandma";
      xhr.open("GET", "https://api.github.com/repos/" + repo + "/releases/latest", true);
      xhr.timeout = 6000;
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var data = JSON.parse(xhr.responseText);
            var apkUrl = "";
            if (Array.isArray(data.assets)) {
              for (var i = 0; i < data.assets.length; i++) {
                var a = data.assets[i];
                if (a && a.browser_download_url && /\.apk$/i.test(a.browser_download_url)) {
                  apkUrl = a.browser_download_url;
                  break;
                }
              }
            }
            handleUpdateResult({
              ok: true,
              tag_name: data.tag_name || "",
              version: data.tag_name || "",
              body: data.body || "",
              apk_url: apkUrl,
              html_url: data.html_url || ""
            });
          } catch (e2) {
            handleUpdateResult({ ok: false, reason: "error" });
          }
        } else {
          handleUpdateResult({ ok: false, reason: xhr.status === 0 ? "offline" : "error" });
        }
      };
      xhr.onerror = function () { handleUpdateResult({ ok: false, reason: "offline" }); };
      xhr.ontimeout = function () { handleUpdateResult({ ok: false, reason: "offline" }); };
      xhr.send();
    } catch (e3) {
      handleUpdateResult({ ok: false, reason: "offline" });
    }
  }

  function startDownloadUpdate() {
    if (!pendingUpdateUrl || downloadingUpdate) return;
    if (window.AndroidBridge && typeof window.AndroidBridge.startUpdateDownload === "function") {
      setUpdateUiBusy(false, true);
      updateMsg.textContent = "جاري بدء تحميل التحديث في الخلفية\u2026";
      try {
        window.AndroidBridge.startUpdateDownload(pendingUpdateUrl, pendingUpdateVer || "");
      } catch (e) {
        setUpdateUiBusy(false, false);
        bridgeOpenUrl(pendingUpdateUrl);
      }
      return;
    }
    bridgeOpenUrl(pendingUpdateUrl);
  }

  function cancelDownloadUpdate() {
    if (!downloadingUpdate) return;
    if (window.AndroidBridge && typeof window.AndroidBridge.cancelUpdateDownload === "function") {
      try { window.AndroidBridge.cancelUpdateDownload(); } catch (e) {}
    } else {
      handleUpdateDownloadProgress({ status: "cancelled" });
    }
  }

  // ===== Back Contract =====
  function back() {
    if (ayahSheet && !ayahSheet.hidden) { closeAyahSheet(); return true; }
    if (searchModal && !searchModal.hidden) { closeSearchModal(); return true; }
    if (navModal && !navModal.hidden) { closeNavModal(); return true; }
    if (duaModal && !duaModal.hidden) { closeDuaModal(); return true; }
    if (settingsModal && !settingsModal.hidden) { closeSettings(); return true; }
    if (!reader.hidden) {
      if (focusMode) { setFocusMode(false); return true; }
      toHome();
      return true;
    }
    if (state.tab !== "favs") {
      openTab("favs");
      programmaticScrollTo(0);
      return true;
    }
    return false;
  }

  // ===== Event Bindings =====
  tabBar.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-tab"));
    if (btn) openTab(btn.getAttribute("data-tab"));
  });

  continueBtn.addEventListener("click", function () {
    if (state.last && (state.last.surah || state.last.page)) {
      if (state.last.viewMode === "mushaf") {
        openMushafPage(state.last.page || 1, {
          viewMode: "mushaf",
          surah: state.last.surah || 0,
          ayah: state.last.ayah || 1,
          scrollAyah: state.last.ayah > 1,
          persist: true
        });
      } else {
        openSurah(state.last.surah || 1, {
          ayah: state.last.ayah || 1,
          page: state.last.page || 0,
          mode: "resume"
        });
      }
    } else {
      openMushafPage(1, { viewMode: "mushaf", persist: true });
    }
  });

  openMushafBtn.addEventListener("click", function () {
    openMushafPage(state.last.page || 1, { viewMode: "mushaf", persist: true });
  });
  openPageNavBtn.addEventListener("click", openNavModal);
  openDuaBtn.addEventListener("click", openDuaModal);
  homeSearchBtn.addEventListener("click", openSearchModal);
  homeSettingsBtn.addEventListener("click", openSettings);

  wirdHomeCard.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-open-mushaf-page"));
    if (btn) openMushafPage(parseInt(btn.getAttribute("data-open-mushaf-page"), 10), { viewMode: "mushaf", persist: true });
  });

  defaultFavsGrid.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-surah"));
    if (btn) openSurah(parseInt(btn.getAttribute("data-surah"), 10), false);
  });

  specialShortcutsEl.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-surah"));
    if (!btn) return;
    var s = parseInt(btn.getAttribute("data-surah"), 10);
    var a = parseInt(btn.getAttribute("data-ayah"), 10) || 1;
    var p = parseInt(btn.getAttribute("data-page"), 10) || 1;
    var vm = btn.getAttribute("data-vmode") || "surah";
    if (vm === "mushaf") {
      openMushafPage(p, { viewMode: "mushaf", surah: s, ayah: a, scrollAyah: a > 1, persist: true });
    } else {
      openSurah(s, { ayah: a, page: p, mode: "jump" });
    }
  });

  savedFavsList.addEventListener("click", function (e) {
    var yes = walkUp(e.target, hasAttr("data-confirm-unstar"));
    if (yes) {
      pendingUnstarSurah = 0;
      toggleFavAndRefresh(parseInt(yes.getAttribute("data-confirm-unstar"), 10));
      return;
    }
    var no = walkUp(e.target, hasAttr("data-cancel-unstar"));
    if (no) {
      pendingUnstarSurah = 0;
      renderSavedFavs();
      return;
    }
    var ask = walkUp(e.target, hasAttr("data-ask-unstar"));
    if (ask) {
      var nAsk = parseInt(ask.getAttribute("data-ask-unstar"), 10);
      pendingUnstarSurah = (pendingUnstarSurah === nAsk) ? 0 : nAsk;
      renderSavedFavs();
      return;
    }
    var openBtn = walkUp(e.target, hasAttr("data-surah"));
    if (openBtn) openSurah(parseInt(openBtn.getAttribute("data-surah"), 10), false);
  });

  // Surahs filter & range pills
  surahFilterInput.addEventListener("input", function () {
    surahFilterText = surahFilterInput.value || "";
    clearSurahFilter.hidden = !surahFilterText;
    renderRangePills();
    renderSurahsList();
  });
  clearSurahFilter.addEventListener("click", function () {
    surahFilterInput.value = "";
    surahFilterText = "";
    clearSurahFilter.hidden = true;
    renderRangePills();
    renderSurahsList();
  });
  revFilterChips.addEventListener("click", function (e) {
    var chip = walkUp(e.target, hasAttr("data-rev"));
    if (!chip) return;
    surahRevFilter = chip.getAttribute("data-rev") || "all";
    var allChips = revFilterChips.querySelectorAll("[data-rev]");
    for (var i = 0; i < allChips.length; i++) {
      setClass(allChips[i], "is-active", allChips[i].getAttribute("data-rev") === surahRevFilter);
    }
    renderRangePills();
    renderSurahsList();
  });

  rangePills.addEventListener("click", function (e) {
    var pill = walkUp(e.target, hasAttr("data-from"));
    if (!pill) return;
    var fromNum = parseInt(pill.getAttribute("data-from"), 10);
    activeRangeFrom = fromNum;
    renderRangePills();
    var targetRow = $("surahRow-" + fromNum);
    if (targetRow) {
      var tabH = (tabBar && tabBar.offsetHeight) ? tabBar.offsetHeight : 0;
      var rectTop = targetRow.getBoundingClientRect().top + getScrollY();
      programmaticScrollTo(Math.max(0, rectTop - tabH - 12));
    }
  });

  surahList.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-surah"));
    if (btn) openSurah(parseInt(btn.getAttribute("data-surah"), 10), false);
  });

  // Juz / Hizb / Pages / Sajdahs sub-tabs
  juzSubTabs.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-subtab"));
    if (btn) setJuzSubTab(btn.getAttribute("data-subtab"));
  });

  function handleIndexClick(e) {
    var btn = walkUp(e.target, hasAttr("data-mushaf-page"));
    if (!btn) return;
    var p = parseInt(btn.getAttribute("data-mushaf-page"), 10);
    var s = parseInt(btn.getAttribute("data-surah"), 10) || 0;
    var a = parseInt(btn.getAttribute("data-ayah"), 10) || 0;
    openMushafPage(p, {
      viewMode: "mushaf",
      surah: s,
      ayah: a,
      scrollAyah: a > 0,
      persist: true
    });
  }

  juzList.addEventListener("click", handleIndexClick);
  hizbList.addEventListener("click", handleIndexClick);
  sajdahList.addEventListener("click", handleIndexClick);
  pagesPicker.addEventListener("click", function (e) {
    var goBtn = walkUp(e.target, function (el) { return el.id === "inlinePageGoBtn"; });
    if (goBtn) {
      var inp = $("inlinePageInput");
      var p = clampInt(inp ? inp.value : 1, 1, TOTAL_PAGES);
      openMushafPage(p, { viewMode: "mushaf", persist: true });
      return;
    }
    handleIndexClick(e);
  });

  // Bookmarks & Khatmah tab events
  khatmahPanel.addEventListener("click", function (e) {
    var goalBtn = walkUp(e.target, hasAttr("data-kgoal"));
    if (goalBtn) {
      state.khatmah.dailyGoal = clampInt(goalBtn.getAttribute("data-kgoal"), 1, 100);
      saveState();
      renderKhatmahPanel();
      renderWirdHome();
      showToast("تم تحديث هدف الورد اليومي");
      return;
    }
    var pageBtn = walkUp(e.target, hasAttr("data-open-mushaf-page"));
    if (pageBtn) {
      openMushafPage(parseInt(pageBtn.getAttribute("data-open-mushaf-page"), 10), { viewMode: "mushaf", persist: true });
      return;
    }
    var duaBtn = walkUp(e.target, hasAttr("data-open-dua"));
    if (duaBtn) { openDuaModal(); return; }
    var resetBtn = walkUp(e.target, hasAttr("data-reset-khatmah"));
    if (resetBtn) {
      state.khatmah.readPages = [];
      state.khatmah.todayCount = 0;
      saveState();
      renderKhatmahPanel();
      renderWirdHome();
      showToast("تم بدء ختمة جديدة — نسأل الله لك التوفيق");
    }
  });

  bookmarksList.addEventListener("click", function (e) {
    var delBtn = walkUp(e.target, hasAttr("data-del-bm"));
    if (delBtn) {
      var idx = parseInt(delBtn.getAttribute("data-del-bm"), 10);
      if (idx >= 0 && idx < state.bookmarks.length) {
        state.bookmarks.splice(idx, 1);
        saveState();
        renderBookmarksList();
        showToast("تم حذف العلامة المرجعية");
      }
      return;
    }
    var openBtn = walkUp(e.target, hasAttr("data-bm-page"));
    if (openBtn) {
      var s = parseInt(openBtn.getAttribute("data-bm-surah"), 10);
      var a = parseInt(openBtn.getAttribute("data-bm-ayah"), 10);
      var p = parseInt(openBtn.getAttribute("data-bm-page"), 10);
      openMushafPage(p, { viewMode: "mushaf", surah: s, ayah: a, scrollAyah: true, persist: true });
    }
  });

  // Reader Header & Body events
  backBtn.addEventListener("click", toHome);
  readerNavBtn.addEventListener("click", openNavModal);
  favBtn.addEventListener("click", function () { toggleFavAndRefresh(curSurah); });
  focusModeBtn.addEventListener("click", function () { setFocusMode(!focusMode); });
  focusExitBtn.addEventListener("click", function () { setFocusMode(false); });

  jumpBanner.addEventListener("click", function (e) {
    var go = walkUp(e.target, function (el) { return el.id === "jumpGo"; });
    if (!go || !resumeTarget) return;
    var target = resumeTarget;
    resumeTarget = null;
    jumpBanner.hidden = true;
    openSurah(target.surah, { ayah: target.ayah, mode: "jump" });
  });

  surahBody.addEventListener("click", function (e) {
    var fullPageBtn = walkUp(e.target, hasAttr("data-show-full-page"));
    if (fullPageBtn) {
      var fp = parseInt(fullPageBtn.getAttribute("data-show-full-page"), 10);
      openMushafPage(fp, { viewMode: "mushaf", surah: curSurah, ayah: curAyah, scrollAyah: false, persist: true });
      return;
    }
    var toggleReadBtn = walkUp(e.target, hasAttr("data-toggle-read"));
    if (toggleReadBtn) {
      var rp = parseInt(toggleReadBtn.getAttribute("data-toggle-read"), 10);
      var marked = togglePageRead(rp);
      setClass(toggleReadBtn, "is-read", marked);
      toggleReadBtn.textContent = marked ? "تمت القراءة ✓" : "تحديد كمقروءة";
      showToast(marked ? ("تم تسجيل قراءة الصفحة " + fmtNum(rp)) : ("تم إلغاء تحديد الصفحة " + fmtNum(rp)));
      return;
    }
    var pageBtn = walkUp(e.target, hasAttr("data-goto-page"));
    if (pageBtn) {
      goToPage(parseInt(pageBtn.getAttribute("data-goto-page"), 10));
      return;
    }
    var duaBtn = walkUp(e.target, hasAttr("data-open-dua"));
    if (duaBtn) { openDuaModal(); return; }
    var navSurah = walkUp(e.target, hasAttr("data-surah"));
    if (navSurah && !navSurah.hasAttribute("data-ayah")) {
      openSurah(parseInt(navSurah.getAttribute("data-surah"), 10), false);
      return;
    }
    var toListBtn = walkUp(e.target, function (el) {
      return el.classList && el.classList.contains("toList");
    });
    if (toListBtn) { toHome(); return; }

    var verseEl = walkUp(e.target, hasAttr("data-ayah"));
    if (verseEl) {
      var sNum = parseInt(verseEl.getAttribute("data-surah"), 10) || curSurah;
      var aNum = parseInt(verseEl.getAttribute("data-ayah"), 10) || 1;
      openAyahSheet(sNum, aNum);
    }
  });

  // Swipe right -> Next page (RTL book), swipe left -> Previous page
  surahBody.addEventListener("touchstart", function (e) {
    if (!e.touches || e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchTracking = true;
  }, { passive: true });

  surahBody.addEventListener("touchend", function (e) {
    if (!touchTracking || !e.changedTouches || !e.changedTouches.length) return;
    touchTracking = false;
    var dx = e.changedTouches[0].clientX - touchStartX;
    var dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx > 0) flipNextPage();
      else flipPrevPage();
    }
  }, { passive: true });

  // Ayah Action Sheet buttons
  closeAyahSheetBtn.addEventListener("click", closeAyahSheet);
  ayahSheetBackdrop.addEventListener("click", closeAyahSheet);

  ayahSavePosBtn.addEventListener("click", function () {
    if (!pickedVerse) return;
    var pv = pickedVerse;
    resumeTarget = null;
    jumpBanner.hidden = true;
    userInteractedInReader = true;
    clearScrollTimer();
    scrollDirty = false;
    curSurah = pv.surah;
    curAyah = pv.ayah;
    if (state.highlightAyah) setActiveVerseVisual(pv.surah, pv.ayah);
    state.positions[String(pv.surah)] = pv.ayah;
    state.last = { surah: pv.surah, ayah: pv.ayah, page: pv.page, viewMode: curViewMode };
    state.openView = { view: "reader", viewMode: curViewMode, surah: pv.surah, ayah: pv.ayah, page: pv.page };
    saveState();
    closeAyahSheet();
    showToast("تم حفظ الموضع عند الآية " + fmtNum(pv.ayah));
  });

  ayahBookmarkBtn.addEventListener("click", function () {
    if (!pickedVerse) return;
    var pv = pickedVerse;
    var idx = findBookmarkIdx(pv.surah, pv.ayah);
    var note = String(ayahNoteInput.value || "").trim().slice(0, 80);
    if (idx !== -1) {
      state.bookmarks.splice(idx, 1);
      saveState();
      closeAyahSheet();
      renderCurrentMushafPage();
      showToast("تمت إزالة العلامة المرجعية");
    } else {
      state.bookmarks.unshift({
        surah: pv.surah,
        ayah: pv.ayah,
        page: pv.page,
        note: note,
        snippet: pv.text.slice(0, 100),
        at: (new Date()).getTime()
      });
      saveState();
      closeAyahSheet();
      renderCurrentMushafPage();
      showToast("تمت إضافة العلامة المرجعية");
    }
  });

  ayahCopyBtn.addEventListener("click", function () {
    if (!pickedVerse) return;
    var sm = getSurahMeta(pickedVerse.surah);
    var formatted = "﴿" + pickedVerse.text + "﴾\n[سورة " + (sm ? sm.an : "") + ": " + fmtNum(pickedVerse.ayah) + " — برواية قالون عن نافع]";
    closeAyahSheet();
    copyTextFallback(formatted);
  });

  ayahShareBtn.addEventListener("click", function () {
    if (!pickedVerse) return;
    var sm = getSurahMeta(pickedVerse.surah);
    var formatted = "﴿" + pickedVerse.text + "﴾\n[سورة " + (sm ? sm.an : "") + ": " + fmtNum(pickedVerse.ayah) + " — برواية قالون عن نافع]";
    closeAyahSheet();
    if (bridgeShareText(formatted)) return;
    if (navigator.share) {
      navigator.share({ text: formatted }).catch(function () { copyTextFallback(formatted); });
      return;
    }
    copyTextFallback(formatted);
  });

  // Reader Bottom Bar & Audio Bar
  fsDown.addEventListener("click", function () {
    if (state.readingMode === "lines") {
      setReadingMode("flowing");
      setSize(Math.max(0, state.size - 1));
      showToast("تم التبديل للخط المرن لتغيير الحجم (يمكنك العودة لـ ١٥ سطراً من الإعدادات)");
      return;
    }
    setSize(state.size - 1);
  });
  fsUp.addEventListener("click", function () {
    if (state.readingMode === "lines") {
      setReadingMode("flowing");
      setSize(Math.min(FONT_SIZES.length - 1, Math.max(state.size, 3)));
      showToast("تم التبديل للخط المرن لتكبير الحجم (يمكنك العودة لـ ١٥ سطراً من الإعدادات)");
      return;
    }
    setSize(state.size + 1);
  });
  hlToggleBtn.addEventListener("click", function () {
    setHighlightAyah(!state.highlightAyah);
    showToast(state.highlightAyah ? "تم تشغيل تظليل الآية" : "تم إيقاف التظليل الأصفر (قراءة صافية)");
  });
  audioToggleBtn.addEventListener("click", toggleAudioBar);
  audioCloseBtn.addEventListener("click", stopAudio);
  audioPlayBtn.addEventListener("click", toggleAudioPlay);
  audioSpeedBtn.addEventListener("click", function () {
    audioSpeedIdx = (audioSpeedIdx + 1) % AUDIO_SPEEDS.length;
    var sp = AUDIO_SPEEDS[audioSpeedIdx];
    audioSpeedBtn.textContent = sp + "×";
    if (audioEl) audioEl.playbackRate = sp;
  });
  audioSeek.addEventListener("input", function () {
    if (audioEl && audioEl.duration && isFinite(audioEl.duration)) {
      audioEl.currentTime = (parseFloat(audioSeek.value) / 100) * audioEl.duration;
    }
  });
  themeCycleBtn.addEventListener("click", cycleTheme);
  readerSettingsBtn.addEventListener("click", openSettings);

  // Search Modal events
  closeSearchBtn.addEventListener("click", closeSearchModal);
  searchBackdrop.addEventListener("click", closeSearchModal);
  runSearchBtn.addEventListener("click", runGlobalSearch);
  globalSearchInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); runGlobalSearch(); }
  });
  searchScopeChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-scope"));
    if (btn) setSearchScope(btn.getAttribute("data-scope"));
  });
  cancelSearchBtn.addEventListener("click", function () {
    searchSeq++;
    searchingNow = false;
    cancelSearchBtn.hidden = true;
    searchStatus.textContent = "تم إيقاف البحث";
  });
  searchResults.addEventListener("click", function (e) {
    var item = walkUp(e.target, hasAttr("data-sr-page"));
    if (!item) return;
    var s = parseInt(item.getAttribute("data-sr-surah"), 10);
    var a = parseInt(item.getAttribute("data-sr-ayah"), 10) || 1;
    var p = parseInt(item.getAttribute("data-sr-page"), 10) || 1;
    var mode = item.getAttribute("data-sr-mode") || "mushaf";
    closeSearchModal();
    if (mode === "surah") {
      openSurah(s, false);
    } else {
      openMushafPage(p, { viewMode: "mushaf", surah: s, ayah: a, scrollAyah: true, persist: true });
    }
  });

  // Navigator & Dua Modals
  closeNavBtn.addEventListener("click", closeNavModal);
  navBackdrop.addEventListener("click", closeNavModal);
  navPageInput.addEventListener("input", function () { updateNavPreview(navPageInput.value); });
  navPageSlider.addEventListener("input", function () { updateNavPreview(navPageSlider.value); });
  navPageGoBtn.addEventListener("click", function () {
    var p = clampInt(navPageInput.value, 1, TOTAL_PAGES);
    closeNavModal();
    openMushafPage(p, { viewMode: "mushaf", persist: true });
  });
  navQuickPages.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-nav-go"));
    if (!btn) return;
    var p = parseInt(btn.getAttribute("data-nav-go"), 10);
    closeNavModal();
    openMushafPage(p, { viewMode: "mushaf", persist: true });
  });

  closeDuaBtn.addEventListener("click", closeDuaModal);
  duaBackdrop.addEventListener("click", closeDuaModal);

  // Settings Modal events
  closeSettingsBtn.addEventListener("click", closeSettings);
  settingsBackdrop.addEventListener("click", closeSettings);

  readingModeChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-mode"));
    if (btn) setReadingMode(btn.getAttribute("data-mode"));
  });
  highlightChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-hl"));
    if (btn) setHighlightAyah(btn.getAttribute("data-hl") === "on");
  });
  themeChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-theme"));
    if (btn) setTheme(btn.getAttribute("data-theme"));
  });
  numeralsChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-numerals"));
    if (btn) setNumerals(btn.getAttribute("data-numerals"));
  });
  uiScaleChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-uiscale"));
    if (btn) setUiScale(btn.getAttribute("data-uiscale"));
  });
  reciterChoices.addEventListener("click", function (e) {
    var btn = walkUp(e.target, hasAttr("data-reciter"));
    if (btn) setReciter(btn.getAttribute("data-reciter"));
  });

  exportBackupBtn.addEventListener("click", exportBackup);
  importBackupBtn.addEventListener("click", function () {
    if (importBackupFile) importBackupFile.click();
  });
  importBackupFile.addEventListener("change", function () {
    var file = importBackupFile.files && importBackupFile.files[0];
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      importBackupJson(String(fr.result || ""));
      importBackupFile.value = "";
    };
    fr.readAsText(file, "utf-8");
  });

  checkUpdateBtn.addEventListener("click", checkUpdate);
  downloadUpdateBtn.addEventListener("click", startDownloadUpdate);
  cancelUpdateBtn.addEventListener("click", cancelDownloadUpdate);

  // Keyboard navigation on desktop/web
  document.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : "";
    if (e.key === "Escape") {
      if (back()) e.preventDefault();
      return;
    }
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (!reader.hidden && ayahSheet.hidden && searchModal.hidden && navModal.hidden && settingsModal.hidden) {
      if (e.key === "ArrowLeft") { e.preventDefault(); flipNextPage(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); flipPrevPage(); }
    }
  });

  window.addEventListener("scroll", onReaderScroll, { passive: true });
  window.addEventListener("resize", function () {
    setTimeout(function () {
      fitLinesLayout();
      measureTops();
    }, 100);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      clearScrollTimer();
      if (!reader.hidden && userInteractedInReader && scrollDirty) commitVisibleProgress();
      else saveState();
      scrollDirty = false;
    }
  });

  window.addEventListener("pagehide", function () {
    clearScrollTimer();
    if (!reader.hidden && userInteractedInReader && scrollDirty) commitVisibleProgress();
    else saveState();
    scrollDirty = false;
  });

  function setStatePublic(patch) {
    if (!patch || typeof patch !== "object") return;
    if (patch.last && typeof patch.last === "object") {
      var ls = parseInt(patch.last.surah, 10) || 0;
      var la = parseInt(patch.last.ayah, 10) || 0;
      var lp = parseInt(patch.last.page, 10) || 0;
      var lsm = getSurahMeta(ls);
      if (lsm) {
        var safeA = clampInt(la || 1, 1, lsm.count);
        state.last = {
          surah: ls,
          ayah: safeA,
          page: clampInt(lp || lsm.pStart, 1, TOTAL_PAGES),
          viewMode: patch.last.viewMode === "mushaf" ? "mushaf" : "surah"
        };
        state.positions[String(ls)] = safeA;
      } else {
        state.last = { surah: 0, ayah: 0, page: 0, viewMode: "surah" };
      }
    }
    if (patch.positions) state.positions = sanitizePositions(patch.positions);
    if (Array.isArray(patch.favs)) state.favs = sanitizeFavs(patch.favs);
    if (Array.isArray(patch.bookmarks)) state.bookmarks = sanitizeBookmarks(patch.bookmarks);
    if (patch.khatmah) state.khatmah = sanitizeKhatmah(patch.khatmah);
    if (typeof patch.size === "number") setSize(patch.size);
    if (patch.theme) setTheme(patch.theme);
    if (patch.readingMode) setReadingMode(patch.readingMode);
    if (typeof patch.highlightAyah === "boolean") setHighlightAyah(patch.highlightAyah);
    if (patch.numerals) setNumerals(patch.numerals);
    if (patch.uiScale) setUiScale(patch.uiScale);
    if (patch.reciter) setReciter(patch.reciter);
    if (patch.tab) openTab(patch.tab);
    saveState();
    renderHomeAll();
  }

  // ===== Boot =====
  loadState();
  if (homeVersion) homeVersion.textContent = "النسخة " + APP_VERSION;
  renderReciterChoices();
  setSize(state.size);
  setTheme(state.theme);
  setHighlightAyah(state.highlightAyah);
  setUiScale(state.uiScale);
  syncSettingsChoices();
  openTab(state.tab);
  setJuzSubTab("juz");
  renderHomeAll();

  if (state.openView && state.openView.view === "reader" && (state.openView.page >= 1 || state.openView.surah >= 1)) {
    if (state.openView.viewMode === "mushaf") {
      openMushafPage(state.openView.page || 1, {
        viewMode: "mushaf",
        surah: state.openView.surah || 0,
        ayah: state.openView.ayah || 1,
        scrollAyah: state.openView.ayah > 1,
        persist: true
      });
    } else {
      openSurah(state.openView.surah || 1, {
        ayah: state.openView.ayah || 1,
        page: state.openView.page || 0,
        mode: "resume"
      });
    }
  } else {
    bridgeKeepScreenOn(false);
  }

  if (
    "serviceWorker" in navigator &&
    /^https?:$/.test(location.protocol) &&
    location.hostname !== "quran.local" &&
    !window.AndroidBridge
  ) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  window.App = {
    meta: META,
    config: CONFIG,
    openSurah: openSurah,
    openMushafPage: openMushafPage,
    openPage: goToPage,
    flipNextPage: flipNextPage,
    flipPrevPage: flipPrevPage,
    openTab: openTab,
    setJuzSubTab: setJuzSubTab,
    setTheme: setTheme,
    setSize: setSize,
    setReadingMode: setReadingMode,
    setHighlightAyah: setHighlightAyah,
    setNumerals: setNumerals,
    setUiScale: setUiScale,
    setReciter: setReciter,
    setFocusMode: setFocusMode,
    toggleFav: toggleFavAndRefresh,
    togglePageRead: togglePageRead,
    openSearch: openSearchModal,
    closeSearch: closeSearchModal,
    runGlobalSearch: runGlobalSearch,
    openNav: openNavModal,
    openDua: openDuaModal,
    openSettings: openSettings,
    closeSettings: closeSettings,
    exportBackup: exportBackup,
    importBackupJson: importBackupJson,
    checkUpdate: checkUpdate,
    startDownloadUpdate: startDownloadUpdate,
    cancelDownloadUpdate: cancelDownloadUpdate,
    loadChunk: loadChunk,
    getPageChunk: getPageChunk,
    getPageInfo: getPageInfo,
    normalizeArabic: normalizeArabicTight,
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    setState: setStatePublic,
    fmtNum: fmtNum,
    back: back
  };
})();
