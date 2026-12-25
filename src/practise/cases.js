// Special cases of prayer: dry ablution, travel, illness, forgetfulness. Each part follows the answer it links to
// and the hadiths cited in each card: add nothing without a source. Where the schools differ, the text says so.
import { ABU_DAWUD, BUKHARI, MUSLIM, TIRMIDHI, src, islamqa, islamweb, jaziri, page } from '../library/sources.js';

const guide = id => code => `https://islamqa.info/${code}/answers/${id}`;

const HANAFI_JOIN = page('An-Najah University 512656', 'https://fatwa.najah.edu/en/question/ref-512656/');

const TAYAMMUM = [
  {
    plain: true,
    title: { fr: 'Quand le faire ?', en: 'When to do it?', ar: 'متى يُشرع التيمم؟' },
    text: {
      fr: ['Quand vous n’avez pas d’eau, ou quand l’eau vous ferait du mal ou retarderait votre guérison.', 'Il remplace les ablutions, et aussi les grandes ablutions.'],
      en: ['When you have no water, or when water would harm you or delay your recovery.', 'It replaces ablution, and the full wash too.'],
      ar: ['عند فقد الماء، أو إذا كان استعماله يضرك أو يؤخر شفاءك.', 'وهو بدل عن الوضوء وعن الغسل.'],
    },
    verse: [5, 6],
    src: src([BUKHARI, 335], [BUKHARI, 338]),
  },
  {
    title: { fr: 'L’intention et « Bismillah »', en: 'Intention and “Bismillah”', ar: 'النية والتسمية' },
    text: {
      fr: ['Ayez dans le cœur l’intention de vous purifier, puis dites : « Bismillah » (au nom d’Allah).'],
      en: ['Intend in your heart to purify yourself, then say: “Bismillah” (in the name of Allah).'],
      ar: ['انوِ الطهارة بقلبك، ثم قل: «باسم الله».'],
    },
    src: src([BUKHARI, 1]),
  },
  {
    title: { fr: 'Toucher la terre, 1 fois', en: 'Strike the ground, once', ar: 'ضرب الأرض مرة واحدة' },
    text: {
      fr: ['Posez les deux paumes sur une terre propre, ou sur une surface propre couverte de poussière.', 'Soufflez dessus ou secouez-les pour enlever l’excès.'],
      en: ['Strike both palms on clean earth, or on a clean surface covered with dust.', 'Blow on them or shake them to remove the excess.'],
      ar: ['اضرب بكفيك ترابًا طاهرًا، أو سطحًا طاهرًا عليه غبار.', 'ثم انفخ فيهما أو انفضهما.'],
    },
    src: src([BUKHARI, 338], [BUKHARI, 347]),
  },
  {
    title: { fr: 'Le visage et les mains', en: 'The face and the hands', ar: 'مسح الوجه والكفين' },
    text: {
      fr: ['Passez les paumes sur le visage, puis sur le dos des mains jusqu’aux poignets : la main gauche sur la droite, puis la droite sur la gauche.',
        'Le guide cité commence par les mains : les deux ordres sont rapportés. Certaines écoles demandent de toucher la terre deux fois et d’aller jusqu’aux coudes.'],
      en: ['Wipe your face with your palms, then the backs of your hands up to the wrists: the left hand over the right, then the right over the left.',
        'The guide cited starts with the hands: both orders are reported. Some schools require striking the ground twice and wiping up to the elbows.'],
      ar: ['امسح وجهك بكفيك، ثم ظاهر كفيك إلى الرسغين: اليمنى باليسرى ثم اليسرى باليمنى.', 'والدليل المذكور يبدأ بالكفين، وكلا الترتيبين مروي. وبعض المذاهب ترى ضربتين والمسح إلى المرفقين.'],
    },
    src: src([BUKHARI, 338], [BUKHARI, 347], [MUSLIM, 368]),
    views: [jaziri(148)],
  },
  {
    plain: true,
    title: { fr: 'Jusqu’à quand est-il valable ?', en: 'How long does it last?', ar: 'متى يبطل التيمم؟' },
    text: {
      fr: ['Il est annulé par ce qui annule les ablutions, et dès que vous pouvez utiliser de l’eau.', 'Une prière déjà faite n’est pas à refaire, même si vous trouvez de l’eau ensuite.'],
      en: ['It is broken by whatever breaks ablution, and as soon as you can use water.', 'A prayer already performed need not be repeated, even if you find water afterwards.'],
      ar: ['يبطل بكل ما يبطل الوضوء، وبالقدرة على استعمال الماء.', 'ولا تُعاد الصلاة التي أُديت به وإن وُجد الماء بعدها.'],
    },
    more: { screen: 'wudu', label: 'wuduSee' },
    src: src([TIRMIDHI, 124], [ABU_DAWUD, 338]),
  },
];

const TRAVEL = [
  {
    plain: true,
    title: { fr: 'À partir de quand est-on voyageur ?', en: 'When are you a traveller?', ar: 'متى يكون المرء مسافرًا؟' },
    text: {
      fr: ['À partir d’environ 80 km, selon la plupart des savants. D’autres ne fixent pas de distance : est voyage ce que les gens appellent un voyage.', 'On ne raccourcit la prière qu’une fois sorti de sa ville.'],
      en: ['From about 80 km, according to most scholars. Others set no distance: travel is whatever people call travel.', 'You only shorten the prayer once you have left your town.'],
      ar: ['من نحو 80 كم عند جمهور العلماء، ومنهم من لم يحدد مسافة، فالسفر ما عدّه الناس سفرًا.', 'ولا يُقصر إلا بعد مغادرة البلد.'],
    },
    src: src([BUKHARI, 1089], [MUSLIM, 691]),
  },
  {
    plain: true,
    title: { fr: 'Raccourcir la prière', en: 'Shortening the prayer', ar: 'قصر الصلاة' },
    text: {
      fr: ['Dhuhr, ‘Asr et ‘Isha : 2 rak‘as au lieu de 4.', 'Fajr reste à 2 et Maghrib à 3.', 'Derrière un imam qui prie 4 rak‘as, faites-en 4 avec lui.'],
      en: ['Dhuhr, ‘Asr and ‘Isha: 2 rak‘ahs instead of 4.', 'Fajr stays at 2 and Maghrib at 3.', 'Behind an imam who prays 4 rak‘ahs, pray 4 with him.'],
      ar: ['الظهر والعصر والعشاء: ركعتان بدل أربع.', 'والفجر ركعتان والمغرب ثلاث على حالهما.', 'وإن صليت خلف إمام يتم فأتمّ معه أربعًا.'],
    },
    verse: [4, 101],
    src: src([MUSLIM, 686], [BUKHARI, 1090], [BUKHARI, 688]),
  },
  {
    plain: true,
    title: { fr: 'Regrouper deux prières', en: 'Combining two prayers', ar: 'الجمع بين الصلاتين' },
    text: {
      fr: ['Dhuhr avec ‘Asr, et Maghrib avec ‘Isha, à l’heure de la première ou de la seconde. Gardez l’ordre.', 'Fajr ne se regroupe jamais.', 'L’école hanafite ne regroupe deux prières que pendant le Hajj.'],
      en: ['Dhuhr with ‘Asr, and Maghrib with ‘Isha, at the time of the first or of the second. Keep the order.', 'Fajr is never combined.', 'The Hanafi school only combines two prayers during Hajj.'],
      ar: ['الظهر مع العصر، والمغرب مع العشاء، في وقت الأولى أو الثانية مع الترتيب.', 'ولا تُجمع الفجر مع غيرها.', 'والمذهب الحنفي لا يرى الجمع إلا في الحج.'],
    },
    src: src([BUKHARI, 1111], [BUKHARI, 1106], [MUSLIM, 704]),
    views: [HANAFI_JOIN],
  },
  {
    plain: true,
    title: { fr: 'Si vous restez sur place', en: 'If you stay in one place', ar: 'إذا أقمت في بلد' },
    text: {
      fr: ['Pour la plupart des savants, si vous prévoyez de rester plus de quatre jours au même endroit, vous priez normalement. L’école hanafite fixe quinze jours.'],
      en: ['For most scholars, if you plan to stay more than four days in one place, you pray as normal. The Hanafi school sets fifteen days.'],
      ar: ['عند جمهور العلماء من نوى الإقامة أكثر من أربعة أيام في مكان واحد أتمّ الصلاة، والمذهب الحنفي يحددها بخمسة عشر يومًا.'],
    },
    views: [islamqa(21091), jaziri(433)],
  },
];

const ILLNESS = [
  {
    plain: true,
    title: { fr: 'Le principe', en: 'The principle', ar: 'الأصل' },
    text: {
      fr: ['On ne laisse pas la prière tant qu’on est conscient, mais on la fait comme on peut. Faites ce que vous pouvez, le reste ne vous est pas demandé.'],
      en: ['Prayer is not dropped as long as one is conscious, but it is performed as one is able. Do what you can; the rest is not asked of you.'],
      ar: ['لا تسقط الصلاة ما دام العقل حاضرًا، ولكن يصلي المريض على حسب حاله، ولا يُكلَّف ما لا يستطيع.'],
    },
    verse: [64, 16],
    src: src([BUKHARI, 7288]),
  },
  {
    plain: true,
    title: { fr: 'Se purifier', en: 'Purification', ar: 'الطهارة' },
    text: {
      fr: ['Avec de l’eau si possible. Quelqu’un peut vous aider.', 'Si l’eau vous fait du mal : le tayammum.', 'Sur un plâtre ou un pansement, passez la main mouillée par-dessus.', 'Si vous ne pouvez rien faire de cela, priez comme vous êtes.'],
      en: ['With water if possible. Someone may help you.', 'If water harms you: tayammum.', 'Over a cast or dressing, pass a wet hand on top.', 'If you can do none of this, pray as you are.'],
      ar: ['بالماء إن أمكن، ولك أن تستعين بغيرك.', 'فإن كان الماء يضرك فتيمم.', 'وامسح بيدك المبلولة على الجبيرة أو الضماد.', 'فإن عجزت عن ذلك كله فصلِّ على حالك.'],
    },
  },
  {
    title: { fr: 'Debout, si vous le pouvez', en: 'Standing, if you can', ar: 'قائمًا إن استطعت' },
    text: {
      fr: ['Même un peu penché, ou appuyé sur un mur ou une canne.'],
      en: ['Even slightly bent, or leaning on a wall or a stick.'],
      ar: ['ولو منحنيًا، أو معتمدًا على جدار أو عصا.'],
    },
    src: src([BUKHARI, 1117]),
  },
  {
    title: { fr: 'Sinon, assis', en: 'Otherwise, sitting', ar: 'فإن لم تستطع فقاعدًا' },
    text: {
      fr: ['Par terre ou sur une chaise. Penchez-vous pour l’inclinaison, et un peu plus bas pour la prosternation.', 'Si vous pouvez rester debout mais pas vous prosterner, faites debout ce que vous pouvez, puis asseyez-vous.'],
      en: ['On the ground or on a chair. Lean forward for bowing, and a little lower for prostration.', 'If you can stand but not prostrate, do what you can standing, then sit.'],
      ar: ['على الأرض أو على كرسي، وأومئ للركوع، واجعل السجود أخفض منه.', 'وإن قدرت على القيام دون السجود فقم فيما تستطيع ثم اجلس.'],
    },
    src: src([BUKHARI, 1117]),
  },
  {
    title: { fr: 'Sinon, allongé', en: 'Otherwise, lying down', ar: 'فإن لم تستطع فعلى جنب' },
    text: {
      fr: ['Sur le côté, le droit de préférence, le visage vers la Qibla.', 'Si c’est impossible : sur le dos, les pieds vers la Qibla.', 'Bougez la tête pour l’inclinaison et la prosternation. Si même cela est impossible, récitez avec la langue si vous le pouvez, sinon faites la prière dans votre cœur.'],
      en: ['On your side, preferably the right, facing the Qibla.', 'If that is not possible: on your back, feet towards the Qibla.', 'Move your head for bowing and prostration. If even that is impossible, recite with your tongue if you can, otherwise pray in your heart.'],
      ar: ['على جنبك، والأيمن أفضل، ووجهك إلى القبلة.', 'فإن لم تستطع فمستلقيًا على ظهرك ورجلاك إلى القبلة.', 'وأومئ برأسك للركوع والسجود، فإن عجزت فاقرأ بلسانك إن قدرت، وإلا فصلِّ بقلبك.'],
    },
    src: src([BUKHARI, 1117]),
  },
  {
    plain: true,
    title: { fr: 'Si prier à chaque heure est trop dur', en: 'If praying at each time is too hard', ar: 'إذا شقّت كل صلاة في وقتها' },
    text: {
      fr: ['Le guide cité permet au malade de regrouper Dhuhr avec ‘Asr, et Maghrib avec ‘Isha, sans raccourcir. Les écoles diffèrent sur ce point.'],
      en: ['The guide cited allows a sick person to combine Dhuhr with ‘Asr, and Maghrib with ‘Isha, without shortening them. The schools differ on this point.'],
      ar: ['أجاز الدليل المذكور للمريض أن يجمع بين الظهر والعصر، وبين المغرب والعشاء، من غير قصر، وقد اختلفت المذاهب في ذلك.'],
    },
    src: src([MUSLIM, 705]),
    views: [HANAFI_JOIN],
  },
];

const FORGET = [
  {
    plain: true,
    title: { fr: 'Les deux prosternations de l’oubli', en: 'The two prostrations of forgetfulness', ar: 'سجدتا السهو' },
    text: {
      fr: ['Quand on s’est trompé, on ajoute deux prosternations à la fin de la prière, comme celles de la prière, avec les mêmes paroles.', 'Selon le cas, on les fait avant ou après le salam. Si on les fait après, on dit de nouveau le salam.',
        'Les écoles diffèrent sur « avant » ou « après ». Le guide cité suit la répartition ci-dessous.'],
      en: ['When you make a mistake, you add two prostrations at the end of the prayer, like those of the prayer, with the same words.', 'Depending on the case, they come before or after the salam. If after, say the salam again.',
        'The schools differ on “before” or “after”. The guide cited follows the division below.'],
      ar: ['من سها في صلاته سجد سجدتين في آخرها كسجود الصلاة وبأذكاره.', 'وتكونان قبل السلام أو بعده بحسب الحال، فإن كانتا بعده سلّم مرة أخرى.', 'وقد اختلفت المذاهب في موضعهما، والدليل المذكور على التفصيل الآتي.'],
    },
    src: src([BUKHARI, 1224], [BUKHARI, 1228]),
    views: [islamweb(404362)],
  },
  {
    plain: true,
    title: { fr: '« 3 ou 4 rak‘as ? » Vous n’en savez rien', en: '“3 or 4 rak‘ahs?” You cannot tell', ar: 'شككت: ثلاثًا أم أربعًا، ولم يترجح شيء' },
    text: {
      fr: ['Comptez le plus petit nombre, donc 3, et complétez.', 'Prosternez-vous deux fois avant le salam.'],
      en: ['Count the smaller number, so 3, and complete the prayer.', 'Prostrate twice before the salam.'],
      ar: ['ابنِ على الأقل، أي ثلاث، ثم أتمّ.', 'واسجد سجدتين قبل السلام.'],
    },
    src: src([MUSLIM, 571]),
  },
  {
    plain: true,
    title: { fr: 'Vous doutez, mais un nombre vous paraît plus probable', en: 'You doubt, but one number seems more likely', ar: 'شككت وترجح عندك أحد العددين' },
    text: {
      fr: ['Suivez ce qui vous paraît le plus probable et terminez.', 'Prosternez-vous deux fois après le salam.'],
      en: ['Go with what seems most likely and finish.', 'Prostrate twice after the salam.'],
      ar: ['اعمل بما ترجح عندك وأتمّ.', 'واسجد سجدتين بعد السلام.'],
    },
    src: src([BUKHARI, 401]),
  },
  {
    plain: true,
    title: { fr: 'Vous avez oublié le premier tashahhud', en: 'You forgot the first tashahhud', ar: 'نسيت التشهد الأول' },
    text: {
      fr: ['Si vous êtes déjà debout, continuez sans revenir en arrière.', 'Prosternez-vous deux fois avant le salam.'],
      en: ['If you are already standing, carry on without going back.', 'Prostrate twice before the salam.'],
      ar: ['إن استتممت قائمًا فامضِ ولا ترجع.', 'واسجد سجدتين قبل السلام.'],
    },
    src: src([BUKHARI, 1224], [MUSLIM, 570]),
  },
  {
    plain: true,
    title: { fr: 'Vous avez ajouté quelque chose', en: 'You added something', ar: 'زدت في الصلاة' },
    text: {
      fr: ['Par exemple une cinquième rak‘a. Si vous vous en rendez compte pendant, arrêtez-la et asseyez-vous aussitôt : récitez le tashahhud (si vous ne l’aviez pas déjà fait), puis faites le salam.', 'Prosternez-vous ensuite deux fois, puis dites de nouveau le salam.'],
      en: ['For example a fifth rak‘ah. If you realise during it, stop it and sit down at once: recite the tashahhud (if you have not already done so), then say the salam.', 'Then prostrate twice and say the salam again.'],
      ar: ['كركعة خامسة، فإن ذكرت في أثنائها فاجلس فورًا واقرأ التشهد (إن لم تكن قرأته) ثم سلّم.', 'ثم اسجد سجدتين وسلّم مرة أخرى.'],
    },
    src: src([BUKHARI, 1226]),
    views: [islamqa(214323, 'ar')],
  },
  {
    plain: true,
    title: { fr: 'Vous avez fini trop tôt', en: 'You finished too early', ar: 'سلّمت قبل تمام الصلاة' },
    text: {
      fr: ['Si vous vous en rendez compte peu après, complétez ce qui manque et dites le salam.', 'Prosternez-vous ensuite deux fois, puis dites de nouveau le salam.'],
      en: ['If you realise shortly afterwards, complete what is missing and say the salam.', 'Then prostrate twice and say the salam again.'],
      ar: ['إن ذكرت بعد وقت قصير فأتمّ ما بقي وسلّم.', 'ثم اسجد سجدتين وسلّم.'],
    },
    src: src([BUKHARI, 1228]),
  },
  {
    plain: true,
    title: { fr: 'Vous avez oublié une inclinaison ou une prosternation', en: 'You forgot a bowing or a prostration', ar: 'نسيت ركوعًا أو سجودًا' },
    text: {
      fr: ['Revenez-y dès que vous vous en souvenez, puis refaites ce qui suit.', 'Si vous êtes déjà arrivé au même endroit de la rak‘a suivante, la rak‘a incomplète ne compte pas : ajoutez-en une.', 'Selon le guide cité, prosternez-vous deux fois après le salam.'],
      en: ['Go back to it as soon as you remember, then redo what follows.', 'If you have already reached the same point in the next rak‘ah, the incomplete one does not count: add another.', 'According to the guide cited, prostrate twice after the salam.'],
      ar: ['ارجع إليه متى ذكرته وأعد ما بعده.', 'فإن بلغت موضعه من الركعة التالية لم تُحسب الركعة الناقصة، فزد ركعة.', 'واسجد سجدتين بعد السلام بحسب الدليل المذكور.'],
    },
  },
  {
    plain: true,
    title: { fr: 'Vous avez oublié la prière, ou dormi', en: 'You forgot the prayer, or overslept', ar: 'نسيت الصلاة أو نمت عنها' },
    text: {
      fr: ['Faites-la dès que vous vous en souvenez ou que vous vous réveillez.'],
      en: ['Pray it as soon as you remember or wake up.'],
      ar: ['صلّها متى ذكرتها أو استيقظت.'],
    },
    src: src([BUKHARI, 597], [MUSLIM, 684]),
  },
];

export const CASES = [
  { id: 'tayammum', label: 'caseTayammum', guide: guide(21074), steps: TAYAMMUM },
  { id: 'travel', label: 'caseTravel', guide: guide(38079), steps: TRAVEL },
  { id: 'illness', label: 'caseIllness', guide: guide(105356), steps: ILLNESS },
  { id: 'forget', label: 'caseForget', guide: guide(12527), steps: FORGET },
];
