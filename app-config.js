// App configuration for مصحف قالون v3.0.0 (strict ES5 for old Android WebViews)
window.QURAN_CONFIG = {
  version: "3.0.0",
  versionCode: 5,
  repo: "DALI951/quran-grandma",
  storageKey: "quran-qaloon:v3",
  backupStorageKey: "quran-qaloon:backup",
  legacyStorageKeys: ["quran-grandma:v2", "quran-grandma:v1"],
  totalPages: 604,
  defaultFavs: [1, 18, 36, 55, 56, 67],
  specialShortcuts: [
    {
      id: "kursi",
      title: "آية الكرسي",
      subtitle: "سورة البقرة · الآية ٢٥٣–٢٥٤ · ص ٤٢",
      surah: 2,
      ayah: 253,
      page: 42,
      viewMode: "surah"
    },
    {
      id: "baqarah-end",
      title: "خواتيم سورة البقرة",
      subtitle: "سورة البقرة · الآية ٢٨٤–٢٨٥ · ص ٤٩",
      surah: 2,
      ayah: 284,
      page: 49,
      viewMode: "surah"
    },
    {
      id: "muawwidhat",
      title: "الإخلاص والمعوذات",
      subtitle: "المصحف الكامل · صفحة ٦٠٤",
      surah: 112,
      ayah: 1,
      page: 604,
      viewMode: "mushaf"
    }
  ],
  surahRanges: [
    { label: "١ – ٣٠", from: 1, to: 30 },
    { label: "٣١ – ٦٠", from: 31, to: 60 },
    { label: "٦١ – ٩٠", from: 61, to: 90 },
    { label: "٩١ – ١١٤", sub: "قصار السور", from: 91, to: 114 }
  ],
  tabs: [
    { id: "favs", label: "الرئيسية" },
    { id: "surahs", label: "السور" },
    { id: "juz", label: "الأجزاء" },
    { id: "bookmarks", label: "العلامات" }
  ],
  fontSizes: [18, 22, 26, 30, 36, 44, 52],
  defaultSizeIdx: 2,
  themes: ["cream", "sepia", "night", "contrast"],
  readingModes: ["flowing", "lines", "verse"],
  reciters: [
    {
      id: "husary",
      name: "محمود خليل الحصري",
      note: "رواية قالون عن نافع",
      base: "https://cdn.mp3quran.net/audio/mahmoud-husary/r5/"
    },
    {
      id: "hudhaifi",
      name: "علي بن عبد الرحمن الحذيفي",
      note: "رواية قالون عن نافع",
      base: "https://cdn.mp3quran.net/audio/ali-hudhaifi/r2/"
    },
    {
      id: "dokali",
      name: "الدوكالي محمد العالم",
      note: "رواية قالون عن نافع",
      base: "https://cdn.mp3quran.net/audio/dokali-alim/r1/"
    },
    {
      id: "tarabulsi",
      name: "أحمد الطرابلسي",
      note: "رواية قالون عن نافع",
      base: "https://cdn.mp3quran.net/audio/ahmad-tarabulsi/r1/"
    }
  ],
  khatmDua: [
    "اللَّهُمَّ ارْحَمْنَا بِالْقُرْآنِ، وَاجْعَلْهُ لَنَا إِمَاماً وَنُوراً وَهُدًى وَرَحْمَةً.",
    "اللَّهُمَّ ذَكِّرْنَا مِنْهُ مَا نُسِّينَا، وَعَلِّمْنَا مِنْهُ مَا جَهِلْنَا، وَارْزُقْنَا تِلَاوَتَهُ آنَاءَ اللَّيْلِ وَأَطْرَافَ النَّهَارِ، وَاجْعَلْهُ لَنَا حُجَّةً يَا رَبَّ الْعَالَمِينَ.",
    "اللَّهُمَّ أَصْلِحْ لَنَا دِينَنَا الَّذِي هُوَ عِصْمَةُ أَمْرِنَا، وَأَصْلِحْ لَنَا دُنْيَانَا الَّتِي فِيهَا مَعَاشُنَا، وَأَصْلِحْ لَنَا آخِرَتَنَا الَّتِي إِلَيْهَا مَعَادُنَا، وَاجْعَلِ الْحَيَاةَ زِيَادَةً لَنَا فِي كُلِّ خَيْرٍ، وَاجْعَلِ الْمَوْتَ رَاحَةً لَنَا مِنْ كُلِّ شَرٍّ.",
    "اللَّهُمَّ اجْعَلْ خَيْرَ أَعْمَارِنَا آخِرَهَا، وَخَيْرَ أَعْمَالِنَا خَوَاتِمَهَا، وَخَيْرَ أَيَّامِنَا يَوْمَ نَلْقَاكَ فِيهِ.",
    "اللَّهُمَّ إِنَّا نَسْأَلُكَ عِيشَةً هَنِيَّةً، وَمِيتَةً سَوِيَّةً، وَمَرَدّاً غَيْرَ مُخْزٍ وَلَا فَاضِحٍ.",
    "اللَّهُمَّ اغْفِرْ لَنَا وَلِوَالِدِينَا وَلِجَمِيعِ الْمُسْلِمِينَ وَالْمُسْلِمَاتِ، وَصَلِّ اللَّهُمَّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ."
  ]
};
