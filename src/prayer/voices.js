// The muezzins of the adhan, six at most. Each file was measured and listened to by a speech model on 28 December 2026: `short` (ms) is
// just after the first takbirs, `size` the exact number of bytes, `fajr` a recording with « prayer is better than sleep », never played
// for another prayer. The files stay on the sites that offer them. No permission yet: docs/DROITS.md. Tested by tests/logic.mjs.
export const MUEZZINS = [
  { id: 'alafasy', name: 'Mishary Alafasy', ar: 'مشاري راشد العفاسي', // followed by the invocation after the adhan
    adhan: { id: 'alafasy', url: 'https://download.tvquran.com/download/selections/180/58b0d9f97eeec.mp3', size: 3786699, short: 19000 },
    fajr: { id: 'alafasy-fajr', url: 'https://download.tvquran.com/download/selections/180/58b0dac02106f.mp3', size: 4286682, short: 18900 } },
  { id: 'saad', name: 'Muhammad Ramadan Saad', ar: 'محمد رمضان سعد', place: { fr: 'La Mecque', en: 'Makkah', ar: 'مكة المكرمة' },
    adhan: { id: 'saad', url: 'https://media.assabile.com/assabile/adhan_3435370/e9bb86af0d30.mp3', size: 3515711, short: 40500 } },
  { id: 'mulla', name: 'Ali Ahmed Mulla', ar: 'علي أحمد ملا', place: { fr: 'La Mecque', en: 'Makkah', ar: 'مكة المكرمة' },
    adhan: { id: 'mulla', url: 'https://media.assabile.com/assabile/adhan_3435370/a4ab138564ce.mp3', size: 409088, short: 27900 },
    fajr: { id: 'mulla-fajr', url: 'https://media.assabile.com/assabile/adhan_3435370/a3c148ae770f.mp3', size: 429968, short: 29500 } },
  { id: 'madinah', name: 'Al-Masjid an-Nabawi', ar: 'المسجد النبوي', place: { fr: 'Médine', en: 'Madinah', ar: 'المدينة المنورة' }, // the site does not name the muezzin; Fajr: ‘Isam Bukhari
    adhan: { id: 'madinah', url: 'https://media.assabile.com/assabile/adhan_3435370/b30ca9a3e115.mp3', size: 379784, short: 27200 },
    fajr: { id: 'madinah-fajr', url: 'https://media.assabile.com/assabile/adhan_3435370/7487fa449eeb.mp3', size: 563672, short: 37700 } },
  { id: 'qatami', name: 'Nasser Al-Qatami', ar: 'ناصر القطامي',
    adhan: { id: 'qatami', url: 'https://media.assabile.com/assabile/adhan_3435370/6f509ec934a4.mp3', size: 2117341, short: 27000 } },
  { id: 'abdulbasit', name: 'Abdul Basit', ar: 'عبد الباسط عبد الصمد',
    adhan: { id: 'abdulbasit', url: 'https://media.assabile.com/assabile/adhan_3435370/d336be9b95d7.mp3', size: 4539857, short: 22500 } },
];
export const muezzinOf = id => MUEZZINS.find(m => m.id === id) || MUEZZINS[0];
/** The recording to play for this prayer ('fajr', 'dhuhr'…): a muezzin without a Fajr adhan borrows that of the first one who has it. */
export const voiceFor = (m, key) => key !== 'fajr' ? m.adhan : m.fajr || MUEZZINS.find(x => x.fajr).fajr;
