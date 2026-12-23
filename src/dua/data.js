// Authentic daily invocations (Adhkar & Du'a) organized by theme.
// Sources cited per entry (Quran, Sahih al-Bukhari, Sahih Muslim, Abu Dawud, At-Tirmidhi).
// Recommended to review wording before store publication.

export const DUA_THEMES = [
  {
    id: 'morning',
    fr: 'Matin',
    en: 'Morning',
    ar: 'الصباح',
    items: [
      {
        ar: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
        ph: 'Asbahna wa asbahal-mulku lillah, wal-hamdu lillah, la ilaha illallah wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ‘ala kulli shay’in qadir.',
        fr: 'Nous voici au matin et la royauté appartient à Allah ; louange à Allah. Nulle divinité en droit d’être adorée si ce n’est Allah Seul, sans associé ; à Lui la royauté et la louange, et Il est capable de toute chose.',
        en: 'We have reached the morning and at this very time all sovereignty belongs to Allah; praise is to Allah. None has the right to be worshipped except Allah alone, without partner; to Him belongs all sovereignty and praise, and He is over all things competent.',
        src: { fr: 'Sahih Muslim 2723', en: 'Sahih Muslim 2723', ar: 'صحيح مسلم 2723' },
      },
      {
        ar: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ',
        ph: 'Allahumma bika asbahna, wa bika amsayna, wa bika nahya, wa bika namutu wa ilaykan-nushur.',
        fr: 'Ô Allah, c’est par Toi que nous sommes au matin, par Toi que nous sommes au soir, par Toi que nous vivons, par Toi que nous mourons et vers Toi sera la résurrection.',
        en: 'O Allah, by Your leave we have reached the morning and by Your leave we have reached the evening; by Your leave we live and die, and unto You is our resurrection.',
        src: { fr: 'At-Tirmidhi 3391', en: 'At-Tirmidhi 3391', ar: 'سنن الترمذي 3391' },
      },
      {
        ar: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
        ph: 'Hasbiyallahu la ilaha illa huwa ‘alayhi tawakkaltu wa huwa rabbul-‘arshil-‘azim.',
        fr: 'Allah me suffit ; nulle divinité à part Lui. En Lui je place ma confiance, et Il est le Seigneur du Trône immense. (7 fois)',
        en: 'Allah is sufficient for me; there is no deity except Him. On Him I have relied, and He is the Lord of the Great Throne. (7 times)',
        src: { fr: 'Coran 9:129 · Abu Dawud 5081', en: 'Quran 9:129 · Abu Dawud 5081', ar: 'القرآن 9:129 · أبو داود 5081' },
      },
    ],
  },
  {
    id: 'evening',
    fr: 'Soir',
    en: 'Evening',
    ar: 'المساء',
    items: [
      {
        ar: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
        ph: 'Amsayna wa amsal-mulku lillah, wal-hamdu lillah, la ilaha illallah wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ‘ala kulli shay’in qadir.',
        fr: 'Nous voici au soir et la royauté appartient à Allah ; louange à Allah. Nulle divinité si ce n’est Allah Seul, sans associé ; à Lui la royauté et la louange, et Il est capable de toute chose.',
        en: 'We have reached the evening and at this very time all sovereignty belongs to Allah; praise is to Allah. None has the right to be worshipped except Allah alone, without partner; to Him belongs all sovereignty and praise, and He is over all things competent.',
        src: { fr: 'Sahih Muslim 2723', en: 'Sahih Muslim 2723', ar: 'صحيح مسلم 2723' },
      },
      {
        ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
        ph: 'Bismillahil-ladhi la yadurru ma‘asmihi shay’un fil-ardi wa la fis-sama’i wa huwas-sami‘ul-‘alim.',
        fr: 'Au nom d’Allah, avec le Nom duquel rien ne peut nuire ni sur terre ni dans le ciel, et Il est Celui qui entend tout et sait tout. (3 fois)',
        en: 'In the name of Allah, with whose Name nothing can harm on earth or in heaven, and He is the All-Hearing, All-Knowing. (3 times)',
        src: { fr: 'Abu Dawud 5088 · At-Tirmidhi 3388', en: 'Abu Dawud 5088 · At-Tirmidhi 3388', ar: 'أبو داود 5088 · الترمذي 3388' },
      },
    ],
  },
  {
    id: 'sleep',
    fr: 'Réveil & Coucher',
    en: 'Waking & Sleeping',
    ar: 'الاستيقاظ والنوم',
    items: [
      {
        ar: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
        ph: 'Bismika Allahumma amutu wa ahya.',
        fr: 'En Ton nom, ô Allah, je meurs et je vis. (Avant de dormir)',
        en: 'In Your name, O Allah, I die and I live. (Before sleeping)',
        src: { fr: 'Sahih al-Bukhari 6324', en: 'Sahih al-Bukhari 6324', ar: 'صحيح البخاري 6324' },
      },
      {
        ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
        ph: 'Al-hamdu lillahil-ladhi ahyana ba‘da ma amatana wa ilayhin-nushur.',
        fr: 'Louange à Allah qui nous a rendu la vie après nous avoir fait mourir, et vers Lui est la résurrection. (Au réveil)',
        en: 'Praise is to Allah who gave us life after He had caused us to die, and to Him is the resurrection. (Upon waking)',
        src: { fr: 'Sahih al-Bukhari 6312', en: 'Sahih al-Bukhari 6312', ar: 'صحيح البخاري 6312' },
      },
    ],
  },
  {
    id: 'home',
    fr: 'Maison',
    en: 'Home',
    ar: 'المنزل',
    items: [
      {
        ar: 'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
        ph: 'Bismillahi tawakkaltu ‘alallah, wa la hawla wa la quwwata illa billah.',
        fr: 'Au nom d’Allah, je place ma confiance en Allah ; il n’y a de force ni de puissance que par Allah. (En sortant de la maison)',
        en: 'In the name of Allah, I place my trust in Allah; there is no power nor strength except through Allah. (Leaving the home)',
        src: { fr: 'Abu Dawud 5095 · At-Tirmidhi 3426', en: 'Abu Dawud 5095 · At-Tirmidhi 3426', ar: 'أبو داود 5095 · الترمذي 3426' },
      },
      {
        ar: 'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا',
        ph: 'Bismillahi walajna, wa bismillahi kharajna, wa ‘alallahi rabbina tawakkalna.',
        fr: 'Au nom d’Allah nous entrons, au nom d’Allah nous sortons, et en Allah notre Seigneur nous plaçons notre confiance. (En entrant à la maison)',
        en: 'In the name of Allah we enter, in the name of Allah we leave, and upon Allah our Lord we rely. (Entering the home)',
        src: { fr: 'Abu Dawud 5096', en: 'Abu Dawud 5096', ar: 'أبو داود 5096' },
      },
    ],
  },
  {
    id: 'mosque',
    fr: 'Mosquée',
    en: 'Mosque',
    ar: 'المسجد',
    items: [
      {
        ar: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
        ph: 'Allahummaftah li abwaba rahmatik.',
        fr: 'Ô Allah, ouvre-moi les portes de Ta miséricorde. (En entrant dans la mosquée)',
        en: 'O Allah, open for me the gates of Your mercy. (Entering the mosque)',
        src: { fr: 'Sahih Muslim 713', en: 'Sahih Muslim 713', ar: 'صحيح مسلم 713' },
      },
      {
        ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
        ph: 'Allahumma inni as’aluka min fadlik.',
        fr: 'Ô Allah, je Te demande de Ta grâce. (En sortant de la mosquée)',
        en: 'O Allah, I ask You from Your bounty. (Leaving the mosque)',
        src: { fr: 'Sahih Muslim 713', en: 'Sahih Muslim 713', ar: 'صحيح مسلم 713' },
      },
    ],
  },
  {
    id: 'meal',
    fr: 'Repas',
    en: 'Meals',
    ar: 'الطعام',
    items: [
      {
        ar: 'بِسْمِ اللَّهِ',
        ph: 'Bismillah.',
        fr: 'Au nom d’Allah. (Au début du repas ; en cas d’oubli : « Bismillahi fi awwalihi wa akhirih »)',
        en: 'In the name of Allah. (Before eating; if forgotten: “Bismillahi fi awwalihi wa akhirih”)',
        src: { fr: 'Sahih al-Bukhari 5376 · Abu Dawud 3767', en: 'Sahih al-Bukhari 5376 · Abu Dawud 3767', ar: 'صحيح البخاري 5376 · أبو داود 3767' },
      },
      {
        ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
        ph: 'Al-hamdu lillahil-ladhi at‘amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah.',
        fr: 'Louange à Allah qui m’a nourri de ceci et me l’a accordé sans force ni puissance de ma part. (Après le repas)',
        en: 'Praise is to Allah who has fed me this and provided it for me without any might or power on my part. (After eating)',
        src: { fr: 'Abu Dawud 4023 · At-Tirmidhi 3458', en: 'Abu Dawud 4023 · At-Tirmidhi 3458', ar: 'أبو داود 4023 · الترمذي 3458' },
      },
    ],
  },
  {
    id: 'travel',
    fr: 'Voyage',
    en: 'Travel',
    ar: 'السفر',
    items: [
      {
        ar: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ',
        ph: 'Subhanal-ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila rabbina lamunqalibun.',
        fr: 'Pureté à Celui qui a mis ceci à notre service alors que nous n’étions pas capables de le dominer, et c’est vers notre Seigneur que nous retournerons.',
        en: 'Exalted is He who has subjected this to us, and we could not have otherwise subdued it; and indeed, to our Lord we will surely return.',
        src: { fr: 'Coran 43:13–14 · Sahih Muslim 1342', en: 'Quran 43:13–14 · Sahih Muslim 1342', ar: 'القرآن 43:13–14 · صحيح مسلم 1342' },
      },
    ],
  },
  {
    id: 'distress',
    fr: 'Pardon, souci & protection',
    en: 'Forgiveness & Relief',
    ar: 'المغفرة والفرج',
    items: [
      {
        ar: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
        ph: 'La ilaha illa anta subhanaka inni kuntu minaz-zalimin.',
        fr: 'Nulle divinité à part Toi ! Pureté à Toi ! J’ai été vraiment du nombre des injustes.',
        en: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.',
        src: { fr: 'Coran 21:87', en: 'Quran 21:87', ar: 'القرآن 21:87' },
      },
      {
        ar: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ',
        ph: 'Ya Hayyu ya Qayyum, bi-rahmatika astaghith, aslih li sha’ni kullahu wa la takilni ila nafsi tarfata ‘ayn.',
        fr: 'Ô le Vivant, ô Celui qui subsiste par Lui-même, j’implore Ton secours par Ta miséricorde : améliore toutes mes affaires et ne me laisse pas à moi-même ne serait-ce que le temps d’un clin d’œil.',
        en: 'O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify all of my affairs and do not leave me to myself even for the blink of an eye.',
        src: { fr: 'An-Nasa’i (Al-Kubra) 10405', en: 'An-Nasa’i (Al-Kubra) 10405', ar: 'النسائي الكبرى 10405' },
      },
      {
        ar: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
        ph: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ‘adhaban-nar.',
        fr: 'Notre Seigneur, accorde-nous belle part ici-bas et belle part dans l’au-delà, et préserve-nous du châtiment du Feu.',
        en: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
        src: { fr: 'Coran 2:201 · Sahih al-Bukhari 6389', en: 'Quran 2:201 · Sahih al-Bukhari 6389', ar: 'القرآن 2:201 · صحيح البخاري 6389' },
      },
    ],
  },
];
