# مصحف قالون · القرآن الكريم برواية قالون عن نافع (v3.0.0)

A complete, offline-first **Qaloon 'an Nafi' (رواية قالون عن نافع — العد المدني الأخير)** Quran Mushaf application for Android (APK) and Web (PWA), designed for everyday users with optional large-UI accessibility mode.

## What's New in v3.0.0

- **100% Authentic Qaloon 604-Page Mushaf (`رواية قالون عن نافع`)**:
  - Built directly from official **KFGQPC Uthmanic Qaloon** data (**6,214 ayahs**, **604 authentic pages**, **30 Juz**, **60 Hizb**, **11 Maliki/Qaloon Sajdahs**, and exact **15-line** printed breaks) with the bundled official **`qaloon.10.woff2`** font.
  - **Honest Partial Surah Pages**: When opening a Surah whose first, last, or only page shares a Mushaf page with another surah (e.g., Al-Kahf on p. 293, Al-Mulk on p. 564, Al-Ikhlas on p. 604), the reader shows **only that Surah's authentic portion of that page** (with exact line-range info and an optional one-tap button to view the complete Mushaf page).
  - **Exact Split-Page Verses**: Correctly splits the 4 Qaloon verses that span two Mushaf pages (`4:44`, `20:86`, `24:36`, `24:42`) at the exact printed word boundary.
  - **Full 604-Page Mushaf Mode**: Flip continuously from page 1 to 604 with ornate Surah header banners, swipe gestures, keyboard arrows, and quick page/Juz/Hizb navigation.
- **3 Reading Layouts**:
  - **مصحف متصل** (Justified Qaloon Mushaf with adjustable font size `18px–52px`)
  - **١٥ سطراً — كالمطبوع** (Exact 15-line printed Qaloon Mushaf layout with automatic line fitting)
  - **آية بآية** (Verse-by-verse cards grouped by authentic Mushaf page)
- **Clean Reading — Toggleable Verse Highlight**:
  - Dedicated **«تظليل الآية أثناء القراءة»** toggle in both the Reader toolbar and Settings (OFF by default for pure distraction-free reading without yellow highlighting; turn ON anytime).
- **Everyday User Features**:
  - **Full-Text Offline Search**: Search Surahs and all 6,214 Qaloon verses completely offline with smart Arabic normalization (ignoring tashkeel, hamzas, and Qaloon marks).
  - **Multi-Bookmarks & Verse Actions**: Tap any ayah to save position, add/remove named bookmarks with notes, copy, or share via Android Share / Web Share.
  - **Khatmah & Daily Wird Tracker**: Track pages read out of 604, daily reading goal, streak counter, and built-in **دعاء ختم القرآن الكريم**.
  - **Complete Qaloon Navigation**: 114 Surahs (with Meccan/Medinan filter & live search), 30 Juz, 60 Hizb, Direct Page Jump (1–604), and all 11 Qaloon Sajdahs.
  - **On-Demand Qaloon Audio Recitation**: Optional online streaming of verified Qaloon reciters (Al-Husary, Al-Hudhaify, Al-Dokali, Al-Tarabulsi) with playback speed and scrubber.
  - **4 Themes + Comfort UI Scale**: Cream (`ورقي`), Warm Sepia (`بني دافئ`), Night (`ليلي`), and High Contrast (`واضح`), plus optional **Large UI Mode** (`مكبّر`) for seniors.
  - **Backup & Restore + Background Android Updates**: Export/import JSON backups of bookmarks, Khatmah, and settings; native Android `DownloadManager` background APK updates with notifications, concurrency locking, and instant Cancel.

## Android APK & CI (GitHub Actions)

Every push to `main` runs `.github/workflows/build.yml`: `npm test` → **build APK** (`gradle -p android -q assembleRelease`) → deploy GitHub Pages. Every `v*` tag attaches `mushaf-qaloon-vX.Y.Z.apk` to a GitHub Release.

Supports Android 5.0+ (`minSdk 21`, `compileSdk 34`, `targetSdk 34`) with pure Android framework (`MainActivity.java`, zero AndroidX dependencies), virtual HTTPS origin (`https://quran.local/`), and strict ES5 / legacy-fallback CSS compatibility.

## Develop & Test

```bash
npm install
npm run build   # rebuild data/meta.js & data/c1.js..c6.js offline from qaloon-source.json (add --fetch to refresh upstream)
npm test        # run full jsdom, Qaloon data, partial-page, UI, ES5/CSS compat, and Android/CI verification suite
```
