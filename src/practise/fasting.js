// Fasting in Ramadan, step by step. Rules on what breaks the fast follow the answer cited in FAST_GUIDE (after Ibn ‘Uthaymin);
// the rest follows the verses and hadiths cited in each card: add nothing without a source.
import { ABU_DAWUD, BUKHARI, IBN_MAJAH, MUSLIM, TIRMIDHI, src, islamqa, islamweb } from '../library/sources.js';

export const FAST_GUIDE = code => `https://islamqa.info/${code}/answers/38023`;

export const FAST_STEPS = [
  {
    plain: true,
    title: { fr: 'Le jeûne du Ramadan', en: 'Fasting in Ramadan', ar: 'صيام رمضان' },
    text: {
      fr: ['C’est une obligation pour tout musulman pubère, sain d’esprit et capable de jeûner.', 'Le mois commence et se termine quand on voit le croissant de lune : suivez l’annonce de votre mosquée.'],
      en: ['It is an obligation for every Muslim who has reached puberty, is of sound mind and is able to fast.', 'The month begins and ends with the sighting of the crescent moon: follow the announcement of your mosque.'],
      ar: ['يجب على كل مسلم بالغ عاقل قادر على الصيام.', 'يبدأ الشهر وينتهي برؤية الهلال، فاتبع إعلان مسجدك.'],
    },
    verse: [2, 183],
    src: src([BUKHARI, 1909], [MUSLIM, 1081]),
  },
  {
    title: { fr: 'L’intention, avant l’aube', en: 'The intention, before dawn', ar: 'النية قبل الفجر' },
    text: {
      fr: ['Ayez dans le cœur l’intention de jeûner, avant l’appel de Fajr. Il n’y a pas de formule à prononcer.',
        'Les écoles diffèrent : une intention chaque nuit, ou une seule pour tout le mois. La renouveler chaque nuit convient à tous.'],
      en: ['Intend in your heart to fast, before the Fajr call. There are no words to say.',
        'The schools differ: an intention every night, or a single one for the whole month. Renewing it every night suits all views.'],
      ar: ['انوِ الصيام بقلبك قبل أذان الفجر، ولا يُتلفظ بها.', 'اختلفت المذاهب: نية لكل ليلة أم نية واحدة للشهر كله، وتجديدها كل ليلة موافق للجميع.'],
    },
    src: src([BUKHARI, 1], [ABU_DAWUD, 2454], [TIRMIDHI, 730]),
    views: [islamqa(250286)],
  },
  {
    title: { fr: 'Le suhur, le repas avant l’aube', en: 'Suhur, the meal before dawn', ar: 'السحور' },
    text: {
      fr: ['Mangez et buvez avant l’aube, même un peu : ce repas est une bénédiction.', 'Arrêtez-vous à l’heure de Fajr.'],
      en: ['Eat and drink before dawn, even a little: there is a blessing in this meal.', 'Stop when Fajr begins.'],
      ar: ['تسحّر قبل الفجر ولو بالقليل، فإن في السحور بركة.', 'وأمسك عند دخول وقت الفجر.'],
    },
    src: src([BUKHARI, 1923], [MUSLIM, 1095]),
  },
  {
    title: { fr: 'De Fajr au coucher du soleil', en: 'From Fajr to sunset', ar: 'من الفجر إلى غروب الشمس' },
    text: {
      fr: ['Ne mangez pas, ne buvez pas et n’ayez pas de rapport conjugal.', 'Évitez aussi le mensonge, les insultes et les disputes. Si quelqu’un vous provoque, dites : « Je jeûne ».'],
      en: ['Do not eat, drink or have marital relations.', 'Also avoid lying, insults and arguments. If someone provokes you, say: “I am fasting.”'],
      ar: ['أمسك عن الطعام والشراب والجماع.', 'واجتنب الكذب والسب والخصام، وإن سابّك أحد فقل: «إني صائم».'],
    },
    verse: [2, 187],
    src: src([BUKHARI, 1903], [BUKHARI, 1904]),
  },
  {
    title: { fr: 'Rompre le jeûne, à l’heure de Maghrib', en: 'Breaking the fast, at Maghrib', ar: 'الإفطار عند المغرب' },
    text: {
      fr: ['Rompez le jeûne dès que le soleil est couché, sans attendre.', 'Commencez par des dattes, ou à défaut par de l’eau, puis priez Maghrib.', 'Le Prophète ﷺ disait alors :'],
      en: ['Break your fast as soon as the sun has set, without delay.', 'Start with dates, or water if you have none, then pray Maghrib.', 'The Prophet ﷺ would then say:'],
      ar: ['أفطر فور غروب الشمس ولا تؤخر.', 'وابدأ بالتمر، فإن لم تجد فبالماء، ثم صلِّ المغرب.', 'وكان النبي ﷺ يقول إذا أفطر:'],
    },
    duas: [{
      ar: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',
      ph: 'Dhahaba adh-dhama’u wabtallatil-‘uruqu, wa thabatal-ajru in sha’ Allah.',
      fr: 'La soif est partie, les veines sont abreuvées et la récompense est assurée, si Allah le veut.',
      en: 'The thirst has gone, the veins are moistened, and the reward is assured, if Allah wills.',
      src: src([ABU_DAWUD, 2357]),
    }],
    src: src([BUKHARI, 1957], [ABU_DAWUD, 2356]),
  },
  {
    title: { fr: 'La prière de nuit (tarawih)', en: 'The night prayer (tarawih)', ar: 'صلاة التراويح' },
    text: {
      fr: ['Après ‘Isha, priez à la mosquée ou chez vous. C’est recommandé, pas obligatoire.', 'Celui qui reste avec l’imam jusqu’à la fin a la récompense de toute une nuit de prière.'],
      en: ['After ‘Isha, pray at the mosque or at home. It is recommended, not obligatory.', 'Whoever stays with the imam until he finishes has the reward of a whole night of prayer.'],
      ar: ['صلِّ بعد العشاء في المسجد أو في بيتك، وهي سنة لا فرض.', 'ومن قام مع الإمام حتى ينصرف كُتب له قيام ليلة.'],
    },
    src: src([BUKHARI, 2009], [MUSLIM, 759], [TIRMIDHI, 806]),
  },
  {
    plain: true,
    title: { fr: 'Ce qui annule le jeûne', en: 'What breaks the fast', ar: 'مبطلات الصيام' },
    text: {
      fr: ['Manger ou boire volontairement, et ce qui en tient lieu, comme une perfusion nourrissante.',
        'Le rapport conjugal. C’est le plus grave : il faut rattraper le jour et aussi faire une expiation. Demandez à un imam.',
        'Une éjaculation provoquée.', 'Se faire vomir volontairement.', 'Les règles et les saignements qui suivent un accouchement, même juste avant le coucher du soleil.',
        'Le guide cité ajoute la saignée (hijama) et le don de sang. Les écoles diffèrent sur ce point.'],
      en: ['Eating or drinking on purpose, and whatever replaces it, such as a nourishing drip.',
        'Marital intercourse. This is the most serious: the day must be made up and an expiation is also due. Ask an imam.',
        'Ejaculation brought on deliberately.', 'Making oneself vomit.', 'Menstruation and bleeding after childbirth, even just before sunset.',
        'The guide cited adds cupping (hijama) and giving blood. The schools differ on this point.'],
      ar: ['الأكل والشرب عمدًا، وما كان بمعناهما كالإبر المغذية.', 'الجماع، وهو أعظمها: فيه القضاء والكفارة، فاسأل إمامًا.', 'إنزال المني باختياره.', 'التقيؤ عمدًا.',
        'خروج دم الحيض أو النفاس ولو قبيل الغروب.', 'وزاد الدليل المذكور الحجامة والتبرع بالدم، وقد اختلفت المذاهب في ذلك.'],
    },
    src: src([BUKHARI, 1936], [TIRMIDHI, 720], [BUKHARI, 304]),
    views: [islamqa(273415)],
  },
  {
    plain: true,
    title: { fr: 'Ce qui ne l’annule pas', en: 'What does not break it', ar: 'ما لا يفطّر' },
    text: {
      fr: ['Manger ou boire par oubli : arrêtez-vous dès que vous vous en souvenez et continuez votre jeûne.', 'Vomir sans le vouloir.',
        'Se réveiller en état de grande impureté : lavez-vous, le jeûne est valable.',
        'Selon le guide cité : se brosser les dents sans rien avaler, les gouttes pour les yeux et les oreilles (certaines écoles sont plus strictes si leur goût atteint la gorge), une piqûre qui ne nourrit pas, une prise de sang pour analyse.'],
      en: ['Eating or drinking out of forgetfulness: stop as soon as you remember and carry on fasting.', 'Vomiting without wanting to.',
        'Waking up in a state of major impurity: wash, the fast is valid.',
        'According to the guide cited: brushing your teeth without swallowing anything, eye and ear drops (some schools are stricter if their taste reaches the throat), an injection that does not nourish, a blood test.'],
      ar: ['الأكل أو الشرب ناسيًا: أمسك متى تذكرت وأتمّ صومك.', 'القيء من غير قصد.', 'من أصبح جنبًا اغتسل وصومه صحيح.',
        'وبحسب الدليل المذكور: السواك وفرشاة الأسنان من غير بلع، وقطرة العين والأذن (وبعض المذاهب تتحفظ إن وصل طعمها إلى الحلق)، والإبرة غير المغذية، وتحليل الدم.'],
    },
    src: src([BUKHARI, 1933], [TIRMIDHI, 720], [BUKHARI, 1926]),
    views: [islamweb(6028), islamqa(80208)],
  },
  {
    plain: true,
    title: { fr: 'Qui peut ne pas jeûner ?', en: 'Who may not fast?', ar: 'من يُرخَّص له في الفطر؟' },
    text: {
      fr: ['Le malade et le voyageur : ils rattrapent les jours plus tard.', 'La femme pendant ses règles ou après un accouchement : elle ne jeûne pas, puis elle rattrape les jours de jeûne, mais pas les prières.',
        'La personne âgée ou malade sans espoir de guérison, qui ne peut plus jeûner : elle nourrit un pauvre pour chaque jour.',
        'La femme enceinte ou qui allaite, si elle craint pour elle ou pour son enfant. Les écoles diffèrent sur la compensation : demandez à un imam.',
        'Si vous suivez un traitement, voyez avec votre médecin avant le Ramadan.'],
      en: ['The sick and the traveller: they make up the days later.', 'A woman during menstruation or after childbirth: she does not fast, then makes up the days of fasting, but not the prayers.',
        'An elderly person, or someone ill with no hope of recovery, who can no longer fast: they feed one poor person for each day.',
        'A pregnant or breastfeeding woman, if she fears for herself or her child. The schools differ on how she compensates: ask an imam.',
        'If you are under treatment, speak to your doctor before Ramadan.'],
      ar: ['المريض والمسافر، ويقضيان ما أفطراه.', 'الحائض والنفساء: لا تصومان، ثم تقضيان الصوم دون الصلاة.', 'الكبير والمريض الذي لا يُرجى برؤه إذا عجزا عن الصيام: يُطعمان عن كل يوم مسكينًا.',
        'الحامل والمرضع إذا خافتا على نفسيهما أو على الولد، وقد اختلفت المذاهب فيما يلزمهما، فاسأل إمامًا.', 'وإن كنت تتعالج فاستشر طبيبك قبل رمضان.'],
    },
    verse: [2, 185],
    src: src([MUSLIM, 335], [BUKHARI, 4505], [TIRMIDHI, 715]),
    views: [islamqa(49794)],
  },
  {
    plain: true,
    title: { fr: 'Rattraper les jours manqués', en: 'Making up missed days', ar: 'قضاء ما فات' },
    text: {
      fr: ['Jeûnez le même nombre de jours, avant le Ramadan suivant. Ils n’ont pas besoin de se suivre.'],
      en: ['Fast the same number of days, before the next Ramadan. They do not need to be consecutive.'],
      ar: ['صم عدد الأيام التي أفطرتها قبل رمضان التالي، ولا يلزم التتابع.'],
    },
    src: src([BUKHARI, 1950]),
  },
  {
    plain: true,
    title: { fr: 'La nuit du Destin (Laylat al-Qadr)', en: 'The Night of Decree (Laylat al-Qadr)', ar: 'ليلة القدر' },
    text: {
      fr: ['Cherchez-la dans les dix dernières nuits, surtout les nuits impaires : priez, lisez le Coran et invoquez Allah.'],
      en: ['Seek it in the last ten nights, especially the odd ones: pray, read the Quran and call upon Allah.'],
      ar: ['التمسها في العشر الأواخر وخاصة في الليالي الوتر، بالصلاة وقراءة القرآن والدعاء.'],
    },
    duas: [{
      when: { fr: '‘A’isha a demandé au Prophète ﷺ que dire cette nuit-là. Il lui a appris :', en: '‘A’ishah asked the Prophet ﷺ what to say on that night. He taught her:', ar: 'وسألت عائشة رضي الله عنها النبي ﷺ ما تقول فيها، فعلّمها:' },
      ar: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
      ph: 'Allahumma innaka ‘afuwwun tuhibbul-‘afwa fa‘fu ‘anni.',
      fr: 'Ô Allah, Tu es Celui qui pardonne et Tu aimes le pardon, alors pardonne-moi.',
      en: 'O Allah, You are the One who pardons and You love pardon, so pardon me.',
      src: src([IBN_MAJAH, 3850], [TIRMIDHI, 3513]),
    }],
    verse: [97, 1, 5],
    src: src([BUKHARI, 2017], [BUKHARI, 2014], [MUSLIM, 1169]),
  },
  {
    plain: true,
    title: { fr: 'Zakat al-fitr, avant la prière de l’Aïd', en: 'Zakat al-fitr, before the Eid prayer', ar: 'زكاة الفطر قبل صلاة العيد' },
    text: {
      fr: ['Elle est due pour chaque musulman, adulte ou enfant : un sa‘ de nourriture de base, soit environ 2,5 à 3 kg.', 'Elle doit être donnée avant la prière de l’Aïd.',
        'Les écoles diffèrent sur le fait de la donner en argent. Votre mosquée indique la manière et le montant.'],
      en: ['It is due for every Muslim, adult or child: one sa‘ of staple food, about 2.5 to 3 kg.', 'It must be given before the Eid prayer.',
        'The schools differ on giving it in money. Your mosque announces how and how much.'],
      ar: ['تجب عن كل مسلم، كبيرًا كان أو صغيرًا: صاع من قوت البلد، أي نحو 2.5 إلى 3 كغ.', 'وتُخرج قبل صلاة العيد.', 'وقد اختلفت المذاهب في إخراجها نقدًا، فاسأل مسجدك عن الطريقة والمقدار.'],
    },
    src: src([BUKHARI, 1503], [MUSLIM, 984], [ABU_DAWUD, 1609]),
    views: [islamqa(109734)],
  },
  {
    plain: true,
    title: { fr: 'Après le Ramadan', en: 'After Ramadan', ar: 'بعد رمضان' },
    text: {
      fr: ['Jeûner six jours du mois de Shawwal, après l’Aïd, est recommandé : c’est comme avoir jeûné toute l’année.', 'On ne jeûne pas le jour de l’Aïd.'],
      en: ['Fasting six days of the month of Shawwal, after Eid, is recommended: it is like having fasted the whole year.', 'One does not fast on the day of Eid.'],
      ar: ['يُستحب صيام ستة أيام من شوال بعد العيد، فهو كصيام الدهر.', 'ولا يُصام يوم العيد.'],
    },
    src: src([MUSLIM, 1164], [BUKHARI, 1990]),
  },
];
