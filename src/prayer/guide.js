// Trilingual (FR/EN/AR) step-by-step Prayer Guide with simple SVG poses and hadith references.
// Marked for scholarly/editorial review in docs/DROITS.md before public release.
import { ABU_DAWUD, BUKHARI, MUSLIM, src, islamqa, jaziri } from '../library/sources.js';

export const SALAH_OVERVIEW = {
  title: { fr: 'Les 5 prières quotidiennes', en: 'The 5 daily prayers', ar: 'الصلوات الخمس المفروضة' },
  rows: [
    { fr: 'Fajr : 2 rak‘at (à voix haute)', en: 'Fajr: 2 rak‘ahs (aloud)', ar: 'الفجر: ركعتان (جهرية)' },
    { fr: 'Dhuhr : 4 rak‘at (à voix basse)', en: 'Dhuhr: 4 rak‘ahs (quietly)', ar: 'الظهر: 4 ركعات (سرية)' },
    { fr: '‘Asr : 4 rak‘at (à voix basse)', en: '‘Asr: 4 rak‘ahs (quietly)', ar: 'العصر: 4 ركعات (سرية)' },
    { fr: 'Maghrib : 3 rak‘at (2 à voix haute, puis 1 à voix basse)', en: 'Maghrib: 3 rak‘ahs (2 aloud, then 1 quietly)', ar: 'المغرب: 3 ركعات (ركعتان جهرًا ثم واحدة سرًّا)' },
    { fr: '‘Isha : 4 rak‘at (2 à voix haute, puis 2 à voix basse)', en: '‘Isha: 4 rak‘ahs (2 aloud, then 2 quietly)', ar: 'العشاء: 4 ركعات (ركعتان جهرًا ثم ركعتان سرًّا)' },
  ],
  structure: {
    fr: 'Dans une prière de 3 ou 4 rak‘at : après la 2ᵉ rak‘a, on s’assoit pour le 1ᵉʳ tashahhud (étape 7), puis on se relève pour les rak‘at restantes en récitant uniquement Al-Fatiha. Les étapes 7, 8 et 9 se font à la dernière rak‘a.',
    en: 'In a 3- or 4-rak‘ah prayer: after the 2nd rak‘ah, sit for the first tashahhud (step 7), then stand for the remaining rak‘ah(s), reciting only Al-Fatihah. Steps 7, 8 and 9 are performed in the final rak‘ah.',
    ar: 'في الصلاة الثلاثية أو الرباعية: بعد الركعة الثانية تُجلس للتشهد الأول (الخطوة 7)، ثم تقوم لما بقي وتقرأ الفاتحة وحدها. وتُؤدّى الخطوات 7 و8 و9 في الركعة الأخيرة.',
  },
};

export const SALAH_STEPS = [
  {
    pose: 'qiyam',
    title: { fr: '1. Qiyam & Takbir d’entrée', en: '1. Standing & Opening Takbir', ar: '1. القيام وتكبيرة الإحرام' },
    desc: {
      fr: 'En état d’ablutions et face à la Qibla, debout, formez l’intention dans le cœur, levez les mains et dites « Allahu Akbar », puis placez la main droite sur la gauche (les écoles diffèrent sur la hauteur). Une courte invocation d’ouverture est recommandée.',
      en: 'With ablution and facing the Qiblah, stand, intend the prayer in your heart, raise your hands and say “Allahu Akbar”, then place the right hand over the left (schools differ on hand placement). A brief opening supplication is recommended.',
      ar: 'على طهارة ومستقبلًا القبلة، قف وانوِ الصلاة بقلبك، وارفع يديك قائلًا تكبيرة الإحرام، ثم ضع اليد اليمنى على اليسرى (تختلف المذاهب في موضعها)، ويُستحب دعاء الاستفتاح.',
    },
    ar: 'اللَّهُ أَكْبَرُ',
    ph: 'Allahu Akbar',
    tr: { fr: 'Allah est le Plus Grand.', en: 'Allah is the Greatest.', ar: '' },
    src: src([BUKHARI, 757], [BUKHARI, 740]),
    views: [jaziri(227)],
  },
  {
    pose: 'qiyam',
    title: { fr: '2. Récitation de la Fatiha', en: '2. Reciting Al-Fatihah', ar: '2. قراءة الفاتحة وسورة' },
    desc: {
      fr: 'Demandez protection contre Satan (dans la 1ʳᵉ rak‘a), dites « Bismillah », puis récitez sourate Al-Fatiha en entier à chaque rak‘a (suivie d’une courte sourate ou de quelques versets dans les 2 premières rak‘at). Dans l’école malikite, on ne dit ni la demande de protection ni « Bismillah » dans les prières obligatoires.',
      en: 'Seek refuge from Satan (in the 1st rak‘ah), say “Bismillah”, then recite Surah Al-Fatihah in full in every rak‘ah (followed by a short surah or some verses in the first 2 rak‘ahs). In the Maliki school, neither the seeking of refuge nor “Bismillah” is said in the obligatory prayers.',
      ar: 'استعذ بالله من الشيطان (في الركعة الأولى) وبسمل، ثم اقرأ سورة الفاتحة كاملة في كل ركعة، ثم ما تيسر من القرآن في الركعتين الأوليين. وفي المذهب المالكي لا يُؤتى بالتعوذ ولا بالبسملة في الفريضة.',
    },
    ar: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    ph: 'Al-hamdu lillahi Rabbil-‘alamin…',
    tr: { fr: 'Louange à Allah, Seigneur des mondes… (lire toute la sourate Al-Fatiha)', en: 'All praise is due to Allah, Lord of the worlds… (recite Surah Al-Fatihah in full)', ar: '' },
    openSurah: 1,
    src: src([BUKHARI, 756], [BUKHARI, 757]),
    views: [jaziri(232)],
  },
  {
    pose: 'ruku',
    title: { fr: '3. Ruku‘ (inclinaison)', en: '3. Ruku‘ (Bowing)', ar: '3. الركوع' },
    desc: {
      fr: 'Dites « Allahu Akbar », inclinez-vous le dos droit, mains sur les genoux, et glorifiez Allah avec sérénité (1 fois au minimum, 3 fois est recommandé).',
      en: 'Say “Allahu Akbar”, bow with a flat back and hands on knees, and glorify Allah calmly (at least once; 3 times is recommended).',
      ar: 'كبّر واركع مع استواء الظهر ووضع اليدين على الركبتين واطمئنان، وسبّح (مرة على الأقل، وثلاثًا هو الأكمل).',
    },
    ar: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    ph: 'Subhana Rabbiyal-‘Azim (×1 à 3)',
    tr: { fr: 'Gloire à mon Seigneur, le Très-Grand.', en: 'Glory be to my Lord, the Most Great.', ar: '' },
    src: src([BUKHARI, 757], [MUSLIM, 772], [ABU_DAWUD, 870]),
  },
  {
    pose: 'qiyam',
    title: { fr: '4. Redressement (I‘tidal)', en: '4. Rising from Bowing', ar: '4. الرفع من الركوع' },
    desc: {
      fr: 'Redressez-vous tranquillement jusqu’à être bien droit. Seul ou imam, on dit les deux formules ; derrière un imam, on dit la seconde (« Rabbana wa lakal-hamd ») selon la majorité.',
      en: 'Stand back up calmly until completely straight. Praying alone or as imam, say both phrases; behind an imam, say the second (“Rabbana wa lakal-hamd”) according to the majority.',
      ar: 'اعتدل قائمًا باطمئنان. يقول المنفرد والإمام الذكرين معًا، ويقول المأموم «ربنا ولك الحمد» عند الجمهور.',
    },
    ar: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ — رَبَّنَا وَلَكَ الْحَمْدُ',
    ph: 'Sami‘Allahu liman hamidah — Rabbana wa lakal-hamd',
    tr: { fr: 'Allah entend celui qui Le loue — Ô notre Seigneur, à Toi la louange.', en: 'Allah hears those who praise Him — Our Lord, to You belongs all praise.', ar: '' },
    src: src([BUKHARI, 789], [MUSLIM, 409]),
    views: [islamqa(43574)],
  },
  {
    pose: 'sujud',
    title: { fr: '5. Sujud (prosternation)', en: '5. Sujud (Prostration)', ar: '5. السجود' },
    desc: {
      fr: 'Dites « Allahu Akbar » en descendant. Posez les 7 membres au sol (front avec le nez, les deux paumes, les deux genoux, les pointes des orteils) et glorifiez Allah (1 fois au minimum, 3 fois est recommandé).',
      en: 'Say “Allahu Akbar” as you go down. Rest the 7 limbs on the ground (forehead with nose, both palms, both knees, and toes) and glorify Allah (at least once; 3 times is recommended).',
      ar: 'كبّر واهوِ ساجدًا على الأعضاء السبعة (الجبهة مع الأنف، والكفين، والركبتين، وأطراف القدمين)، وسبّح (مرة على الأقل، وثلاثًا هو الأكمل).',
    },
    ar: 'سُبْحَانَ رَبِّيَ الْأَعْلَى',
    ph: 'Subhana Rabbiyal-A‘la (×1 à 3)',
    tr: { fr: 'Gloire à mon Seigneur, le Très-Haut.', en: 'Glory be to my Lord, the Most High.', ar: '' },
    src: src([BUKHARI, 812], [MUSLIM, 772], [ABU_DAWUD, 870]),
  },
  {
    pose: 'julus',
    title: { fr: '6. Assise et seconde prosternation', en: '6. Sitting and Second Prostration', ar: '6. الجلوس بين السجدتين والسجدة الثانية' },
    desc: {
      fr: 'Dites « Allahu Akbar » en vous relevant, asseyez-vous calmement un instant, puis dites « Allahu Akbar » pour faire la seconde prosternation (comme à l’étape 5). Relevez-vous ensuite en disant « Allahu Akbar » pour la rak‘a suivante, ou asseyez-vous pour le tashahhud après la 2ᵉ et la dernière rak‘a.',
      en: 'Say “Allahu Akbar” rising, sit upright calmly for a moment, then say “Allahu Akbar” for the second prostration (as in step 5). Then stand saying “Allahu Akbar” for the next rak‘ah, or sit for the tashahhud after the 2nd and final rak‘ah.',
      ar: 'كبّر واجلس مطمئنًا، ثم كبّر واسجد السجدة الثانية كالخطوة 5. بعد ذلك كبّر وقم للركعة التالية، أو اجلس للتشهد بعد الركعة الثانية والأخيرة.',
    },
    ar: 'رَبِّ اغْفِرْ لِي، رَبِّ اغْفِرْ لِي',
    ph: 'Rabbighfir li, Rabbighfir li',
    tr: { fr: 'Seigneur, pardonne-moi.', en: 'My Lord, forgive me.', ar: '' },
    src: src([BUKHARI, 757], [ABU_DAWUD, 874]),
  },
  {
    pose: 'julus',
    title: { fr: '7. Tashahhud complet (At-Tahiyyat)', en: '7. Full Tashahhud (At-Tahiyyat)', ar: '7. التشهد كاملًا (التحيات)' },
    desc: {
      fr: 'Assis, récitez le Tashahhud complet (version d’Ibn Mas‘ud ; de légères variantes authentiques existent selon les écoles). Après la 2ᵉ rak‘a d’une prière de 3 ou 4 rak‘at, on s’arrête ici puis on se relève.',
      en: 'While seated, recite the full Tashahhud (narration of Ibn Mas‘ud; slight authentic wording variations exist across schools). After the 2nd rak‘ah of a 3- or 4-rak‘ah prayer, stop here and stand back up.',
      ar: 'اقرأ التشهد كاملًا (برواية ابن مسعود، مع وجود روايات صحيحة متقاربة في المذاهب). وفي التشهد الأول من الثلاثية والرباعية تقف هنا ثم تقوم للركعة الثالثة.',
    },
    ar: 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
    ph: 'At-tahiyyatu lillahi was-salawatu wat-tayyibat. As-salamu ‘alayka ayyuhan-nabiyyu wa rahmatullahi wa barakatuh. As-salamu ‘alayna wa ‘ala ‘ibadillahis-salihin. Ash-hadu an la ilaha illallah, wa ash-hadu anna Muhammadan ‘abduhu wa rasuluh.',
    tr: {
      fr: 'Les salutations sont à Allah, ainsi que les prières et les bonnes œuvres. Que la paix soit sur toi, ô Prophète, ainsi que la miséricorde d’Allah et Ses bénédictions. Que la paix soit sur nous et sur les serviteurs vertueux d’Allah. J’atteste qu’il n’y a de divinité digne d’adoration qu’Allah, et j’atteste que Muhammad est Son serviteur et Son Messager.',
      en: 'All greetings, prayers, and good deeds belong to Allah. Peace be upon you, O Prophet, and the mercy of Allah and His blessings. Peace be upon us and upon the righteous servants of Allah. I bear witness that there is no deity worthy of worship except Allah, and I bear witness that Muhammad is His servant and Messenger.',
      ar: '',
    },
    src: src([BUKHARI, 831], [MUSLIM, 402]),
  },
  {
    pose: 'julus',
    title: { fr: '8. Salutation sur le Prophète ﷺ (Salat al-Ibrahimiyyah)', en: '8. Salutations upon the Prophet ﷺ (Salat al-Ibrahimiyyah)', ar: '8. الصلاة الإبراهيمية' },
    desc: {
      fr: 'Dans la dernière assise, poursuivez avec la prière sur le Prophète ﷺ.',
      en: 'In the final sitting, continue with the salutations upon the Prophet ﷺ.',
      ar: 'في الجلسة الأخيرة، أكمل بالصلاة الإبراهيمية.',
    },
    ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
    ph: 'Allahumma salli ‘ala Muhammadin wa ‘ala ali Muhammad, kama sallayta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid. Allahumma barik ‘ala Muhammadin wa ‘ala ali Muhammad, kama barakta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid.',
    tr: {
      fr: 'Ô Allah, prie sur Muhammad et sur la famille de Muhammad, comme Tu as prié sur Ibrahim et sur la famille d’Ibrahim ; Tu es certes Digne de louange et de gloire. Ô Allah, bénis Muhammad et la famille de Muhammad, comme Tu as béni Ibrahim et la famille d’Ibrahim ; Tu es certes Digne de louange et de gloire.',
      en: 'O Allah, send prayers upon Muhammad and the family of Muhammad, as You sent prayers upon Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious. O Allah, bless Muhammad and the family of Muhammad, as You blessed Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious.',
      ar: '',
    },
    src: src([BUKHARI, 3370], [MUSLIM, 406]),
  },
  {
    pose: 'julus',
    title: { fr: '9. Salutations finales (Taslim)', en: '9. Ending Salam (Taslim)', ar: '9. التسليم' },
    desc: {
      fr: 'Pour clore la prière, tournez la tête à droite puis à gauche en disant le salam (dans l’école malikite, une seule salutation à droite suffit pour celui qui prie seul et l’imam). Vous pouvez faire une invocation avant le salam.',
      en: 'To conclude the prayer, turn your head to the right and then to the left saying salam (in the Maliki school, a single salam to the right suffices for one praying alone or as imam). You may make a brief supplication before the salam.',
      ar: 'لإنهاء الصلاة، التفت برأسك إلى اليمين ثم إلى اليسار قائلًا التسليم (وفي المذهب المالكي تكفي تسليمة واحدة عن اليمين للمنفرد والإمام). ويُستحب الدعاء قبله.',
    },
    ar: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    ph: 'As-salamu ‘alaykum wa rahmatullah',
    tr: { fr: 'Que la paix et la miséricorde d’Allah soient sur vous.', en: 'Peace and mercy of Allah be upon you.', ar: '' },
    src: src([MUSLIM, 582], [ABU_DAWUD, 996]),
    views: [jaziri(240)],
  },
];

// Clean minimal geometric silhouettes for Salah positions (respectful, faceless, great for kids).
export function poseSvg(kind) {
  const shapes = {
    qiyam: '<circle cx="32" cy="11" r="5.5"/><path d="M27 19 h10 l2 19 h-4 l-1 18 h-4 l-1-18 h-4 z" /><path d="M27 21 l-5 8 l6 2 M37 21 l5 8 l-6 2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><line x1="16" y1="57" x2="48" y2="57" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/>',
    ruku: '<circle cx="48" cy="24" r="5.2"/><path d="M20 55 v-20 q0-7 8-7 h15 q3 0 3 3 v1 l-18 1 v22" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="36" y1="30" x2="29" y2="41" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><line x1="12" y1="57" x2="52" y2="57" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/>',
    sujud: '<circle cx="46" cy="49" r="5"/><path d="M16 54 l11 -9 l14 6" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 44 l-3 -10 q3 -4 8 -2 l14 14" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="10" y1="57" x2="54" y2="57" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/>',
    julus: '<circle cx="30" cy="18" r="5.3"/><path d="M30 26 v18 h10" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 52 h22 q4 0 4 -4 q0 -4 -5 -4 h-12" fill="none" stroke="currentColor" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="57" x2="52" y2="57" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/>',
  };
  return `<svg class="pr-pose" viewBox="0 0 64 64" aria-hidden="true">${shapes[kind] || shapes.qiyam}</svg>`;
}
