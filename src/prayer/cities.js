// Built-in city presets (zero network, zero GPS permission required) + calculation methods.
export const METHODS = [
  { id: 'FR16', fr: 'France (16°)', en: 'France (16°)', ar: 'فرنسا (16°)' },
  { id: 'UOIF', fr: 'France (UOIF · 12°)', en: 'France (UOIF · 12°)', ar: 'فرنسا (12°)' },
  { id: 'BEL', fr: 'Belgique (18° / 17°)', en: 'Belgium (18° / 17°)', ar: 'بلجيكا (18° / 17°)' },
  { id: 'Tunisia', fr: 'Tunisie (18°)', en: 'Tunisia (18°)', ar: 'تونس (18°)' },
  { id: 'Algeria', fr: 'Algérie (18° / 17°)', en: 'Algeria (18° / 17°)', ar: 'الجزائر (18° / 17°)' },
  { id: 'Morocco', fr: 'Maroc (19° / 17°)', en: 'Morocco (19° / 17°)', ar: 'المغرب (19° / 17°)' },
  { id: 'A15', fr: 'Angle de 15°', en: '15° angle', ar: 'زاوية 15°' },
  { id: 'MWL', fr: 'Ligue Islamique Mondiale (MWL)', en: 'Muslim World League (MWL)', ar: 'رابطة العالم الإسلامي' },
  { id: 'Egyptian', fr: 'Autorité égyptienne', en: 'Egyptian General Authority', ar: 'الهيئة المصرية العامة' },
  { id: 'UmmAlQura', fr: 'Umm al-Qura (La Mecque)', en: 'Umm al-Qura (Makkah)', ar: 'أم القرى (مكة)' },
  { id: 'NorthAmerica', fr: 'ISNA (Amérique du Nord)', en: 'ISNA (North America)', ar: 'إسنا (أمريكا الشمالية)' },
  { id: 'Turkey', fr: 'Diyanet (Turquie, Allemagne, Pays-Bas)', en: 'Diyanet (Turkey, Germany, Netherlands)', ar: 'رئاسة الشؤون الدينية (تركيا وألمانيا وهولندا)' },
];

export const CITIES = [
  { id: 'brussels', fr: 'Bruxelles', en: 'Brussels', ar: 'بروكسل', cc: 'BE', lat: 50.8503, lng: 4.3517, method: 'BEL' },
  { id: 'antwerp', fr: 'Anvers', en: 'Antwerp', ar: 'أنتويرب', cc: 'BE', lat: 51.2194, lng: 4.4025, method: 'BEL' },
  { id: 'liege', fr: 'Liège', en: 'Liège', ar: 'لييج', cc: 'BE', lat: 50.6326, lng: 5.5797, method: 'BEL' },
  { id: 'amsterdam', fr: 'Amsterdam', en: 'Amsterdam', ar: 'أمستردام', cc: 'NL', lat: 52.3676, lng: 4.9041, method: 'Turkey' },
  { id: 'rotterdam', fr: 'Rotterdam', en: 'Rotterdam', ar: 'روتردام', cc: 'NL', lat: 51.9225, lng: 4.4792, method: 'Turkey' },
  { id: 'berlin', fr: 'Berlin', en: 'Berlin', ar: 'برلين', cc: 'DE', lat: 52.52, lng: 13.405, method: 'Turkey' },
  { id: 'cologne', fr: 'Cologne', en: 'Cologne', ar: 'كولونيا', cc: 'DE', lat: 50.9375, lng: 6.9603, method: 'Turkey' },
  { id: 'frankfurt', fr: 'Francfort', en: 'Frankfurt', ar: 'فرانكفورت', cc: 'DE', lat: 50.1109, lng: 8.6821, method: 'Turkey' },
  { id: 'paris', fr: 'Paris', en: 'Paris', ar: 'باريس', cc: 'FR', lat: 48.8566, lng: 2.3522, method: 'FR16' },
  { id: 'lyon', fr: 'Lyon', en: 'Lyon', ar: 'ليون', cc: 'FR', lat: 45.764, lng: 4.8357, method: 'FR16' },
  { id: 'marseille', fr: 'Marseille', en: 'Marseille', ar: 'مارسيليا', cc: 'FR', lat: 43.2965, lng: 5.3698, method: 'FR16' },
  { id: 'lille', fr: 'Lille', en: 'Lille', ar: 'ليل', cc: 'FR', lat: 50.6292, lng: 3.0573, method: 'FR16' },
  { id: 'toulouse', fr: 'Toulouse', en: 'Toulouse', ar: 'تولوز', cc: 'FR', lat: 43.6047, lng: 1.4442, method: 'FR16' },
  { id: 'strasbourg', fr: 'Strasbourg', en: 'Strasbourg', ar: 'ستراسبورغ', cc: 'FR', lat: 48.5734, lng: 7.7521, method: 'FR16' },
  { id: 'bordeaux', fr: 'Bordeaux', en: 'Bordeaux', ar: 'بوردو', cc: 'FR', lat: 44.8378, lng: -0.5792, method: 'FR16' },
  { id: 'geneva', fr: 'Genève', en: 'Geneva', ar: 'جنيف', cc: 'CH', lat: 46.2044, lng: 6.1432, method: 'MWL' },
  { id: 'luxembourg', fr: 'Luxembourg', en: 'Luxembourg', ar: 'لوكسمبورغ', cc: 'LU', lat: 49.6116, lng: 6.1319, method: 'A15' },
  { id: 'london', fr: 'Londres', en: 'London', ar: 'لندن', cc: 'GB', lat: 51.5072, lng: -0.1276, method: 'MWL' },
  { id: 'montreal', fr: 'Montréal', en: 'Montreal', ar: 'مونتريال', cc: 'CA', lat: 45.5017, lng: -73.5673, method: 'NorthAmerica' },
  { id: 'tunis', fr: 'Tunis', en: 'Tunis', ar: 'تونس', cc: 'TN', lat: 36.8065, lng: 10.1815, method: 'Tunisia' },
  { id: 'algiers', fr: 'Alger', en: 'Algiers', ar: 'الجزائر', cc: 'DZ', lat: 36.7538, lng: 3.0588, method: 'Algeria' },
  { id: 'casablanca', fr: 'Casablanca', en: 'Casablanca', ar: 'الدار البيضاء', cc: 'MA', lat: 33.5731, lng: -7.5898, method: 'Morocco' },
  { id: 'cairo', fr: 'Le Caire', en: 'Cairo', ar: 'القاهرة', cc: 'EG', lat: 30.0444, lng: 31.2357, method: 'Egyptian' },
  { id: 'istanbul', fr: 'Istanbul', en: 'Istanbul', ar: 'إسطنبول', cc: 'TR', lat: 41.0082, lng: 28.9784, method: 'Turkey' },
  { id: 'makkah', fr: 'La Mecque', en: 'Makkah', ar: 'مكة المكرمة', cc: 'SA', lat: 21.4225, lng: 39.8262, method: 'UmmAlQura' },
  { id: 'madinah', fr: 'Médine', en: 'Madinah', ar: 'المدينة المنورة', cc: 'SA', lat: 24.4672, lng: 39.6112, method: 'UmmAlQura' },
  { id: 'dubai', fr: 'Dubaï', en: 'Dubai', ar: 'دبي', cc: 'AE', lat: 25.2048, lng: 55.2708, method: 'MWL' },
  { id: 'newyork', fr: 'New York', en: 'New York', ar: 'نيويورك', cc: 'US', lat: 40.7128, lng: -74.006, method: 'NorthAmerica' },
];

export const KAABA = { lat: 21.4225, lng: 39.8262 };

// the method in use around a position: that of its country (cc) when the list has it, else that of the nearest city, or the most common one far from all of them
export function methodNear(lat, lng, cc) {
  const home = CITIES.find(c => c.cc === cc);
  if (home) return home.method;
  const [km, city] = CITIES.map(c => [distanceKm(lat, lng, c.lat, c.lng), c]).sort((a, b) => a[0] - b[0])[0];
  return km < 700 && !['TN', 'DZ', 'MA'].includes(city.cc) ? city.method : 'MWL'; // the minutes added in these three are their own: not for Malta, Sicily or Spain
}

export function distanceKm(lat1, lng1, lat2 = KAABA.lat, lng2 = KAABA.lng) {
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** A town written by the user, not one of the list above: { cc, name, lat, lng }. */
export const isTown = x => Boolean(x) && /^[A-Z]{2}$/.test(x.cc) && typeof x.name === 'string' && x.name.length > 0 && x.name.length < 200
  && Number.isFinite(x.lat) && Math.abs(x.lat) <= 90 && Number.isFinite(x.lng) && Math.abs(x.lng) <= 180;
