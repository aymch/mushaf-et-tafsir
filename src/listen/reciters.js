// Verse-by-verse recordings served by islamic.network (api.alquran.cloud) and everyayah.com.
// Terms: personal and educational use; each recording stays its reciter's property. See docs/DROITS.md.
// `kbps` lists the qualities to try first; the player falls back to the others.
// Check every entry with: npm run check:audio
export const AUDIO_BASE = 'https://cdn.islamic.network/quran/audio';
export const EVERYAYAH_BASE = 'https://everyayah.com/data';
export const BITRATES = [128, 64, 192, 48, 40, 32];

export const RECITERS = [
  { id: 'ar.alafasy', name: 'Mishary Rashid Alafasy', ar: 'مشاري العفاسي', style: 'Murattal', kbps: [128] },
  { id: 'everyayah.yasseraldossary', name: 'Yasser Al-Dosari', ar: 'ياسر الدوسري', style: 'Murattal', everyayah: 'Yasser_Ad-Dussary_128kbps', kbps: [128] },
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
];

const pad3 = n => String(n).padStart(3, '0');
export const audioUrl = (id, kbps, verse) => `${AUDIO_BASE}/${kbps}/${id}/${verse}.mp3`; // verse: 1 to 6236
export const reciterUrl = (r, kbps, verse, s, a) => r.everyayah
  ? `${EVERYAYAH_BASE}/${r.everyayah}/${pad3(s)}${pad3(a)}.mp3`
  : audioUrl(r.id, kbps, verse);
