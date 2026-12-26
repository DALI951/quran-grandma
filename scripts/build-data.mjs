// Builds authentic Qaloon 'an Nafi' (رواية قالون عن نافع — العد المدني الأخير)
// 604-page Mushaf data: data/meta.js and data/c1.js..data/c6.js.
// Offline-first from qaloon-source.json; pass --fetch to refresh from official KFGQPC mirrors.
// Usage: node scripts/build-data.mjs [--fetch] [--scratch <dir>]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const KFGQPC_V10_URL =
  'https://raw.githubusercontent.com/thetruetruth/quran-data-kfgqpc/main/qaloon/data/QaloonData_v10.json';
const QURAN_WS_QALUN_URL =
  'https://raw.githubusercontent.com/quran-ws/quran-text/main/data/mushaf/qalun.json';

const SOURCE_OUT = new URL('../qaloon-source.json', import.meta.url);
const DATA_DIR = new URL('../data/', import.meta.url);
const META_OUT = new URL('../data/meta.js', import.meta.url);
const chunkOutUrl = (c) => new URL(`../data/c${c}.js`, import.meta.url);

// Canonical Arabic surah names preserving proper hamzas (أ إ آ) and hamzat wasl (82, 84)
const CANONICAL_SURAH_NAMES = [
  'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال',
  'التوبة', 'يونس', 'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل',
  'الإسراء', 'الكهف', 'مريم', 'طه', 'الأنبياء', 'الحج', 'المؤمنون', 'النور',
  'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم', 'لقمان', 'السجدة',
  'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر',
  'فصلت', 'الشورى', 'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح',
  'الحجرات', 'ق', 'الذاريات', 'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة',
  'الحديد', 'المجادلة', 'الحشر', 'الممتحنة', 'الصف', 'الجمعة', 'المنافقون', 'التغابن',
  'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح', 'الجن',
  'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس',
  'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية',
  'الفجر', 'البلد', 'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق',
  'القدر', 'البينة', 'الزلزلة', 'العاديات', 'القارعة', 'التكاثر', 'العصر', 'الهمزة',
  'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر', 'المسد', 'الإخلاص',
  'الفلق', 'الناس'
];

// Famous Juz labels for quick recognition
const JUZ_LABELS = {
  1: 'الفاتحة والبقرة',
  28: 'قد سمع',
  29: 'تبارك',
  30: 'عمّ',
};

// Authentic Qaloon Basmala (from KFGQPC Qaloon v10 — 27:30)
const QALOON_BASMALA = 'بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ';

// Two ayahs where KFGQPC v3 joins token 0+1 relative to v10 spacing before an internal line break
const WORD_OFFSET_FIX = {
  '7:97': 1,
  '15:7': 1,
};

// Balanced 6-chunk page mapping covering all 604 Qaloon Mushaf pages:
// c1: 1..100, c2: 101..200, c3: 201..300, c4: 301..400, c5: 401..500, c6: 501..604
function getPageChunk(pageNum) {
  if (pageNum <= 100) return 1;
  if (pageNum <= 200) return 2;
  if (pageNum <= 300) return 3;
  if (pageNum <= 400) return 4;
  if (pageNum <= 500) return 5;
  return 6;
}

function toSafeJson(obj) {
  return JSON.stringify(obj)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function tokenizeV10(text) {
  const parts = text.replace(/\u06DE\u00A0/g, '\u06DE\u0001').split(/\s+/).filter(Boolean);
  return parts.map((t) => t.replace(/\u06DE\u0001/g, '\u06DE\u00A0'));
}

function wordToAyahIdx(q, w) {
  for (let s = 0; s < 114; s++) {
    const ss = q.surah_starts[s];
    const fa = q.ayah_starts[q.surahs[s].first_ayah];
    if (w >= ss && w < fa) return q.surahs[s].first_ayah;
  }
  let lo = 0;
  let hi = q.ayah_starts.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (q.ayah_starts[mid] <= w) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

async function fetchJson(url) {
  console.log('fetching ' + url + ' …');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed (${res.status}): ${url}`);
  return res.json();
}

function buildSourceFromUpstream(v10, q) {
  if (!Array.isArray(v10) || v10.length !== 6214) {
    throw new Error('Expected 6214 rows in KFGQPC Qaloon v10, got ' + (v10 ? v10.length : 0));
  }
  if (!q || !Array.isArray(q.words) || !Array.isArray(q.page_starts) || q.page_starts.length !== 604) {
    throw new Error('Invalid quran-ws qalun.json structure');
  }

  const lineStartSet = new Set(q.line_starts);
  const pageStartSet = new Set(q.page_starts);

  // Build pages 1..604
  const pages = {};
  for (let p = 1; p <= 604; p++) pages[String(p)] = [];

  const surahStats = Array.from({ length: 114 }, (_, idx) => ({
    n: idx + 1,
    an: CANONICAL_SURAH_NAMES[idx],
    count: 0,
    bsl: idx + 1 !== 9, // In Qaloon, Surah 1 (Al-Fatihah) ALSO prints Basmala above Ayah 1; only Surah 9 omits it
    rev: q.surahs[idx].revelation === 'madani' ? 'd' : 'm',
    juz: 0,
    pStart: 999,
    pEnd: 0,
  }));

  const juzMap = new Map();
  const sajdahs = [];

  for (let a = 0; a < 6214; a++) {
    const row = v10[a];
    const sNum = row.sura_no;
    const aNum = row.aya_no;
    const key = `${sNum}:${aNum}`;
    const sm = surahStats[sNum - 1];
    sm.count++;

    const rawText = row.aya_text.replace(/^\uFEFF/, '').replace(/\u00A0[\u0660-\u0669]+$/, '').trim();
    const pageParts = String(row.page).split(/[-–]/).map((x) => Number(x.trim()));
    const firstPage = pageParts[0];
    const lastPage = pageParts[pageParts.length - 1];

    if (sm.juz === 0) sm.juz = row.jozz;
    if (firstPage < sm.pStart) sm.pStart = firstPage;
    if (lastPage > sm.pEnd) sm.pEnd = lastPage;

    if (!juzMap.has(row.jozz)) {
      juzMap.set(row.jozz, {
        j: row.jozz,
        surah: sNum,
        ayah: aNum,
        page: firstPage,
        label: JUZ_LABELS[row.jozz] || '',
      });
    }

    const hasSajdah = rawText.indexOf('\u06E9') !== -1;
    if (hasSajdah) {
      sajdahs.push({ surah: sNum, ayah: aNum, page: lastPage });
    }

    // Compute exact line breaks using q.line_starts
    const wsStart = q.ayah_starts[a];
    let wsEnd = a + 1 < 6214 ? q.ayah_starts[a + 1] : q.words.length;
    if (a + 1 < 6214 && v10[a + 1].sura_no !== sNum) {
      wsEnd = q.surah_starts[sNum]; // surah_starts is 0-indexed so sNum === next surah index
    }
    const offset = WORD_OFFSET_FIX[key] || 0;

    if (pageParts.length === 2) {
      // Split-page verse (exact 4 verses: 4:44, 20:86, 24:36, 24:42)
      const splitParts = rawText.split('  ');
      if (splitParts.length !== 2) {
        throw new Error(`Expected double-space split in ${key}`);
      }
      const p1Toks = tokenizeV10(splitParts[0]);
      const p2Toks = tokenizeV10(splitParts[1]);

      let p1Out = '';
      for (let i = 0; i < p1Toks.length; i++) {
        if (i > 0) {
          const w = wsStart + i - offset;
          p1Out += i > offset && lineStartSet.has(w) ? '\n' : ' ';
        }
        p1Out += p1Toks[i];
      }

      let p2Out = '';
      for (let i = 0; i < p2Toks.length; i++) {
        if (i > 0) {
          const w = wsStart + p1Toks.length + i - offset;
          p2Out += lineStartSet.has(w) ? '\n' : ' ';
        }
        p2Out += p2Toks[i];
      }

      const p1Lines = p1Out.split('\n').length;
      const p2Lines = p2Out.split('\n').length;
      const p1Flag = 1; // continues on next page
      const p2Flag = 2 | (hasSajdah ? 4 : 0); // continued from previous page

      pages[String(firstPage)].push([sNum, aNum, p1Out, row.line_start, row.line_start + p1Lines - 1, p1Flag]);
      pages[String(lastPage)].push([sNum, aNum, p2Out, 1, p2Lines, p2Flag]);
    } else {
      const toks = tokenizeV10(rawText);
      let out = '';
      for (let i = 0; i < toks.length; i++) {
        if (i > 0) {
          const w = wsStart + i - offset;
          if (i > offset && lineStartSet.has(w) && !pageStartSet.has(w)) {
            out += '\n';
          } else {
            out += ' ';
          }
        }
        out += toks[i];
      }
      const flags = hasSajdah ? 4 : 0;
      const tuple = [sNum, aNum, out, row.line_start, row.line_end];
      if (flags) tuple.push(flags);
      pages[String(firstPage)].push(tuple);
    }
  }

  // Build 30 Juz list sorted
  const juz = Array.from(juzMap.values()).sort((a, b) => a.j - b.j);

  // Build 60 Hizb list from q.hizb_starts
  const hizb = q.hizb_starts.map((w, idx) => {
    const aIdx = wordToAyahIdx(q, w);
    const row = v10[aIdx];
    const p = Number(String(row.page).split(/[-–]/)[0]);
    return {
      h: idx + 1,
      juz: Math.floor(idx / 2) + 1,
      surah: row.sura_no,
      ayah: row.aya_no,
      page: p,
    };
  });

  // Build compact per-page metadata array (index 0 => page 1 .. index 603 => page 604)
  // Each item: [juz, hizb, firstSurah, lastSurah]
  const pageMeta = [];
  for (let p = 1; p <= 604; p++) {
    const entries = pages[String(p)];
    const firstS = entries[0][0];
    const firstA = entries[0][1];
    const lastS = entries[entries.length - 1][0];
    // Find juz & hizb covering this page's first verse
    let pJuz = 1;
    for (const jz of juz) {
      if (jz.page < p || (jz.page === p && (jz.surah < firstS || (jz.surah === firstS && jz.ayah <= firstA)))) {
        pJuz = jz.j;
      }
    }
    let pHizb = 1;
    for (const hz of hizb) {
      if (hz.page < p || (hz.page === p && (hz.surah < firstS || (hz.surah === firstS && hz.ayah <= firstA)))) {
        pHizb = hz.h;
      }
    }
    pageMeta.push([pJuz, pHizb, firstS, lastS]);
  }

  return {
    riwaya: 'قالون عن نافع',
    counting: 'المدني الأخير',
    totalPages: 604,
    totalAyahs: 6214,
    basmala: QALOON_BASMALA,
    surahs: surahStats,
    juz,
    hizb,
    sajdahs,
    pageMeta,
    pages,
  };
}

// Parse CLI args
const args = process.argv.slice(2);
const forceFetch = args.includes('--fetch');
const scratchIdx = args.indexOf('--scratch');
const scratchDir = scratchIdx !== -1 ? args[scratchIdx + 1] : null;

let source;
if (forceFetch) {
  const [v10, q] = await Promise.all([fetchJson(KFGQPC_V10_URL), fetchJson(QURAN_WS_QALUN_URL)]);
  source = buildSourceFromUpstream(v10, q);
  writeFileSync(SOURCE_OUT, JSON.stringify(source), 'utf8');
  console.log('wrote offline source qaloon-source.json');
} else if (scratchDir) {
  console.log('building from local scratch directory: ' + scratchDir);
  const v10 = JSON.parse(readFileSync(path.join(scratchDir, 'QaloonData_v10.json'), 'utf8'));
  const q = JSON.parse(readFileSync(path.join(scratchDir, 'qalun-ws.json'), 'utf8'));
  source = buildSourceFromUpstream(v10, q);
  writeFileSync(SOURCE_OUT, JSON.stringify(source), 'utf8');
  console.log('wrote offline source qaloon-source.json');
} else if (existsSync(SOURCE_OUT)) {
  console.log('reading offline source qaloon-source.json …');
  source = JSON.parse(readFileSync(SOURCE_OUT, 'utf8'));
} else {
  throw new Error('qaloon-source.json not found — run with --fetch to download official KFGQPC Qaloon data');
}

// Partition 604 pages into 6 balanced chunks
const chunks = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: {} };
for (let p = 1; p <= 604; p++) {
  const c = getPageChunk(p);
  chunks[c][String(p)] = source.pages[String(p)];
}

const meta = {
  riwaya: source.riwaya,
  counting: source.counting,
  totalPages: source.totalPages,
  totalAyahs: source.totalAyahs,
  basmala: source.basmala,
  surahs: source.surahs,
  juz: source.juz,
  hizb: source.hizb,
  sajdahs: source.sajdahs,
  pageMeta: source.pageMeta,
};

mkdirSync(DATA_DIR, { recursive: true });

const metaJs =
  '// auto-generated by scripts/build-data.mjs (Qaloon 604-page Mushaf) — do not edit by hand\n' +
  'window.QURAN_META = ' + toSafeJson(meta) + ';\n';
writeFileSync(META_OUT, metaJs, 'utf8');

const chunkSizes = {};
for (let c = 1; c <= 6; c++) {
  const chunkJs =
    '// auto-generated by scripts/build-data.mjs (Qaloon 604-page Mushaf) — do not edit by hand\n' +
    'window.__Q_CHUNK(' + c + ', ' + toSafeJson(chunks[c]) + ');\n';
  writeFileSync(chunkOutUrl(c), chunkJs, 'utf8');
  chunkSizes[c] = Buffer.byteLength(chunkJs, 'utf8');
}

// Strict self-verification in an isolated VM sandbox
function assert(cond, msg) {
  if (!cond) throw new Error('Assertion failed: ' + msg);
}

const verifySandbox = {
  window: {
    QURAN_CHUNKS: {},
    __Q_CHUNK(id, obj) {
      this.QURAN_CHUNKS[id] = obj;
    },
  },
};
verifySandbox.window.__Q_CHUNK = verifySandbox.window.__Q_CHUNK.bind(verifySandbox.window);

vm.runInNewContext(readFileSync(META_OUT, 'utf8'), verifySandbox);
for (let c = 1; c <= 6; c++) {
  vm.runInNewContext(readFileSync(chunkOutUrl(c), 'utf8'), verifySandbox);
}

const m = verifySandbox.window.QURAN_META;
const ch = verifySandbox.window.QURAN_CHUNKS;

assert(m.surahs.length === 114, '114 surahs');
assert(m.juz.length === 30, '30 juz');
assert(m.hizb.length === 60, '60 hizb');
assert(m.sajdahs.length === 11, '11 Qaloon/Maliki sajdahs');
assert(m.pageMeta.length === 604, '604 pageMeta entries');

let totalUniqueAyahs = 0;
let splitPart1 = 0;
let splitPart2 = 0;
const surahCountsSeen = {};
for (let p = 1; p <= 604; p++) {
  const c = getPageChunk(p);
  const rows = ch[c][String(p)];
  assert(Array.isArray(rows) && rows.length > 0, `page ${p} non-empty`);
  for (const row of rows) {
    const [sNum, aNum, txt, ls, le, flags = 0] = row;
    assert(sNum >= 1 && sNum <= 114, `valid surah on p${p}`);
    assert(aNum >= 1, `valid ayah on p${p}`);
    assert(typeof txt === 'string' && txt.length > 0, `non-empty text on p${p} ${sNum}:${aNum}`);
    assert(ls >= 1 && ls <= 15 && le >= ls && le <= 15, `valid line range L${ls}-${le} on p${p} ${sNum}:${aNum}`);
    assert(txt.split('\n').length === le - ls + 1, `exact line count on p${p} ${sNum}:${aNum}`);
    if (flags & 1) {
      splitPart1++;
    } else {
      if (flags & 2) splitPart2++;
      totalUniqueAyahs++;
      surahCountsSeen[sNum] = (surahCountsSeen[sNum] || 0) + 1;
    }
  }
}

assert(splitPart1 === 4 && splitPart2 === 4, `4 split-page verses verified (${splitPart1}/${splitPart2})`);
assert(totalUniqueAyahs === 6214, `total Qaloon ayahs === 6214 (got ${totalUniqueAyahs})`);
for (const sm of m.surahs) {
  assert(surahCountsSeen[sm.n] === sm.count, `surah ${sm.n} count ${surahCountsSeen[sm.n]} === ${sm.count}`);
}
assert(m.surahs[0].bsl === true && m.surahs[0].count === 7, 'Surah 1 Qaloon: bsl=true, 7 ayahs');
assert(m.surahs[1].bsl === true && m.surahs[1].count === 285, 'Surah 2 Qaloon: bsl=true, 285 ayahs');
assert(m.surahs[8].bsl === false, 'Surah 9: bsl=false');
assert(m.surahs[17].pStart === 293 && m.surahs[17].pEnd === 304, 'Surah 18 (Kahf): p293..p304');
assert(m.surahs[66].pStart === 562 && m.surahs[66].pEnd === 564, 'Surah 67 (Mulk): p562..p564');
assert(m.surahs[111].pStart === 604 && m.surahs[111].pEnd === 604, 'Surah 112 (Ikhlas): p604');

const metaBytes = Buffer.byteLength(metaJs, 'utf8');
console.log(`Built Qaloon Mushaf: 114 surahs, ${totalUniqueAyahs} ayahs, 604 pages, 30 juz, 60 hizb, 11 sajdahs`);
console.log(`data/meta.js: ${(metaBytes / 1024).toFixed(1)} KB`);
let totalChunkBytes = 0;
for (let c = 1; c <= 6; c++) {
  totalChunkBytes += chunkSizes[c];
  console.log(`data/c${c}.js: ${(chunkSizes[c] / 1024).toFixed(1)} KB`);
}
console.log(`Total chunks: ${(totalChunkBytes / 1024).toFixed(1)} KB`);
