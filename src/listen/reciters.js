// Verse-by-verse recordings served by islamic.network (api.alquran.cloud), and one file per surah from mp3quran.net.
// Terms: personal and educational use; each recording stays its reciter's property. See docs/DROITS.md.
// `kbps` lists the qualities to try first; the player falls back to the others.
// Check every entry with: npm run check:audio
export const AUDIO_BASE = 'https://cdn.islamic.network/quran/audio';
export const BITRATES = [128, 64, 192, 48, 40, 32];

export const RECITERS = [
  { id: 'ar.alafasy', name: 'Mishary Rashid Alafasy', ar: 'مشاري العفاسي', style: 'Murattal', kbps: [128] },
  { id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', ar: 'محمود خليل الحصري', style: 'Murattal', kbps: [128] },
  { id: 'ar.husarymujawwad', name: 'Mahmoud Khalil Al-Husary', ar: 'محمود خليل الحصري', style: 'Mujawwad', kbps: [128] },
  { id: 'ar.minshawi', name: 'Muhammad Siddiq Al-Minshawi', ar: 'محمد صديق المنشاوي', style: 'Murattal', kbps: [128] },
  { id: 'ar.minshawimujawwad', name: 'Muhammad Siddiq Al-Minshawi', ar: 'محمد صديق المنشاوي', style: 'Mujawwad', kbps: [64] },
  { id: 'ar.abdulbasitmurattal', name: 'Abdul Basit Abdus-Samad', ar: 'عبد الباسط عبد الصمد', style: 'Murattal', kbps: [192, 64] },
  { id: 'ar.abdurrahmaansudais', name: 'Abdurrahman As-Sudais', ar: 'عبدالرحمن السديس', style: 'Murattal', kbps: [192, 64] },
  { id: 'ar.saoodshuraym', name: 'Saud Ash-Shuraim', ar: 'سعود الشريم', style: 'Murattal', kbps: [64] },
  { id: 'ar.mahermuaiqly', name: 'Maher Al-Muaiqly', ar: 'ماهر المعيقلي', style: 'Murattal', kbps: [128] },
  { id: 'ar.hudhaify', name: 'Ali Al-Hudhaify', ar: 'علي الحذيفي', style: 'Murattal', kbps: [128] },
  { id: 'ar.shaatree', name: 'Abu Bakr Ash-Shatri', ar: 'أبو بكر الشاطري', style: 'Murattal', kbps: [128] },
  { id: 'ar.ahmedajamy', name: 'Ahmed Al-Ajmi', ar: 'أحمد العجمي', style: 'Murattal', kbps: [128] },
  { id: 'ar.muhammadayyoub', name: 'Muhammad Ayyub', ar: 'محمد أيوب', style: 'Murattal', kbps: [128] },
  { id: 'ar.muhammadjibreel', name: 'Muhammad Jibreel', ar: 'محمد جبريل', style: 'Murattal', kbps: [128] },
  { id: 'ar.abdullahbasfar', name: 'Abdullah Basfar', ar: 'عبد الله بصفر', style: 'Murattal', kbps: [192, 64] },
  { id: 'ar.hanirifai', name: 'Hani Ar-Rifai', ar: 'هاني الرفاعي', style: 'Murattal', kbps: [192, 64] },
  { id: 'ar.aymanswoaid', name: 'Ayman Suwayd', ar: 'أيمن سويد', style: 'Enseignement', kbps: [64] },
  // Full-surah recordings served by mp3quran.net (not available verse-by-verse on Islamic Network).
  { id: 'mp3q.yasseraldosari', name: 'Yasser Al-Dosari', ar: 'ياسر الدوسري', style: 'Murattal', surahServer: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/', kbps: [128] },
  { id: 'mp3q.adelrayyan', name: 'Adel Rayyan', ar: 'عادل ريان', style: 'Murattal', surahServer: 'https://cdn.mp3quran.net/audio/adel-rayyan/r1/', kbps: [128] },
  { id: 'mp3q.haithamaldukhain', name: 'Haitham Al-Dukhin', ar: 'هيثم الدخين', style: 'Murattal', surahServer: 'https://cdn.mp3quran.net/audio/haitham-dukhain/r1/', kbps: [128] },
  {
    id: 'mp3q.hazzaalbalushi', name: 'Hazza Al-Balushi', ar: 'هزاع البلوشي', style: 'Murattal',
    surahServer: 'https://cdn.mp3quran.net/audio/hazza-balushi/r1/', kbps: [128],
    surahs: [1, 6, 8, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 25, 29, 30, 31, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 49, 50, 51, 52, 53, 54, 55, 56, 57, 61, 63, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114],
  },
];

// until December 2026 he came from everyayah.com, verse by verse: the same recording (compared), under another name
export const RENAMED = { 'everyayah.yasseraldossary': 'mp3q.yasseraldosari' };

const pad3 = n => String(n).padStart(3, '0');
export const audioUrl = (id, kbps, verse) => `${AUDIO_BASE}/${kbps}/${id}/${verse}.mp3`; // verse: 1 to 6236
export const reciterUrl = (r, kbps, verse, s) => r.surahServer
  ? `${r.surahServer}${pad3(s)}.mp3`
  : audioUrl(r.id, kbps, verse);
