// Verse-by-verse recordings served by islamic.network (api.alquran.cloud), and one file per surah from mp3quran.net.
// Terms: personal and educational use; each recording stays its reciter's property. See docs/DROITS.md.
// `kbps` lists the qualities to try first; the player falls back to the others.
// Check every entry with: npm run check:audio
export const AUDIO_BASE = 'https://cdn.islamic.network/quran/audio';
const SURAHS = 'https://cdn.mp3quran.net/audio';
export const BITRATES = [128, 64, 192, 48, 40, 32];

// One recording of each, murattal, Hafs ‘an ‘Asim (on mp3quran.net the r1, r2… of a reciter are not all of that reading). Most have one file per surah: no gap between the verses, and clear terms of use.
// Verse by verse, those whose full surahs are of poorer sound (64 or 32 kbps instead of 128 or 192), or, for Ayman Suwayd,
// have a variable bitrate: a verse cannot be found precisely in them. Compared in December 2026.
export const RECITERS = [
  { id: 'mp3q.alafasy', name: 'Mishary Rashid Alafasy', ar: 'مشاري العفاسي', surahServer: `${SURAHS}/mishary-alafasy/r1/`, kbps: [128] },
  { id: 'mp3q.husary', name: 'Mahmoud Khalil Al-Husary', ar: 'محمود خليل الحصري', surahServer: `${SURAHS}/mahmoud-husary/r1/`, kbps: [128] },
  { id: 'mp3q.minshawi', name: 'Muhammad Siddiq Al-Minshawi', ar: 'محمد صديق المنشاوي', surahServer: `${SURAHS}/muhammad-minshawi/r1/`, kbps: [128] },
  { id: 'ar.abdulbasitmurattal', name: 'Abdul Basit Abdus-Samad', ar: 'عبد الباسط عبد الصمد', kbps: [192, 64] },
  { id: 'mp3q.sudais', name: 'Abdurrahman As-Sudais', ar: 'عبدالرحمن السديس', surahServer: `${SURAHS}/abdulrahman-sudais/r1/`, kbps: [128] },
  { id: 'mp3q.shuraym', name: 'Saud Ash-Shuraim', ar: 'سعود الشريم', surahServer: `${SURAHS}/saud-shuraim/r1/`, kbps: [128] },
  { id: 'ar.mahermuaiqly', name: 'Maher Al-Muaiqly', ar: 'ماهر المعيقلي', kbps: [128] },
  { id: 'mp3q.yasseraldosari', name: 'Yasser Al-Dosari', ar: 'ياسر الدوسري', surahServer: `${SURAHS}/yasser-dosari/r1/`, kbps: [128] },
  { id: 'mp3q.qatami', name: 'Nasser Al-Qatami', ar: 'ناصر القطامي', surahServer: `${SURAHS}/nasser-qatami/r1/`, kbps: [128] },
  { id: 'mp3q.ajmi', name: 'Ahmed Al-Ajmi', ar: 'أحمد العجمي', surahServer: `${SURAHS}/ahmad-ajmi/r1/`, kbps: [160] },
  { id: 'mp3q.abkar', name: 'Idris Abkar', ar: 'إدريس أبكر', surahServer: `${SURAHS}/idrees-abkar/r1/`, kbps: [128] },
  { id: 'mp3q.abbad', name: 'Fares Abbad', ar: 'فارس عباد', surahServer: `${SURAHS}/fares-abbad/r1/`, kbps: [128] },
  { id: 'mp3q.jalil', name: 'Khalid Al-Jalil', ar: 'خالد الجليل', surahServer: `${SURAHS}/khalid-jalil/r1/`, kbps: [192] },
  { id: 'mp3q.baleela', name: 'Bandar Baleela', ar: 'بندر بليلة', surahServer: `${SURAHS}/bandar-baleela/r1/`, kbps: [128] },
  { id: 'mp3q.kurdi', name: 'Raad Al-Kurdi', ar: 'رعد الكردي', surahServer: `${SURAHS}/raad-kurdi/r1/`, kbps: [128] },
  { id: 'ar.hudhaify', name: 'Ali Al-Hudhaify', ar: 'علي الحذيفي', kbps: [128] },
  { id: 'mp3q.shatri', name: 'Abu Bakr Ash-Shatri', ar: 'أبو بكر الشاطري', surahServer: `${SURAHS}/abubakr-shatri/r1/`, kbps: [128] },
  { id: 'mp3q.ayyub', name: 'Muhammad Ayyub', ar: 'محمد أيوب', surahServer: `${SURAHS}/muhammad-ayyub/r1/`, kbps: [96] },
  { id: 'mp3q.jibreel', name: 'Muhammad Jibreel', ar: 'محمد جبريل', surahServer: `${SURAHS}/muhammad-jibreel/r1/`, kbps: [128] },
  { id: 'mp3q.basfar', name: 'Abdullah Basfar', ar: 'عبد الله بصفر', surahServer: `${SURAHS}/abdullah-basfar/r1/`, kbps: [128] },
  { id: 'mp3q.rifai', name: 'Hani Ar-Rifai', ar: 'هاني الرفاعي', surahServer: `${SURAHS}/hani-rifai/r1/`, kbps: [128] },
  { id: 'mp3q.bukhatir', name: 'Salah Bukhatir', ar: 'صلاح بوخاطر', surahServer: `${SURAHS}/salah-bukhatir/r1/`, kbps: [128] },
  { id: 'mp3q.banna', name: 'Mahmoud Ali Al-Banna', ar: 'محمود علي البنا', surahServer: `${SURAHS}/mahmoud-banna/r1/`, kbps: [128] },
  { id: 'mp3q.ismail', name: 'Mustafa Ismail', ar: 'مصطفى إسماعيل', surahServer: `${SURAHS}/mustafa-ismail/r1/`, kbps: [128] },
  { id: 'mp3q.sufi', name: 'Abdul Rashid Sufi', ar: 'عبد الرشيد صوفي', surahServer: `${SURAHS}/abdulrasheed-sufi/r3/`, kbps: [128] },
  { id: 'mp3q.adelrayyan', name: 'Adel Rayyan', ar: 'عادل ريان', surahServer: `${SURAHS}/adel-rayyan/r1/`, kbps: [128] },
  { id: 'mp3q.haithamaldukhain', name: 'Haitham Al-Dukhin', ar: 'هيثم الدخين', surahServer: `${SURAHS}/haitham-dukhain/r1/`, kbps: [128] },
  {
    id: 'mp3q.hazzaalbalushi', name: 'Hazza Al-Balushi', ar: 'هزاع البلوشي', surahServer: `${SURAHS}/hazza-balushi/r1/`, kbps: [128],
    surahs: [1, 6, 8, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 25, 29, 30, 31, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 49, 50, 51, 52, 53, 54, 55, 56, 57, 61, 63, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114],
  },
  { id: 'ar.aymanswoaid', name: 'Ayman Suwayd', ar: 'أيمن سويد', kbps: [64], teaching: true },
];

// Until December 2026 these were served verse by verse, from other servers and under other names; two of them had a second
// recording, mujawwad.
export const RENAMED = {
  'everyayah.yasseraldossary': 'mp3q.yasseraldosari', 'ar.alafasy': 'mp3q.alafasy', 'ar.husary': 'mp3q.husary', 'ar.husarymujawwad': 'mp3q.husary',
  'ar.minshawi': 'mp3q.minshawi', 'ar.minshawimujawwad': 'mp3q.minshawi', 'ar.abdurrahmaansudais': 'mp3q.sudais', 'ar.saoodshuraym': 'mp3q.shuraym',
  'ar.shaatree': 'mp3q.shatri', 'ar.ahmedajamy': 'mp3q.ajmi', 'ar.muhammadayyoub': 'mp3q.ayyub', 'ar.muhammadjibreel': 'mp3q.jibreel',
  'ar.abdullahbasfar': 'mp3q.basfar', 'ar.hanirifai': 'mp3q.rifai',
};

const pad3 = n => String(n).padStart(3, '0');
export const audioUrl = (id, kbps, verse) => `${AUDIO_BASE}/${kbps}/${id}/${verse}.mp3`; // verse: 1 to 6236
export const reciterUrl = (r, kbps, verse, s) => r.surahServer
  ? `${r.surahServer}${pad3(s)}.mp3`
  : audioUrl(r.id, kbps, verse);
