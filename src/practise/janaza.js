// The funeral prayer, step by step, after the answer cited in JANAZA_GUIDE and the hadiths cited in each card:
// add nothing without a source. The invocations are quoted from the hadith collections.
import { ABU_DAWUD, BUKHARI, IBN_MAJAH, MUSLIM, TIRMIDHI, src, islamqa, page } from '../library/sources.js';

export const JANAZA_GUIDE = code => `https://islamqa.info/${code}/answers/12363`;
const HANAFI_JANAZA = 'https://islamqa.org/hanafi/mathabah/177916/the-muslim-funeral-prayer/';

export const JANAZA_STEPS = [
  {
    plain: true,
    title: { fr: 'Avant de commencer', en: 'Before you start', ar: 'قبل البدء' },
    text: {
      fr: ['Cette prière se fait entièrement debout : ni inclinaison, ni prosternation, ni appel à la prière.', 'Il faut être en état d’ablutions et face à la Qibla.',
        'C’est une obligation collective : il suffit que certains la fassent. Celui qui y assiste a une immense récompense.'],
      en: ['This prayer is performed entirely standing: no bowing, no prostration, no call to prayer.', 'You must have ablution and face the Qibla.',
        'It is a collective obligation: it is enough that some perform it. Whoever attends it has an immense reward.'],
      ar: ['تُصلّى كلها قيامًا، بلا ركوع ولا سجود ولا أذان.', 'ويُشترط لها الوضوء واستقبال القبلة.', 'وهي فرض كفاية، ولمن شهدها أجر عظيم.'],
    },
    src: src([BUKHARI, 1325], [MUSLIM, 945]),
  },
  {
    plain: true,
    title: { fr: 'Où se placer ?', en: 'Where to stand?', ar: 'موقف الإمام والمصلين' },
    text: {
      fr: ['Le défunt est placé devant l’imam. L’imam se tient au niveau de la tête pour un homme, au milieu du corps pour une femme.', 'Les autres se mettent en rangs derrière lui.'],
      en: ['The deceased is placed in front of the imam. The imam stands level with the head for a man, and the middle of the body for a woman.', 'The others line up in rows behind him.'],
      ar: ['يوضع الميت أمام الإمام، ويقف الإمام عند رأس الرجل ووسط المرأة.', 'ويصف الناس خلفه صفوفًا.'],
    },
    src: src([TIRMIDHI, 1034], [BUKHARI, 1332], [BUKHARI, 1333]),
  },
  {
    title: { fr: 'Premier takbir : Al-Fatiha', en: 'First takbir: Al-Fatihah', ar: 'التكبيرة الأولى: الفاتحة' },
    text: {
      fr: ['Dites « Allahu akbar » en levant les mains, puis croisez-les comme dans les autres prières.', 'Demandez protection contre Satan, dites « Bismillah », puis récitez Al-Fatiha à voix basse.', 'Certaines écoles récitent ici une louange à Allah à la place.'],
      en: ['Say “Allahu akbar” raising your hands, then fold them as in other prayers.', 'Seek refuge from Satan, say “Bismillah”, then recite Al-Fatihah quietly.', 'Some schools recite words of praise to Allah here instead.'],
      ar: ['قل «الله أكبر» رافعًا يديك، ثم ضعهما كما في سائر الصلوات.', 'واستعذ وسمِّ، ثم اقرأ الفاتحة سرًّا.', 'وبعض المذاهب تجعل هنا ثناءً على الله بدل الفاتحة.'],
    },
    src: src([BUKHARI, 1335]),
    views: [page('IslamQA.org, Mathabah', HANAFI_JANAZA), islamqa(72221)],
  },
  {
    title: { fr: 'Deuxième takbir : la prière sur le Prophète ﷺ', en: 'Second takbir: prayers upon the Prophet ﷺ', ar: 'التكبيرة الثانية: الصلاة على النبي ﷺ' },
    text: {
      fr: ['Dites « Allahu akbar », puis la même formule qu’à la fin de chaque prière :'],
      en: ['Say “Allahu akbar”, then the same words as at the end of every prayer:'],
      ar: ['قل «الله أكبر»، ثم صلِّ على النبي ﷺ كما في آخر الصلاة:'],
    },
    duas: [{
      ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
      ph: 'Allahumma salli ‘ala Muhammadin wa ‘ala ali Muhammad, kama sallayta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid. Allahumma barik ‘ala Muhammadin wa ‘ala ali Muhammad, kama barakta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid.',
      fr: 'Ô Allah, prie sur Muhammad et sur la famille de Muhammad, comme Tu as prié sur Ibrahim et sur la famille d’Ibrahim ; Tu es certes Digne de louange et de gloire. Ô Allah, bénis Muhammad et la famille de Muhammad, comme Tu as béni Ibrahim et la famille d’Ibrahim ; Tu es certes Digne de louange et de gloire.',
      en: 'O Allah, send prayers upon Muhammad and the family of Muhammad, as You sent prayers upon Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious. O Allah, bless Muhammad and the family of Muhammad, as You blessed Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious.',
      src: src([BUKHARI, 3370]),
    }],
  },
  {
    title: { fr: 'Troisième takbir : l’invocation pour le défunt', en: 'Third takbir: supplication for the deceased', ar: 'التكبيرة الثالثة: الدعاء للميت' },
    text: {
      fr: ['Dites « Allahu akbar », puis invoquez Allah sincèrement pour le défunt. L’une de ces invocations suffit, et vous pouvez aussi le faire avec vos propres mots.', 'Les pronoms finaux de la première (ajrahu, ba‘dah) et toute la deuxième sont formulés pour un homme. Pour une femme, remplacez « -hu » et « -hi » (lui) par « -ha » (elle).',
        'Pour un enfant, demandez aussi le pardon et la miséricorde pour ses parents.'],
      en: ['Say “Allahu akbar”, then call upon Allah sincerely for the deceased. One of these supplications is enough, and you may also use your own words.', 'The ending of the first (ajrahu, ba‘dah) and the whole second supplication are worded for a man. For a woman, replace “-hu” and “-hi” (him) with “-ha” (her).',
        'For a child, also ask forgiveness and mercy for the parents.'],
      ar: ['قل «الله أكبر»، ثم أخلص الدعاء للميت. ويكفي أحد هذين الدعاءين، ولك أن تدعو بغيرهما.', 'وآخر الأول (أجره، بعده) والدعاء الثاني كله بصيغة المذكر؛ فإن كانت امرأة فأنّث الضمير: «أجرها، بعدها» و«اللهم اغفر لها وارحمها».', 'وإن كان طفلًا فادعُ لوالديه بالمغفرة والرحمة.'],
    },
    duas: [{
      ar: 'اللَّهُمَّ اغْفِرْ لِحَيِّنَا وَمَيِّتِنَا، وَشَاهِدِنَا وَغَائِبِنَا، وَصَغِيرِنَا وَكَبِيرِنَا، وَذَكَرِنَا وَأُنْثَانَا، اللَّهُمَّ مَنْ أَحْيَيْتَهُ مِنَّا فَأَحْيِهِ عَلَى الْإِسْلَامِ، وَمَنْ تَوَفَّيْتَهُ مِنَّا فَتَوَفَّهُ عَلَى الْإِيمَانِ، اللَّهُمَّ لَا تَحْرِمْنَا أَجْرَهُ وَلَا تُضِلَّنَا بَعْدَهُ',
      ph: 'Allahummaghfir li hayyina wa mayyitina, wa shahidina wa gha’ibina, wa saghirina wa kabirina, wa dhakarina wa unthana. Allahumma man ahyaytahu minna fa ahyihi ‘alal-Islam, wa man tawaffaytahu minna fa tawaffahu ‘alal-iman. Allahumma la tahrimna ajrahu wa la tudillana ba‘dah.',
      fr: 'Ô Allah, pardonne à nos vivants et à nos morts, à nos présents et à nos absents, à nos petits et à nos grands, à nos hommes et à nos femmes. Ô Allah, celui d’entre nous que Tu fais vivre, fais-le vivre dans l’islam, et celui que Tu fais mourir, fais-le mourir dans la foi. Ô Allah, ne nous prive pas de sa récompense et ne nous égare pas après lui.',
      en: 'O Allah, forgive our living and our dead, those present and those absent, our young and our old, our men and our women. O Allah, whomever of us You keep alive, keep him alive upon Islam, and whomever of us You take in death, take him upon faith. O Allah, do not deprive us of his reward and do not let us go astray after him.',
      src: src([IBN_MAJAH, 1498]),
    }, {
      ar: 'اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ وَعَافِهِ وَاعْفُ عَنْهُ، وَأَكْرِمْ نُزُلَهُ وَوَسِّعْ مُدْخَلَهُ، وَاغْسِلْهُ بِالْمَاءِ وَالثَّلْجِ وَالْبَرَدِ، وَنَقِّهِ مِنَ الْخَطَايَا كَمَا نَقَّيْتَ الثَّوْبَ الْأَبْيَضَ مِنَ الدَّنَسِ، وَأَبْدِلْهُ دَارًا خَيْرًا مِنْ دَارِهِ، وَأَهْلًا خَيْرًا مِنْ أَهْلِهِ، وَزَوْجًا خَيْرًا مِنْ زَوْجِهِ، وَأَدْخِلْهُ الْجَنَّةَ، وَأَعِذْهُ مِنْ عَذَابِ الْقَبْرِ',
      ph: 'Allahummaghfir lahu warhamhu wa ‘afihi wa‘fu ‘anhu, wa akrim nuzulahu wa wassi‘ mudkhalahu, waghsilhu bil-ma’i wath-thalji wal-barad, wa naqqihi minal-khataya kama naqqaytath-thawbal-abyada minad-danas, wa abdilhu daran khayran min darihi, wa ahlan khayran min ahlihi, wa zawjan khayran min zawjihi, wa adkhilhul-jannah, wa a‘idh-hu min ‘adhabil-qabr.',
      fr: 'Ô Allah, pardonne-lui et fais-lui miséricorde, préserve-le et efface ses fautes. Accueille-le avec générosité et élargis sa demeure. Lave-le avec l’eau, la neige et la grêle, et purifie-le de ses péchés comme Tu purifies le vêtement blanc de la saleté. Donne-lui une demeure meilleure que la sienne, une famille meilleure que la sienne et un conjoint meilleur que le sien. Fais-le entrer au Paradis et protège-le du châtiment de la tombe.',
      en: 'O Allah, forgive him and have mercy on him, keep him safe and pardon him. Receive him generously and make his entrance wide. Wash him with water, snow and hail, and cleanse him of sins as You cleanse a white garment of dirt. Give him a home better than his home, a family better than his family and a spouse better than his spouse. Admit him to Paradise and protect him from the punishment of the grave.',
      src: src([MUSLIM, 963]),
    }],
    src: src([ABU_DAWUD, 3199], [ABU_DAWUD, 3180]),
  },
  {
    title: { fr: 'Quatrième takbir, puis le salam', en: 'Fourth takbir, then the salam', ar: 'التكبيرة الرابعة ثم السلام' },
    text: {
      fr: ['Dites « Allahu akbar » et restez un court instant.', 'Tournez la tête à droite en disant : « As-salamu ‘alaykum wa rahmatullah ». Certaines écoles font aussi le salam à gauche : suivez l’imam.'],
      en: ['Say “Allahu akbar” and pause briefly.', 'Turn your head to the right saying: “As-salamu ‘alaykum wa rahmatullah”. Some schools also give the salam to the left: follow the imam.'],
      ar: ['قل «الله أكبر» وقف قليلًا.', 'ثم سلّم عن يمينك: «السلام عليكم ورحمة الله». وبعض المذاهب تسلّم عن اليسار أيضًا، فاتبع الإمام.'],
    },
    src: src([BUKHARI, 1333], [MUSLIM, 951]),
    views: [page('IslamQA.org, Mathabah', HANAFI_JANAZA)],
  },
  {
    plain: true,
    title: { fr: 'Si vous arrivez en retard', en: 'If you arrive late', ar: 'إذا أدركت بعض الصلاة' },
    text: {
      fr: ['Rejoignez l’imam là où il en est. Après son salam, faites les takbirs qui vous manquent, puis le salam.'],
      en: ['Join the imam where he is. After his salam, make the takbirs you missed, then the salam.'],
      ar: ['ادخل مع الإمام حيث هو، فإذا سلّم فأتمّ ما فاتك من التكبيرات ثم سلّم.'],
    },
    src: src([BUKHARI, 636]),
  },
  {
    plain: true,
    title: { fr: 'Jusqu’à l’enterrement', en: 'Until the burial', ar: 'إلى الدفن' },
    text: {
      fr: ['On n’attend pas pour enterrer le défunt.', 'Une fois l’enterrement terminé, restez un moment : demandez pardon pour lui, et qu’Allah l’affermisse.', 'En entrant dans un cimetière, on dit :'],
      en: ['The burial should not be delayed.', 'Once it is over, stay a while: ask forgiveness for the deceased, and that Allah make him firm.', 'On entering a cemetery, one says:'],
      ar: ['يُعجّل بدفن الميت.', 'وبعد الدفن قف قليلًا واستغفر له واسأل الله له التثبيت.', 'ويقال عند دخول المقابر:'],
    },
    duas: [{
      ar: 'السَّلَامُ عَلَيْكُمْ أَهْلَ الدِّيَارِ مِنَ الْمُؤْمِنِينَ وَالْمُسْلِمِينَ، وَإِنَّا إِنْ شَاءَ اللَّهُ لَلَاحِقُونَ، أَسْأَلُ اللَّهَ لَنَا وَلَكُمُ الْعَافِيَةَ',
      ph: 'As-salamu ‘alaykum ahlad-diyari minal-mu’minina wal-muslimin, wa inna in sha’ Allahu la-lahiqun, as’alullaha lana wa lakumul-‘afiyah.',
      fr: 'Que la paix soit sur vous, habitants de ces demeures, croyants et musulmans. Nous vous rejoindrons, si Allah le veut. Je demande à Allah le salut pour nous et pour vous.',
      en: 'Peace be upon you, people of these dwellings, believers and Muslims. We shall join you, if Allah wills. I ask Allah for well-being for us and for you.',
      src: src([MUSLIM, 975]),
    }],
    src: src([BUKHARI, 1315], [ABU_DAWUD, 3221]),
  },
  {
    plain: true,
    title: { fr: 'Présenter ses condoléances', en: 'Offering condolences', ar: 'التعزية' },
    text: {
      fr: ['Voici ce que le Prophète ﷺ a fait dire à sa fille qui perdait son enfant :', 'En vous adressant directement à une personne endeuillée, remplacez la fin (« faltasbir waltahtasib ») par « fasbir wahtasib » (pour un homme) ou « fasbiri wahtasibi » (pour une femme).'],
      en: ['This is what the Prophet ﷺ sent word to his daughter who was losing her child:', 'When speaking directly to someone bereaved, replace the ending (“faltasbir waltahtasib”) with “fasbir wahtasib” (to a man) or “fasbiri wahtasibi” (to a woman).'],
      ar: ['هذا ما أرسل به النبي ﷺ إلى ابنته حين حضر ولدها الموت:', 'وعند مخاطبة المُعزّى مباشرة يُقال في آخره: «فاصبر واحتسب» للرجل، أو «فاصبري واحتسبي» للمرأة.'],
    },
    duas: [{
      ar: 'إِنَّ لِلَّهِ مَا أَخَذَ وَلَهُ مَا أَعْطَى، وَكُلٌّ عِنْدَهُ بِأَجَلٍ مُسَمًّى، فَلْتَصْبِرْ وَلْتَحْتَسِبْ',
      ph: 'Inna lillahi ma akhadha wa lahu ma a‘ta, wa kullun ‘indahu bi ajalin musamma, faltasbir waltahtasib.',
      fr: 'À Allah appartient ce qu’Il a repris et à Lui appartient ce qu’Il a donné. Toute chose a auprès de Lui un terme fixé. Qu’elle patiente et espère la récompense d’Allah.',
      en: 'To Allah belongs what He has taken and to Him belongs what He has given. Everything has an appointed term with Him. Let her be patient and hope for Allah’s reward.',
      src: src([BUKHARI, 1284]),
    }],
  },
];
