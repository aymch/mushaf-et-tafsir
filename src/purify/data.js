// Ablution (wudu) and full wash (ghusl), step by step. The order and the obligations follow the description published
// by the presidency of the two Holy Mosques (WUDU_GUIDE) and the hadiths cited in each step: add nothing without a source.
// `views`: pages that support what the card says about the schools.
// `plain`: a card without a step number. `verse`: shown from the Quran data of the app.
import { ABU_DAWUD, BUKHARI, MUSLIM, TIRMIDHI, src, islamqa, islamweb, jaziri } from '../library/sources.js';

export const WUDU_GUIDE = code => `https://services.prh.gov.sa/${code}/oudhoue.php`;
export const GHUSL_GUIDE = code => `https://hadeethenc.com/${code}/browse/hadith/10032`;

export const WUDU_STEPS = [
  {
    title: { fr: 'L’intention et « Bismillah »', en: 'Intention and “Bismillah”', ar: 'النية والتسمية' },
    text: {
      fr: ['Ayez dans le cœur l’intention de faire vos ablutions.', 'Puis dites : « Bismillah » (au nom d’Allah).'],
      en: ['Intend in your heart to perform ablution.', 'Then say: “Bismillah” (in the name of Allah).'],
      ar: ['انوِ الوضوء بقلبك.', 'ثم قل: «باسم الله».'],
    },
    src: src([BUKHARI, 1], [ABU_DAWUD, 101]),
  },
  {
    title: { fr: 'Les mains, 3 fois', en: 'The hands, 3 times', ar: 'غسل الكفين ثلاثًا' },
    text: {
      fr: ['Lavez les deux mains, en passant l’eau entre les doigts.'],
      en: ['Wash both hands, passing the water between the fingers.'],
      ar: ['اغسل كفيك، وخلّل بين الأصابع.'],
    },
    src: src([BUKHARI, 164], [ABU_DAWUD, 142]),
  },
  {
    title: { fr: 'La bouche et le nez, 3 fois', en: 'The mouth and nose, 3 times', ar: 'المضمضة والاستنشاق ثلاثًا' },
    text: {
      fr: ['Rincez-vous la bouche, aspirez de l’eau par le nez, puis rejetez-la.', 'Aspirez bien l’eau, sauf si vous jeûnez.'],
      en: ['Rinse your mouth, draw water into your nose, then blow it out.', 'Draw the water in well, unless you are fasting.'],
      ar: ['تمضمض واستنشق ثم استنثر.', 'وبالغ في الاستنشاق إلا أن تكون صائمًا.'],
    },
    src: src([BUKHARI, 186], [ABU_DAWUD, 142]),
  },
  {
    title: { fr: 'Le visage, 3 fois', en: 'The face, 3 times', ar: 'غسل الوجه ثلاثًا' },
    text: {
      fr: ['Lavez tout le visage : de la naissance des cheveux au menton, et d’une oreille à l’autre.'],
      en: ['Wash the whole face: from the hairline to the chin, and from ear to ear.'],
      ar: ['اغسل الوجه كله: من منابت شعر الرأس إلى الذقن طولًا، وإلى فروع الأذنين عرضًا.'],
    },
    src: src([BUKHARI, 164]),
  },
  {
    title: { fr: 'Les bras, 3 fois', en: 'The arms, 3 times', ar: 'غسل اليدين مع المرفقين ثلاثًا' },
    text: {
      fr: ['Lavez le bras droit, du bout des doigts jusqu’au coude compris, puis le bras gauche.'],
      en: ['Wash the right arm, from the fingertips up to and including the elbow, then the left arm.'],
      ar: ['اغسل اليد اليمنى من أطراف الأصابع إلى المرفق مع المرفق، ثم اليسرى.'],
    },
    src: src([BUKHARI, 164], [BUKHARI, 168]),
  },
  {
    title: { fr: 'La tête et les oreilles, 1 fois', en: 'The head and ears, once', ar: 'مسح الرأس والأذنين مرة' },
    text: {
      fr: ['Mains mouillées, passez-les sur la tête, du front jusqu’à la nuque, puis revenez au front.',
        'Passez ensuite les index à l’intérieur des oreilles et les pouces derrière.'],
      en: ['With wet hands, wipe your head from the front to the nape, then back to the front.',
        'Then wipe the inside of the ears with the index fingers and the back of the ears with the thumbs.'],
      ar: ['امسح رأسك بيديك المبلولتين من مقدمه إلى قفاه، ثم ردّهما إلى حيث بدأت.',
        'ثم امسح باطن أذنيك بالسبابتين وظاهرهما بالإبهامين.'],
    },
    src: src([BUKHARI, 185], [ABU_DAWUD, 135]),
  },
  {
    title: { fr: 'Les pieds, 3 fois', en: 'The feet, 3 times', ar: 'غسل الرجلين مع الكعبين ثلاثًا' },
    text: {
      fr: ['Lavez le pied droit, chevilles comprises, puis le pied gauche.', 'Passez l’eau entre les orteils et n’oubliez pas les talons.'],
      en: ['Wash the right foot, including the ankles, then the left foot.', 'Pass the water between the toes and do not miss the heels.'],
      ar: ['اغسل الرجل اليمنى مع الكعبين، ثم اليسرى.', 'خلّل بين الأصابع، ولا تترك العقبين.'],
    },
    src: src([BUKHARI, 164], [BUKHARI, 165], [ABU_DAWUD, 142]),
  },
  {
    title: { fr: 'L’invocation à la fin', en: 'The words at the end', ar: 'الذكر بعد الوضوء' },
    text: { fr: ['Une fois les ablutions terminées, dites :'], en: ['When you have finished, say:'], ar: ['إذا فرغت من الوضوء فقل:'] },
    duas: [{
      ar: 'أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
      ph: 'Ash-hadu an la ilaha illallahu wahdahu la sharika lah, wa ash-hadu anna Muhammadan ‘abduhu wa rasuluh.',
      fr: 'J’atteste qu’il n’y a de divinité digne d’adoration qu’Allah, Seul, sans associé, et j’atteste que Muhammad est Son serviteur et Son messager.',
      en: 'I bear witness that there is no god worthy of worship but Allah alone, without partner, and I bear witness that Muhammad is His servant and His messenger.',
      src: src([MUSLIM, 234]),
    }],
  },
  {
    plain: true,
    title: { fr: 'Ce qui est obligatoire', en: 'What is obligatory', ar: 'القدر الواجب' },
    text: {
      fr: ['Laver chaque partie une seule fois suffit ; trois fois, c’est mieux. Suivez l’ordre donné dans ce verset (obligatoire dans certaines écoles, recommandé dans d’autres), et ne laissez aucun endroit sec :'],
      en: ['Washing each part once is enough; three times is better. Follow the order given in this verse (obligatory in some schools, recommended in others), and leave no spot dry:'],
      ar: ['الفرض غسل كل عضو مرة واحدة، والثلاث أكمل، مع الترتيب المذكور في هذه الآية (وهو واجب عند بعض المذاهب ومستحب عند غيرها) وتعميم العضو بالماء:'],
    },
    verse: [5, 6],
    views: [jaziri(58)],
  },
  {
    plain: true,
    title: { fr: 'Ce qui annule les ablutions', en: 'What breaks ablution', ar: 'نواقض الوضوء' },
    text: {
      fr: ['Tout ce qui sort par les voies naturelles : urine, selles, gaz.', 'Perdre conscience, par un sommeil profond ou autrement (un léger assoupissement assis ne les annule pas selon plusieurs écoles).',
        'Le guide cité ajoute : une impureté qui sort en grande quantité du corps, toucher son sexe directement avec la main, manger de la viande de chameau. Les écoles diffèrent sur ces trois points.',
        'En cas de simple doute, vos ablutions restent valables.'],
      en: ['Anything that comes out of the two passages: urine, stools, wind.', 'Losing consciousness, by deep sleep or otherwise (light dozing while seated does not break it according to several schools).',
        'The guide cited adds: impurity coming out of the body in large amounts, touching one’s private parts directly with the hand, eating camel meat. The schools differ on these three points.',
        'If you only have a doubt, your ablution is still valid.'],
      ar: ['كل ما خرج من السبيلين: البول والغائط والريح.', 'زوال العقل بنوم عميق أو غيره (أما النعاس الخفيف جالسًا فلا ينقضه عند عدد من المذاهب).',
        'وزاد الدليل المذكور: النجاسة الفاحشة الخارجة من الجسد، ومس الفرج باليد بلا حائل، وأكل لحم الإبل. وقد اختلفت المذاهب في هذه الثلاثة.',
        'والشك وحده لا ينقض الوضوء.'],
    },
    src: src([BUKHARI, 137], [MUSLIM, 362]),
    views: [islamqa(36889, 'en', 'fr', 'ar'), jaziri(78), islamqa(7103)],
  },
];

export const GHUSL_STEPS = [
  {
    plain: true,
    title: { fr: 'Quand faut-il les faire ?', en: 'When is it required?', ar: 'متى يجب الغسل؟' },
    text: {
      fr: ['Après un rapport conjugal, même sans éjaculation.', 'Après une éjaculation, y compris pendant le sommeil si l’on trouve du liquide au réveil. C’est pareil pour la femme.',
        'À la fin des règles, et à la fin des saignements qui suivent un accouchement.'],
      en: ['After marital intercourse, even without ejaculation.', 'After ejaculation, including during sleep if fluid is found on waking. The same applies to women.',
        'At the end of menstruation, and at the end of bleeding after childbirth.'],
      ar: ['بعد الجماع ولو لم يحصل إنزال.', 'بعد خروج المني، ومنه الاحتلام إذا وُجد الماء، والمرأة في ذلك كالرجل.', 'عند انقطاع الحيض والنفاس.'],
    },
    src: src([MUSLIM, 349], [BUKHARI, 282], [BUKHARI, 320]),
  },
  {
    title: { fr: 'L’intention et « Bismillah »', en: 'Intention and “Bismillah”', ar: 'النية والتسمية' },
    text: {
      fr: ['Ayez dans le cœur l’intention de vous purifier.', 'Puis dites : « Bismillah » (au nom d’Allah).'],
      en: ['Intend in your heart to purify yourself.', 'Then say: “Bismillah” (in the name of Allah).'],
      ar: ['انوِ الطهارة بقلبك.', 'ثم قل: «باسم الله».'],
    },
    src: src([BUKHARI, 1]),
  },
  {
    title: { fr: 'Les mains, puis les parties intimes', en: 'The hands, then the private parts', ar: 'غسل اليدين ثم الفرج' },
    text: {
      fr: ['Lavez-vous les mains.', 'Avec la main gauche, lavez les parties intimes et toute trace d’impureté, puis nettoyez bien cette main.'],
      en: ['Wash your hands.', 'With the left hand, wash the private parts and any trace of impurity, then clean that hand well.'],
      ar: ['اغسل يديك.', 'ثم اغسل بشمالك فرجك وما أصابك من الأذى، ثم نظّف يدك جيدًا.'],
    },
    src: src([MUSLIM, 316], [MUSLIM, 317]),
  },
  {
    title: { fr: 'Les ablutions, comme pour la prière', en: 'Ablution, as for prayer', ar: 'الوضوء كوضوء الصلاة' },
    text: {
      fr: ['Faites des ablutions complètes, bouche et nez compris. Vous pouvez garder les pieds pour la fin.'],
      en: ['Perform a complete ablution, including the mouth and nose. You may leave the feet until the end.'],
      ar: ['توضأ وضوءًا كاملًا مع المضمضة والاستنشاق، ولك أن تؤخر غسل الرجلين إلى آخر الغسل.'],
    },
    more: { screen: 'wudu', label: 'wuduSee' },
    src: src([BUKHARI, 248], [BUKHARI, 249]),
  },
  {
    title: { fr: 'La tête, 3 fois', en: 'The head, 3 times', ar: 'غسل الرأس ثلاثًا' },
    text: {
      fr: ['Avec les doigts mouillés, frottez jusqu’à la racine des cheveux.', 'Puis versez de l’eau sur la tête, trois fois.',
        'La femme n’a pas besoin de défaire ses tresses.'],
      en: ['With wet fingers, rub down to the roots of the hair.', 'Then pour water over the head three times.', 'A woman does not need to undo her braids.'],
      ar: ['أدخل أصابعك المبلولة في أصول الشعر.', 'ثم صُبّ الماء على رأسك ثلاث مرات.', 'ولا يلزم المرأة أن تنقض ضفائرها.'],
    },
    src: src([BUKHARI, 248], [MUSLIM, 330]),
  },
  {
    title: { fr: 'Tout le corps', en: 'The whole body', ar: 'سائر الجسد' },
    text: {
      fr: ['Versez l’eau sur tout le corps, en commençant par le côté droit. Aucun endroit ne doit rester sec.', 'Lavez les pieds en dernier si vous ne l’avez pas encore fait.'],
      en: ['Pour water over the whole body, starting with the right side. No spot should stay dry.', 'Wash your feet last if you have not done so yet.'],
      ar: ['أفض الماء على سائر جسدك مبتدئًا بالجانب الأيمن، حتى لا يبقى موضع جاف.', 'ثم اغسل رجليك إن كنت أخرتهما.'],
    },
    src: src([MUSLIM, 316], [BUKHARI, 168], [BUKHARI, 276]),
  },
  {
    plain: true,
    title: { fr: 'Le minimum valable', en: 'The minimum that is valid', ar: 'الغسل المجزئ' },
    text: {
      fr: ['Avoir l’intention, se rincer la bouche et le nez, et faire couler l’eau sur tout le corps, par exemple sous la douche. Les étapes ci-dessus sont la manière complète, celle du Prophète ﷺ.',
        'Pour la bouche et le nez, les écoles diffèrent : certaines les disent obligatoires, d’autres non.'],
      en: ['Have the intention, rinse the mouth and nose, and let water run over the whole body, for example in the shower. The steps above are the complete way, that of the Prophet ﷺ.',
        'On the mouth and nose the schools differ: some hold them obligatory, others do not.'],
      ar: ['أن تنوي وتتمضمض وتستنشق وتعمّ جسدك كله بالماء، ولو تحت الدش. وما سبق هو الغسل الكامل كما كان يفعل النبي ﷺ.',
        'وقد اختلفت المذاهب في المضمضة والاستنشاق: فمنهم من أوجبهما ومنهم من لم يوجبهما.'],
    },
    views: [islamweb(351553)],
  },
  {
    plain: true,
    title: { fr: 'À la fin des règles', en: 'At the end of menstruation', ar: 'الغسل من الحيض' },
    text: {
      fr: ['Le lavage est le même. Il est recommandé de frotter les cheveux plus fortement, puis de passer un tissu parfumé là où il y avait du sang.'],
      en: ['The wash is the same. It is recommended to rub the hair more firmly, then to use a scented cloth where the blood was.'],
      ar: ['صفته كالغسل من الجنابة، ويُستحب دلك الشعر دلكًا شديدًا، ثم تتبّع أثر الدم بقطعة قماش مطيّبة.'],
    },
    src: src([MUSLIM, 332]),
  },
  {
    plain: true,
    title: { fr: 'Et pour prier ensuite ?', en: 'And to pray afterwards?', ar: 'الصلاة بعد الغسل' },
    text: {
      fr: ['Pas besoin de refaire les ablutions après ce lavage obligatoire : le Prophète ﷺ ne les refaisait pas. Refaites-les seulement si quelque chose les a annulées entre-temps.'],
      en: ['There is no need to repeat ablution after this obligatory wash: the Prophet ﷺ did not repeat it. Do so only if something has broken it in the meantime.'],
      ar: ['لا حاجة إلى إعادة الوضوء بعد الغسل الواجب، فقد كان النبي ﷺ لا يتوضأ بعده، إلا إن حصل ناقض.'],
    },
    src: src([TIRMIDHI, 107]),
  },
];
