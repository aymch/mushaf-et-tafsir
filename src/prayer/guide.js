// Trilingual (FR/EN/AR) step-by-step Prayer Guide (Adult) and Kids Guide with simple SVG poses.
// Marked for scholarly/editorial review in docs/DROITS.md before public release.

export const DAILY_PRAYERS = [
  { key: 'fajr', rakat: 2, fr: 'Fajr', en: 'Fajr', ar: 'الفجر' },
  { key: 'dhuhr', rakat: 4, fr: 'Dhuhr', en: 'Dhuhr', ar: 'الظهر' },
  { key: 'asr', rakat: 4, fr: '‘Asr', en: '‘Asr', ar: 'العصر' },
  { key: 'maghrib', rakat: 3, fr: 'Maghrib', en: 'Maghrib', ar: 'المغرب' },
  { key: 'isha', rakat: 4, fr: '‘Isha', en: '‘Isha', ar: 'العشاء' },
];

export const WUDU_STEPS = [
  {
    fr: 'Intention (niyya) dans le cœur et dire « Bismillah ».',
    en: 'Make the intention in your heart and say “Bismillah”.',
    ar: 'النية في القلب ثم قول: بسم الله.',
  },
  {
    fr: 'Laver les mains jusqu’aux poignets (3 fois).',
    en: 'Wash both hands up to the wrists (3 times).',
    ar: 'غسل اليدين إلى الرسغين (3 مرات).',
  },
  {
    fr: 'Rincer la bouche (3 fois) puis aspirer et rejeter l’eau du nez (3 fois).',
    en: 'Rinse the mouth (3 times), then rinse the nose (3 times).',
    ar: 'المضمضة (3 مرات) ثم الاستنشاق والاستنثار (3 مرات).',
  },
  {
    fr: 'Laver tout le visage du front au menton et d’une oreille à l’autre (3 fois).',
    en: 'Wash the entire face from forehead to chin and ear to ear (3 times).',
    ar: 'غسل الوجه كاملًا (3 مرات).',
  },
  {
    fr: 'Laver les avant-bras jusqu’aux coudes inclus, droit puis gauche (3 fois).',
    en: 'Wash both arms including elbows, right then left (3 times).',
    ar: 'غسل اليدين إلى المرفقين، اليمنى ثم اليسرى (3 مرات).',
  },
  {
    fr: 'Passer les mains mouillées sur la tête puis les oreilles (1 fois).',
    en: 'Wipe the head once with wet hands, then the ears (1 time).',
    ar: 'مسح الرأس والأذنين (مرة واحدة).',
  },
  {
    fr: 'Laver les pieds jusqu’aux chevilles incluses, droit puis gauche (3 fois).',
    en: 'Wash both feet including ankles, right then left (3 times).',
    ar: 'غسل القدمين مع الكعبين، اليمنى ثم اليسرى (3 مرات).',
  },
];

export const SALAH_STEPS = [
  {
    pose: 'qiyam',
    title: { fr: '1. Qiyam & Takbir d’entrée', en: '1. Standing & Opening Takbir', ar: '1. القيام وتكبيرة الإحرام' },
    desc: {
      fr: 'Face à la Qibla, debout, formez l’intention dans le cœur, levez les mains et entrez en prière.',
      en: 'Facing the Qiblah, make the intention in your heart, raise your hands, and open the prayer.',
      ar: 'استقبل القبلة قائمًا، انوِ الصلاة بقلبك، وارفع يديك قائلًا تكبيرة الإحرام.',
    },
    ar: 'اللَّهُ أَكْبَرُ',
    ph: 'Allahu Akbar',
    tr: { fr: 'Allah est le Plus Grand.', en: 'Allah is the Greatest.', ar: '' },
  },
  {
    pose: 'qiyam',
    title: { fr: '2. Récitation de la Fatiha', en: '2. Reciting Al-Fatihah', ar: '2. قراءة الفاتحة وسورة' },
    desc: {
      fr: 'Récitez sourate Al-Fatiha à chaque rak‘a (puis une courte sourate dans les 2 premières rak‘at).',
      en: 'Recite Surah Al-Fatihah in every rak‘ah (followed by a short surah in the first 2 rak‘at).',
      ar: 'اقرأ سورة الفاتحة في كل ركعة، ثم ما تيسر من القرآن في الركعتين الأوليين.',
    },
    ar: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    ph: 'Al-hamdu lillahi Rabbil-‘alamin…',
    tr: { fr: 'Louange à Allah, Seigneur des mondes…', en: 'All praise is due to Allah, Lord of the worlds…', ar: '' },
  },
  {
    pose: 'ruku',
    title: { fr: '3. Ruku‘ (inclinaison)', en: '3. Ruku‘ (Bowing)', ar: '3. الركوع' },
    desc: {
      fr: 'Dites « Allahu Akbar », inclinez-vous le dos droit, mains sur les genoux, et glorifiez Allah (3 fois).',
      en: 'Say “Allahu Akbar”, bow with a flat back and hands on knees, and glorify Allah (3 times).',
      ar: 'كبّر واركع مع استواء الظهر ووضع اليدين على الركبتين، وسبّح ثلاثًا.',
    },
    ar: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    ph: 'Subhana Rabbiyal-‘Azim (×3)',
    tr: { fr: 'Gloire à mon Seigneur, le Très-Grand.', en: 'Glory be to my Lord, the Most Great.', ar: '' },
  },
  {
    pose: 'qiyam',
    title: { fr: '4. Redressement (I‘tidal)', en: '4. Rising from Bowing', ar: '4. الرفع من الركوع' },
    desc: {
      fr: 'Redressez-vous tranquillement jusqu’à être bien droit.',
      en: 'Stand back up calmly until completely straight.',
      ar: 'اعتدل قائمًا باطمئنان.',
    },
    ar: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ — رَبَّنَا وَلَكَ الْحَمْدُ',
    ph: 'Sami‘Allahu liman hamidah — Rabbana wa lakal-hamd',
    tr: { fr: 'Allah entend celui qui Le loue — Ô notre Seigneur, à Toi la louange.', en: 'Allah hears those who praise Him — Our Lord, to You belongs all praise.', ar: '' },
  },
  {
    pose: 'sujud',
    title: { fr: '5. Sujud (prosternation)', en: '5. Sujud (Prostration)', ar: '5. السجود' },
    desc: {
      fr: 'Posez front, nez, paumes, genoux et orteils au sol avec sérénité (3 fois la glorification).',
      en: 'Rest forehead, nose, palms, knees, and toes gently on the ground (glorify 3 times).',
      ar: 'اسجد على الأعضاء السبعة (الجبهة والأنف، الكفين، الركبتين، وأطراف القدمين) وسبّح ثلاثًا.',
    },
    ar: 'سُبْحَانَ رَبِّيَ الْأَعْلَى',
    ph: 'Subhana Rabbiyal-A‘la (×3)',
    tr: { fr: 'Gloire à mon Seigneur, le Très-Haut.', en: 'Glory be to my Lord, the Most High.', ar: '' },
  },
  {
    pose: 'julus',
    title: { fr: '6. Assise entre les deux prosternations', en: '6. Sitting Between Prostrations', ar: '6. الجلوس بين السجدتين' },
    desc: {
      fr: 'Asseyez-vous calmement un instant avant de faire la seconde prosternation.',
      en: 'Sit upright calmly for a moment before the second prostration.',
      ar: 'اجلس مطمئنًا ثم اسجد السجدة الثانية.',
    },
    ar: 'رَبِّ اغْفِرْ لِي، رَبِّ اغْفِرْ لِي',
    ph: 'Rabbighfir li, Rabbighfir li',
    tr: { fr: 'Seigneur, pardonne-moi.', en: 'My Lord, forgive me.', ar: '' },
  },
  {
    pose: 'julus',
    title: { fr: '7. Tashahhud complet (At-Tahiyyat)', en: '7. Full Tashahhud (At-Tahiyyat)', ar: '7. التشهد كاملًا (التحيات)' },
    desc: {
      fr: 'Assis, récitez le Tashahhud complet (version d’Ibn Mas‘ud — Sahih al-Bukhari 831, Muslim 402 ; de légères variantes authentiques existent selon les écoles).',
      en: 'While seated, recite the full Tashahhud (narration of Ibn Mas‘ud — Sahih al-Bukhari 831, Muslim 402; slight authentic wording variations exist across schools).',
      ar: 'اقرأ التشهد كاملًا (برواية ابن مسعود — صحيح البخاري 831 ومسلم 402، مع وجود روايات صحيحة متقاربة في المذاهب).',
    },
    ar: 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
    ph: 'At-tahiyyatu lillahi was-salawatu wat-tayyibat. As-salamu ‘alayka ayyuhan-nabiyyu wa rahmatullahi wa barakatuh. As-salamu ‘alayna wa ‘ala ‘ibadillahis-salihin. Ash-hadu an la ilaha illallah, wa ash-hadu anna Muhammadan ‘abduhu wa rasuluh.',
    tr: {
      fr: 'Les salutations sont à Allah, ainsi que les prières et les bonnes œuvres. Que la paix soit sur toi, ô Prophète, ainsi que la miséricorde d’Allah et Ses bénédictions. Que la paix soit sur nous et sur les serviteurs vertueux d’Allah. J’atteste qu’il n’y a de divinité digne d’adoration qu’Allah, et j’atteste que Muhammad est Son serviteur et Son Messager.',
      en: 'All greetings, prayers, and good deeds belong to Allah. Peace be upon you, O Prophet, and the mercy of Allah and His blessings. Peace be upon us and upon the righteous servants of Allah. I bear witness that there is no deity worthy of worship except Allah, and I bear witness that Muhammad is His servant and Messenger.',
      ar: '',
    },
  },
  {
    pose: 'julus',
    title: { fr: '8. Salutation sur le Prophète ﷺ (Salat al-Ibrahimiyyah)', en: '8. Salutations upon the Prophet ﷺ (Salat al-Ibrahimiyyah)', ar: '8. الصلاة الإبراهيمية' },
    desc: {
      fr: 'Dans la dernière assise, poursuivez avec la prière sur le Prophète ﷺ (Sahih al-Bukhari 3370, Muslim 406).',
      en: 'In the final sitting, continue with the salutations upon the Prophet ﷺ (Sahih al-Bukhari 3370, Muslim 406).',
      ar: 'في الجلسة الأخيرة، أكمل بالصلاة الإبراهيمية (صحيح البخاري 3370 ومسلم 406).',
    },
    ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
    ph: 'Allahumma salli ‘ala Muhammadin wa ‘ala ali Muhammad, kama sallayta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid. Allahumma barik ‘ala Muhammadin wa ‘ala ali Muhammad, kama barakta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid.',
    tr: {
      fr: 'Ô Allah, prie sur Muhammad et sur la famille de Muhammad, comme Tu as prié sur Ibrahim et sur la famille d’Ibrahim ; Tu es certes Digne de louange et de gloire. Ô Allah, bénis Muhammad et la famille de Muhammad, comme Tu as béni Ibrahim et la famille d’Ibrahim ; Tu es certes Digne de louange et de gloire.',
      en: 'O Allah, send prayers upon Muhammad and the family of Muhammad, as You sent prayers upon Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious. O Allah, bless Muhammad and the family of Muhammad, as You blessed Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious.',
      ar: '',
    },
  },
  {
    pose: 'julus',
    title: { fr: '9. Salutations finales (Taslim)', en: '9. Ending Salam (Taslim)', ar: '9. التسليم' },
    desc: {
      fr: 'Pour clore la prière, tournez la tête à droite puis à gauche en disant le salam (vous pouvez aussi demander protection contre les 4 épreuves et faire une invocation avant le salam).',
      en: 'To conclude the prayer, turn your head to the right and then to the left saying salam (you may also supplicate briefly before the salam).',
      ar: 'لإنهاء الصلاة، التفت برأسك إلى اليمين ثم إلى اليسار قائلًا التسليم (ويُستحب الدعاء قبله).',
    },
    ar: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    ph: 'As-salamu ‘alaykum wa rahmatullah (×2 : droite puis gauche)',
    tr: { fr: 'Que la paix et la miséricorde d’Allah soient sur vous.', en: 'Peace and mercy of Allah be upon you.', ar: '' },
  },
];

export const KIDS_STEPS = [
  {
    pose: 'qiyam',
    title: { fr: 'Je me tiens droit et je dis « Allahu Akbar »', en: 'I stand tall and say “Allahu Akbar”', ar: 'أقف مستقيمًا وأقول «الله أكبر»' },
    tip: { fr: 'Je regarde l’endroit où je vais me prosterner et je lis la sourate Al-Fatiha.', en: 'I look where I will prostrate and read Surah Al-Fatihah.', ar: 'أنظر لمكان السجود وأقرأ سورة الفاتحة.' },
    say: 'اللَّهُ أَكْبَرُ',
    ph: 'Allahu Akbar',
  },
  {
    pose: 'ruku',
    title: { fr: 'Je m’incline avec le dos tout droit', en: 'I bow with a flat back', ar: 'أركع وظهري مستقيم' },
    tip: { fr: 'Je pose mes mains sur mes genoux et je dis doucement 3 fois :', en: 'I place my hands on my knees and softly say 3 times:', ar: 'أضع يديّ على ركبتيّ وأقول 3 مرات:' },
    say: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    ph: 'Subhana Rabbiyal-‘Azim',
  },
  {
    pose: 'qiyam',
    title: { fr: 'Je me relève bien droit', en: 'I stand back up straight', ar: 'أعتدل قائمًا' },
    tip: { fr: 'Je remercie Allah en souriant dans mon cœur :', en: 'I thank Allah happily in my heart:', ar: 'أحمد الله تعالى وأقول:' },
    say: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ · رَبَّنَا وَلَكَ الْحَمْدُ',
    ph: 'Sami‘Allahu liman hamidah · Rabbana wa lakal-hamd',
  },
  {
    pose: 'sujud',
    title: { fr: 'Je me prosterne (le moment le plus proche d’Allah)', en: 'I prostrate (closest to Allah)', ar: 'أسجد (أقرب ما أكون لله)' },
    tip: { fr: 'Front, nez, mains, genoux et orteils posés doucement. Je dis 3 fois :', en: 'Forehead, nose, hands, knees, and toes gently down. I say 3 times:', ar: 'الجبهة والأنف واليدان والركبتان والقدمان على الأرض. أقول 3 مرات:' },
    say: 'سُبْحَانَ رَبِّيَ الْأَعْلَى',
    ph: 'Subhana Rabbiyal-A‘la',
  },
  {
    pose: 'julus',
    title: { fr: 'Je m’assieds calmement et je dis Salam', en: 'I sit calmly and say Salam', ar: 'أجلس بهدوء ثم أسلّم' },
    tip: { fr: 'Je récite le Tashahhud puis je tourne la tête à droite et à gauche :', en: 'I say the Tashahhud, then turn my head right and left:', ar: 'أقرأ التشهد ثم ألتفت يمينًا ويسارًا:' },
    say: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    ph: 'As-salamu ‘alaykum wa rahmatullah',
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
