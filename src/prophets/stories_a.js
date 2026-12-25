// Trilingual (FR / EN / AR) narrative summaries grounded strictly in the cited Quranic verses.
// Part A: Adam, Nuh, Ibrahim, Yusuf, Musa.
// Structure: id -> [ { refs: [[s, a, b], ...], fr: {t, p}, en: {t, p}, ar: {t, p} }, ... ]

export const STORIES_A = {
  adam: [
    {
      refs: [[2, 30, 34], [7, 11, 18]],
      fr: {
        t: '1. La création et le rang d’Adam',
        p: 'Le Coran rapporte qu’Allah annonça aux anges Son dessein d’établir un représentant sur la terre. Il façonna Adam, lui insuffla de Son esprit et lui enseigna les noms de toutes choses, révélant ainsi la place du savoir dans la vocation humaine. Lorsque les anges reçurent l’ordre de se prosterner devant Adam, tous obéirent sauf Iblis, qui s’enorgueillit de sa nature de feu et refusa de reconnaître la dignité accordée à l’être humain.',
      },
      en: {
        t: '1. Creation and the Honor of Adam',
        p: 'The Quran tells how Allah informed the angels that He would place a vicegerent on earth. He created Adam and taught him the names of all things, highlighting the place of knowledge in humanity’s trust. When the angels were commanded to prostrate to Adam, all obeyed except Iblis, who grew arrogant and refused out of pride.',
      },
      ar: {
        t: '١. الخلق وتكريم آدم',
        p: 'يخبرنا القرآن أن الله تعالى أعلم الملائكة بأنه جاعل في الأرض خليفة، فخلق آدم وعلّمه الأسماء كلها بيانًا لقيمة العلم في رسالة الإنسان. ولما أُمر الملائكة بالسجود لآدم سجدوا جميعًا إلا إبليس، أبى واستكبر وكان من الكافرين، فطُرد من الرحمة بسبب كبره وحسده.',
      },
    },
    {
      refs: [[2, 35, 36], [7, 19, 22], [20, 115, 121]],
      fr: {
        t: '2. Le jardin et l’épreuve de l’oubli',
        p: 'Adam et son épouse habitèrent le jardin avec une grande liberté : ils pouvaient jouir de ses biens, à la seule exception d’un arbre dont il leur était interdit d’approcher. Iblis usa de ruse et de serments trompeurs pour les amener à oublier l’avertissement. Ayant goûté de l’arbre, ils prirent immédiatement conscience de leur nudité et tentèrent de se couvrir des feuilles du jardin.',
      },
      en: {
        t: '2. The Garden and the Test of Forgetfulness',
        p: 'Adam and his wife lived in the garden in ease and abundance, free to partake of everything except a single tree they were told not to approach. Iblis whispered deceitfully and swore false oaths until they forgot the warning. After tasting from the tree, they became aware of their nakedness and began covering themselves with the leaves of the garden.',
      },
      ar: {
        t: '٢. الجنة وابتلاء النسيان',
        p: 'أسكن الله آدم وزوجه الجنة وأباح لهما من ثمارها ما شاءا، ونهاهما عن شجرة واحدة فقط. فوسوس لهما إبليس وأقسم لهما إنه من الناصحين حتى نسيا العهد وأكلا منها، فبدت لهما سوآتهما وطفقا يخصفان عليهما من ورق الجنة.',
      },
    },
    {
      refs: [[2, 37, 39], [7, 23, 25], [20, 122, 124]],
      fr: {
        t: '3. Le repentir et la descente sur terre',
        p: 'Contrairement à Iblis qui persista dans son orgueil, Adam et son épouse reconnurent humblement leur faute et implorèrent le pardon d’Allah. Allah accueillit leur repentir avec miséricorde. Il leur ordonna ensuite de descendre sur la terre, leur promettant qu’une guidance viendrait à eux : ceux qui la suivront ne connaîtront ni crainte ni tristesse.',
      },
      en: {
        t: '3. Repentance and Descent to Earth',
        p: 'Unlike Iblis, who clung to arrogance, Adam and his wife humbly admitted their wrong and begged Allah for forgiveness. Allah accepted their repentance with mercy. They were then sent to live on earth, accompanied by a promise: guidance would come to them, and whoever follows it shall have no fear nor grief.',
      },
      ar: {
        t: '٣. التوبة والهبوط إلى الأرض',
        p: 'على عكس إبليس الذي أصر على الكبر، اعترف آدم وزوجه بذنبهما وتضرّعا إلى الله طالبَين المغفرة والرحمة، فتلقّى آدم من ربه كلمات فتاب عليه. ثم أمرهم الله بالهبوط إلى الأرض، ووعدهم بأن يأتيهم منه هدى: فمن تبع هداه فلا خوف عليهم ولا هم يحزنون.',
      },
    },
    {
      refs: [[5, 27, 31], [7, 26, 27]],
      fr: {
        t: '4. La leçon des deux fils et la vigilance',
        p: 'Le Coran achève ce cycle fondateur avec le récit des deux fils d’Adam : l’offrande de l’un fut acceptée tandis que celle de l’autre ne le fut pas. Emporté par la jalousie, ce dernier commit le premier meurtre. Un corbeau grattant la terre lui montra ensuite comment ensevelir son frère. Ce récit rappelle la gravité de l’orgueil, la valeur de la vie humaine et l’importance de rester vigilant face aux ruses de Satan.',
      },
      en: {
        t: '4. The Lesson of the Two Sons',
        p: 'The Quran relates the story of Adam’s two sons: one offered a sacrifice that was accepted, while the other’s was not. Overcome by envy, the latter committed the first murder. Allah then sent a raven scratching the earth to show him how to bury his brother—a timeless reminder of the danger of envy, the sanctity of life, and vigilance against temptation.',
      },
      ar: {
        t: '٤. عبرة ابني آدم والحذر من الغواية',
        p: 'يذكر القرآن قصة ابني آدم حين قدّما قربانًا فتُقبّل من أحدهما ولم يُتقبّل من الآخر، فدفع الحسد أحدهما إلى قتل أخيه. فبعث الله غرابًا يبحث في الأرض ليريه كيف يواري سوءة أخيه. وفي ذلك تذكير بخطورة الحسد وعظمة حرمة النفس البشرية وضرورة الحذر من نزغات الشيطان.',
      },
    },
    {
      refs: [[2, 37, 38], [7, 23, 23], [5, 32, 32]],
      fr: {
        t: '5. Leçons pour notre quotidien',
        p: 'De l’histoire d’Adam, les savants soulignent trois repères essentiels : reconnaître ses erreurs et revenir aussitôt vers Allah avec humilité (tawba) plutôt que de les justifier par orgueil ; protéger son cœur de la jalousie qui brise les liens fraternels ; et préserver la dignité de toute vie humaine. Chaque chute suivie d’un repentir sincère ouvre la porte de la miséricorde.',
      },
      en: {
        t: '5. Lessons for Daily Life',
        p: 'Scholars draw three enduring lessons from Adam’s story: admit mistakes swiftly and turn back to Allah in humility (tawbah) instead of defending pride; guard the heart against envy that ruins brotherhood; and honor the sanctity of human life. Every stumble followed by sincere repentance opens the door of mercy.',
      },
      ar: {
        t: '٥. دروس لحياتنا اليومية',
        p: 'يستخلص العلماء من قصة آدم ثلاث قواعد عملية: المبادرة إلى التوبة والاعتراف بالخطأ بتواضع دون تبريرٍ أو كبر، وحماية القلب من الحسد الذي يقطع الأرحام، وتعظيم حرمة النفس الإنسانية. فكل زلةٍ يتبعها رجوع صادق تفتح باب الرحمة.',
      },
    },
  ],
  nuh: [
    {
      refs: [[71, 1, 12], [11, 25, 31], [29, 14, 14]],
      fr: {
        t: '1. Un appel patient durant des siècles',
        p: 'Nuh fut envoyé à un peuple qui s’était détourné du Créateur unique pour adorer des idoles. Jour et nuit, en public comme en secret, il les invita avec douceur à revenir vers Allah, à demander pardon et à reconnaître Sa puissance dans la création. Le Coran rappelle qu’il demeura parmi eux neuf cent cinquante ans, endurant les moqueries des notables qui méprisaient les humbles croyants.',
      },
      en: {
        t: '1. Centuries of Patient Calling',
        p: 'Nuh was sent to a people who had turned from the One Creator to worship idols. Day and night, publicly and privately, he called them gently back to Allah, urging them to seek forgiveness and reflect upon creation. The Quran states that he remained among them for nine hundred and fifty years, patiently bearing the mockery of elites who looked down on humble believers.',
      },
      ar: {
        t: '١. دعوة صابرة عبر القرون',
        p: 'أُرسل نوح عليه السلام إلى قومه بعد أن انحرفوا عن التوحيد وعبدوا الأصنام، فدعاهم ليلًا ونهارًا، سرًا وجهرًا، إلى عبادة الله وحده والاستغفار والتفكر في آيات الكون. ويذكر القرآن أنه لبث فيهم ألف سنة إلا خمسين عامًا، صابرًا على استهزاء الملأ الذين احتقروا المؤمنين الضعفاء.',
      },
    },
    {
      refs: [[11, 36, 39], [23, 26, 29], [54, 9, 12]],
      fr: {
        t: '2. La révélation et la construction de l’arche',
        p: 'Lorsqu’Allah révéla à Nuh qu’aucun autre membre de son peuple ne croirait désormais, Il lui ordonna de construire une arche sous Son regard et selon Ses instructions. Les notables de son peuple se moquaient en le voyant bâtir un navire loin de la mer, mais Nuh répondait avec calme et fermeté, certain de la promesse divine.',
      },
      en: {
        t: '2. Revelation and Building the Ark',
        p: 'When Allah revealed to Nuh that no more of his people would believe, He commanded him to build an ark under His watchful care and guidance. Passing chieftains mocked him for constructing a ship far from any sea, yet Nuh remained steadfast and composed, trusting entirely in Allah’s promise.',
      },
      ar: {
        t: '٢. الوحي وبناء السفينة',
        p: 'حين أوحى الله إلى نوح أنه لن يؤمن من قومه إلا من قد آمن، أمره بصنع الفلك بأعينه ووحيه. وكان الملأ من قومه كلما مرّوا به يسخرون منه وهو يصنع سفينة في اليابسة، فيرد عليهم بثبات ويقين بموعد الله.',
      },
    },
    {
      refs: [[11, 40, 44], [54, 11, 16]],
      fr: {
        t: '3. Le déluge et le salut des croyants',
        p: 'Lorsque le signe annoncé arriva, les portes du ciel s’ouvrirent et la terre fit jaillir des sources. Nuh fit embarquer un couple de chaque espèce ainsi que les croyants et sa famille, à l’exception de ceux contre qui la parole avait déjà été prononcée. Les vagues s’élevèrent comme des montagnes. Finalement, sur ordre d’Allah, la terre absorba ses eaux, le ciel cessa de pleuvoir et l’arche se posa paisiblement sur le mont Judi.',
      },
      en: {
        t: '3. The Flood and Deliverance',
        p: 'When the appointed sign arrived, the gates of the sky opened and springs burst forth from the earth. Nuh boarded a pair of every kind along with the believers and his family, except those already decreed otherwise. Waves towered like mountains until Allah commanded the earth to swallow its water and the sky to cease, and the ark came to rest upon Mount Judi.',
      },
      ar: {
        t: '٣. الطوفان ونجاة المؤمنين',
        p: 'عندما جاء أمر الله انفتحت أبواب السماء بماء منهمر وتفجرت الأرض عيونًا، فحمل نوح في السفينة من كل زوجين اثنين وأهله ومن آمن معه، وجرت بهم في موج كالجبال. ثم أمر الله الأرض أن تبلع ماءها والسماء أن تقلع، واستوت السفينة بسلام على الجودي.',
      },
    },
    {
      refs: [[11, 45, 49], [71, 26, 28]],
      fr: {
        t: '4. L’épreuve du fils et le rappel éternel',
        p: 'Au cœur du déluge, Nuh appela son fils resté à l’écart, mais celui-ci préféra chercher refuge sur une montagne. Pris de compassion paternelle, Nuh s’adressa à son Seigneur qui lui rappela que la véritable parenté spirituelle repose sur la foi et les œuvres droites. Nuh demanda immédiatement pardon et descendit de l’arche avec la paix et les bénédictions d’Allah.',
      },
      en: {
        t: '4. The Trial of His Son and Enduring Peace',
        p: 'Amid the rising waters, Nuh called out to his son who stood apart, yet the son chose to seek refuge on a mountain. Out of fatherly mercy, Nuh appealed to his Lord, who reminded him that true spiritual kinship rests on faith and righteous deeds. Nuh immediately sought forgiveness and disembarked in peace and blessings from Allah.',
      },
      ar: {
        t: '٤. ابتلاء الابن والسلام الدائم',
        p: 'نادى نوح ابنه وهو في معزل ليركب معهم، لكنه اختار اللجوء إلى جبل يعصمه من الماء. وتوجّه نوح إلى ربه برحمة الأبوة، فعلّمه الله أن القرابة الحقيقية تقوم على الإيمان والعمل الصالح، فاستغفر نوح فورًا ونزل من السفينة بسلام وبركات من الله.',
      },
    },
    {
      refs: [[71, 10, 12], [11, 29, 31]],
      fr: {
        t: '5. Leçons pour notre quotidien',
        p: 'Le parcours de Nuh enseigne la constance dans le bien sans céder au découragement face aux résultats lents, l’importance de l’istighfar (demande de pardon) comme source d’apaisement et de bénédiction, et le fait de ne jamais juger les gens à leur statut social mais à leur sincérité et leurs actes.',
      },
      en: {
        t: '5. Lessons for Daily Life',
        p: 'Nuh’s life teaches steady perseverance even when results come slowly, turning regularly to istighfar (seeking forgiveness) as a source of peace and blessing, and valuing people by their sincerity and deeds rather than social status.',
      },
      ar: {
        t: '٥. دروس لحياتنا اليومية',
        p: 'تعلّمنا قصة نوح الثبات على الخير رغم بطء الثمار، والمواظبة على الاستغفار بوصفه بابًا للطمأنينة والبركة، وعدم وزن الناس بمكانتهم الدنيوية بل بصدق قلوبهم وأعمالهم.',
      },
    },
  ],
  ibrahim: [
    {
      refs: [[6, 74, 83], [21, 51, 57]],
      fr: {
        t: '1. La recherche lucide du Créateur unique',
        p: 'Ibrahim grandit au sein d’un peuple adorateur d’idoles et d’astres, tandis que son propre père prenait part à ce culte. Avec intelligence et droiture, il invita les siens à réfléchir : une étoile, la lune ou le soleil qui déclinent et disparaissent ne sauraient être le Seigneur éternel. Il proclama alors son attachement pur à Celui qui a créé les cieux et la terre.',
      },
      en: {
        t: '1. A Clear-Sighted Search for the One Creator',
        p: 'Ibrahim grew up among people who worshipped idols and celestial bodies, with his own father taking part in that practice. With clarity and wisdom, he invited them to reflect: stars, moon, and sun that set and vanish cannot be the eternal Lord. He then declared his pure devotion to the Creator of the heavens and the earth.',
      },
      ar: {
        t: '١. البحث الصادق عن الخالق الواحد',
        p: 'نشأ إبراهيم عليه السلام في قوم يعبدون الأصنام والكواكب، فحاورهم بالحجة والمنطق ليتفكروا: إن الكوكب والقمر والشمس كلها تأفل وتغيب فلا تصلح أن تكون ربًا أبديًا، ثم أعلن توجّهه الخالص لرب السماوات والأرض.',
      },
    },
    {
      refs: [[21, 58, 70], [37, 91, 98]],
      fr: {
        t: '2. Les idoles et le feu refroidi',
        p: 'Pour montrer l’impuissance de leurs fausses divinités, Ibrahim brisa les idoles en ne laissant que la plus grande, puis mit son peuple face à sa propre contradiction : comment adorer ce qui ne parle ni ne protège ? Furieux, les siens préparèrent un immense bûcher pour le jeter dedans. Mais Allah ordonna au feu : « Ô feu, sois fraîcheur et paix pour Ibrahim ! »',
      },
      en: {
        t: '2. The Idols and the Cool Fire',
        p: 'To demonstrate the helplessness of their idols, Ibrahim broke them leaving only the largest, confronting his people with a plain question: how can you worship what cannot speak or defend itself? Enraged, they built a great furnace and cast him into it. Yet Allah commanded the fire: “O fire, be coolness and peace for Ibrahim.”',
      },
      ar: {
        t: '٢. تحطيم الأصنام والنار الباردة',
        p: 'أراد إبراهيم أن يُظهر لقومه عجز أصنامهم، فجعلها جذاذًا إلا كبيرًا لهم وواجههم بحقيقة تناقضهم. فغضبوا وأشعلوا له نارًا عظيمة وألقوه فيها، غير أن الله تعالى نصره بأمره: «يا نار كوني بردًا وسلامًا على إبراهيم».',
      },
    },
    {
      refs: [[2, 124, 129], [14, 35, 41]],
      fr: {
        t: '3. Les assises de la Maison et les invocations',
        p: 'Éprouvé par des commandements successifs qu’il accomplit tous avec fidélité, Ibrahim fut établi comme modèle pour l’humanité. Avec son fils Isma‘il, il éleva les fondations de la Maison sacrée (la Ka‘ba) à La Mecque, tout en priant humblement pour que leur œuvre soit agréée, que la cité demeure paisible et qu’un messager y soit envoyé pour enseigner le Livre et la sagesse.',
      },
      en: {
        t: '3. Raising the House and His Prayers',
        p: 'Tested through successive commands that he fulfilled faithfully, Ibrahim was made a leader and example for humankind. Together with his son Isma‘il, he raised the foundations of the Sacred House (the Ka‘ba) in Makkah, humbly praying that their work be accepted, that the city remain secure, and that a messenger be raised to teach the Book and wisdom.',
      },
      ar: {
        t: '٣. رفع القواعد والدعاء المبارك',
        p: 'ابتلى الله إبراهيم بكلمات فأتمّهن، فجعله للناس إمامًا. ورفع مع ابنه إسماعيل قواعد البيت الحرام في مكة، وهما يدعوان الله بتواضع أن يتقبل منهما، وأن يجعل البلد آمنًا، وأن يبعث فيهم رسولًا يتلو عليهم آياته ويعلمهم الكتاب والحكمة.',
      },
    },
    {
      refs: [[37, 100, 113], [11, 69, 73]],
      fr: {
        t: '4. La confiance totale et la descendance bénie',
        p: 'Lorsque Ibrahim vit en songe un ordre d’épreuve concernant son fils, il le consulta avec tendresse, et son fils répondit avec une foi sereine : « Fais ce qui t’est ordonné. » Tous deux ayant manifesté leur soumission sincère, Allah les délivra en rachetant le fils par un grand sacrifice. Il bénit Ibrahim en lui annonçant également Ishaq et Ya‘qub.',
      },
      en: {
        t: '4. Total Trust and a Blessed Lineage',
        p: 'When Ibrahim saw a dream testing him regarding his son, he consulted him with gentleness, and his son replied with serene faith: “Do as you are commanded.” Having both submitted wholeheartedly, Allah ransomed the son with a great sacrifice and honored Ibrahim further with the glad tidings of Ishaq and Ya‘qub.',
      },
      ar: {
        t: '٤. التسليم الكامل والذرية المباركة',
        p: 'حين رأى إبراهيم في المنام ما يدل على ابتلاء عظيم في ابنه، شاوره برفق فأجابه الابن بثبات وإيمان: «افعل ما تؤمر». فلما أسلما وأظهرا صدق الطاعة، فداه الله بذبح عظيم، وبارك عليه وبشّره بإسحاق ومن وراء إسحاق يعقوب.',
      },
    },
    {
      refs: [[2, 127, 128], [14, 40, 41], [19, 41, 47]],
      fr: {
        t: '5. Leçons pour notre quotidien',
        p: 'Ibrahim nous laisse un modèle d’équilibre rare : la douceur respectueuse dans le dialogue même en cas de désaccord profond (comme avec son père), l’humilité après chaque bonne action (« Seigneur, accepte-le de nous »), et le tawakkul (confiance apaisée en Allah) au cœur de chaque épreuve.',
      },
      en: {
        t: '5. Lessons for Daily Life',
        p: 'Ibrahim models a rare balance: gentle respect in dialogue even amid deep disagreement, humility after doing good (“Our Lord, accept this from us”), and calm trust in Allah (tawakkul) through every test.',
      },
      ar: {
        t: '٥. دروس لحياتنا اليومية',
        p: 'يقدّم إبراهيم قدوةً في التوازن: لين الخطاب واحترام الأب عند الخلاف، والتواضع بعد العمل الصالح وطلب القبول من الله («ربنا تقبّل منا»)، وصدق التوكل والطمأنينة في كل ابتلاء.',
      },
    },
  ],
  yusuf: [
    {
      refs: [[12, 4, 20]],
      fr: {
        t: '1. La vision des astres et le puits',
        p: 'Tout jeune, Yusuf confia à son père Ya‘qub un songe extraordinaire : onze étoiles, le soleil et la lune se prosternaient devant lui. Craignant la jalousie, son père lui conseilla de ne pas le raconter à ses frères. Malgré cela, l’envie les poussa à l’éloigner et à le jeter au fond d’un puits. Recueilli par une caravane de passage, il fut emmené en Égypte.',
      },
      en: {
        t: '1. The Vision of the Stars and the Well',
        p: 'As a young boy, Yusuf told his father Ya‘qub of a remarkable dream: eleven stars, the sun, and the moon prostrating to him. Sensing the risk of jealousy, his father advised him not to share it with his brothers. Even so, envy led them to cast him into a well, where a passing caravan found him and brought him to Egypt.',
      },
      ar: {
        t: '١. رؤيا الكواكب وغيابة الجب',
        p: 'رأى يوسف وهو صغير أحد عشر كوكبًا والشمس والقمر له ساجدين، فحذّره أبوه يعقوب من قصّ الرؤيا على إخوته خشية الحسد. ومع ذلك ألقاه إخوته في غيابة الجب، فالتقطته سيارة من المسافرين وأُخذ إلى مصر.',
      },
    },
    {
      refs: [[12, 21, 35]],
      fr: {
        t: '2. L’intégrité dans la maison et l’épreuve',
        p: 'Élevé avec soin dans une maison influente d’Égypte, Yusuf reçut sagesse et discernement. Confronté à une tentation pressante, il refusa avec fermeté par crainte et gratitude envers Allah. Bien que son innocence fût manifeste, il choisit avec noblesse de préserver sa foi et son honneur, et fut injustement emprisonné pendant plusieurs années.',
      },
      en: {
        t: '2. Integrity Amid Temptation',
        p: 'Raised in a prominent Egyptian household, Yusuf was granted wisdom and sound judgment. When faced with intense temptation, he refused firmly out of reverence and gratitude to Allah. Even though his innocence was clear, he chose steadfastness of faith over compromise and endured years of unjust imprisonment.',
      },
      ar: {
        t: '٢. العفة والثبات عند الفتنة',
        p: 'نشأ يوسف في بيت عزيز مصر وآتاه الله حكمًا وعلمًا. ولما تعرّض لفتنة شديدة استعصم بالله ورفض المعصية وفاءً لربه. ورغم ظهور براءته سُجن ظلمًا بضع سنين فصبر واحتسب.',
      },
    },
    {
      refs: [[12, 36, 57]],
      fr: {
        t: '3. La prison, les songes et l’élévation',
        p: 'Même en prison, Yusuf continua d’appeler ses compagnons à l’unicité d’Allah avec bonté et interpréta leurs rêves avec justesse. Plus tard, le roi eut un songe troublant sur sept années d’abondance suivies de sept années de sécheresse. Yusuf donna l’explication et un plan de prévoyance sage. Son innocence officiellement reconnue, il fut chargé des greniers et des ressources du pays.',
      },
      en: {
        t: '3. Prison, Dream Interpretation, and Authority',
        p: 'Even inside prison, Yusuf spoke gently of the One God and accurately interpreted his companions’ dreams. Later, the king dreamt of seven years of plenty followed by seven years of drought. Yusuf provided both the interpretation and a wise plan to preserve the harvest. Once his innocence was publicly cleared, he was entrusted with the treasuries of the land.',
      },
      ar: {
        t: '٣. السجن وتأويل الرؤى والتمكين',
        p: 'في السجن دعا يوسف صاحبيه إلى التوحيد بلطف وأوّل رؤياهما بصدق. وبعد سنوات رأى الملك رؤيا سبع سنين خصبة تليها سبع شداد، فقدّم يوسف التأويل وخطة الحكمة للتدبير. ولم يخرج حتى ثبتت براءته كاملة، ثم مُكّن في الأرض وأُنيطت به خزائنها.',
      },
    },
    {
      refs: [[12, 83, 101]],
      fr: {
        t: '4. Le pardon et l’accomplissement de la vision',
        p: 'Lorsque la famine amena ses frères en Égypte, Yusuf les reconnut sans se dévoiler aussitôt. Après avoir fait venir son jeune frère, il se fit connaître et choisit le pardon total au lieu de la vengeance : « Aucun reproche ne pèse sur vous aujourd’hui. » Puis ses parents le rejoignirent en Égypte et sa famille se prosterna en marque de respect : le songe de son enfance s’était pleinement réalisé.',
      },
      en: {
        t: '4. Forgiveness and Fulfillment of the Vision',
        p: 'When drought brought his brothers to Egypt, Yusuf recognized them while keeping his identity hidden for a time. Eventually, after his younger brother had joined him, he revealed himself and chose complete forgiveness over revenge: “No blame will there be upon you today.” His parents then joined him in Egypt, and his childhood vision stood fulfilled.',
      },
      ar: {
        t: '٤. العفو الكريم وتحقق الرؤيا',
        p: 'عندما جاء إخوته إلى مصر بسبب القحط عرفهم يوسف ولم يكشف عن نفسه فورًا. وبعد أن استقدم أخاه، عرّفهم بنفسه واختار العفو الجميل قائلًا: «لا تثريب عليكم اليوم». ثم قدم أبواه إلى مصر فاجتمع الشمل وتحقق تأويل رؤياه القديمة.',
      },
    },
    {
      refs: [[12, 90, 92], [12, 100, 101]],
      fr: {
        t: '5. Leçons pour notre quotidien',
        p: 'Sourate Yusuf est appelée « le plus beau récit » car elle parle directement à notre vie : résister aux tentations même loin du regard des autres, rester digne et utile dans l’épreuve (comme en prison), prévoir avec sagesse les moments difficiles, et choisir le pardon lorsque l’on a enfin le pouvoir de se venger.',
      },
      en: {
        t: '5. Lessons for Daily Life',
        p: 'Surah Yusuf speaks straight to everyday life: stay faithful when tempted out of sight, remain useful and dignified even during hardship, plan wisely for difficult seasons, and choose forgiveness when you finally hold the power to retaliate.',
      },
      ar: {
        t: '٥. دروس لحياتنا اليومية',
        p: 'تخاطب سورة يوسف واقعنا مباشرة: الثبات عند الفتنة في الخلوة، وبذل الخير والاحتساب في الشدة، وحسن التخطيط لمواجهة الأزمات، واختيار العفو الكريم عند المقدرة.',
      },
    },
  ],
  musa: [
    {
      refs: [[28, 3, 13], [20, 38, 40]],
      fr: {
        t: '1. Le fleuve, la sœur de Musa et le retour vers sa mère',
        p: 'À une époque où Pharaon opprimait les enfants d’Israël et faisait périr les nouveau-nés garçons, Allah inspira à la mère de Musa de le déposer dans un coffret sur le fleuve, lui promettant de le lui rendre. Recueilli par le palais de Pharaon, le bébé refusa toutes les nourrices qu’on lui présenta. Alors sa sœur, qui le suivait discrètement sur l’ordre de sa mère, s’avança avec sagesse et proposa une famille qui prendrait soin de lui avec dévouement : ainsi Musa fut rendu à sa propre mère pour être nourri et rassuré sous la protection d’Allah.',
      },
      en: {
        t: '1. The River, His Sister, and Returning to His Mother',
        p: 'When Pharaoh oppressed the Children of Israel and killed newborn boys, Allah inspired Musa’s mother to place him in a chest upon the river with a promise to return him. Taken into Pharaoh’s palace, the infant refused every wet nurse offered to him. His sister—quietly watching from afar—stepped forward wisely and offered a caring household to nurse him, reuniting Musa with his own mother under Allah’s protection.',
      },
      ar: {
        t: '١. اليمّ وأخت موسى وردّه إلى أمه',
        p: 'حين كان فرعون يستضعف بني إسرائيل ويذبح أبناءهم، أوحى الله إلى أم موسى أن تضعه في التابوت وتلقيه في اليم ووعدها بردّه إليها. التقطه آل فرعون، وحرّم الله عليه المراضع فلم يقبل ثدي أي امرأة. وكانت أخته تتبعه عن بُعد بحذر، فأقبلت بحكمة واقترحت أهل بيت يكفلونه وينصحون له، فُرِدّ موسى إلى أمه كي تقرّ عينها ولا تحزن.',
      },
    },
    {
      refs: [[20, 9, 48], [28, 15, 35]],
      fr: {
        t: '2. Madyan, la vallée sacrée de Tuwa et la mission',
        p: 'Devenu adulte, Musa porta secours à un homme opprimé et causa involontairement la mort de l’agresseur ; il implora aussitôt le pardon d’Allah puis quitta l’Égypte vers Madyan, où il aida deux jeunes femmes et fonda un foyer. Des années plus tard, apercevant un feu près du mont, il entendit la parole d’Allah dans la vallée sacrée de Tuwa : il reçut la mission d’aller parler à Pharaon « avec douceur ». Musa pria Allah de lui élargir la poitrine, de délier sa langue et de lui adjoindre son frère Harun.',
      },
      en: {
        t: '2. Madyan, the Sacred Valley, and the Mission',
        p: 'As an adult, Musa came to the aid of an oppressed man and unintentionally caused his attacker’s death; he immediately begged Allah’s forgiveness and left Egypt for Madyan, where he generously helped two women water their flock and started a family. Years later, drawn toward a fire on the mountainside, Allah spoke directly to him in the sacred valley of Tuwa and sent him to address Pharaoh gently. Musa prayed for an expanded heart, clarity of speech, and the help of his brother Harun.',
      },
      ar: {
        t: '٢. مدين والوادي المقدس وبداية الرسالة',
        p: 'لما بلغ موسى أشده استغاثه رجل على عدوه فوكزه فقضى عليه دون قصد، فاستغفر الله فورًا ثم خرج إلى مدين حيث أحسن إلى المرأتين وتزوّج وأقام. وبعد سنوات أبصر نارًا جانب الطور فكلّمه الله في الوادي المقدس طوى، وأرسله إلى فرعون ليخاطبه بقولٍ ليّن. فدعا موسى ربه أن يشرح صدره ويحلل عقدة من لسانه ويجعل أخاه هارون وزيرًا له.',
      },
    },
    {
      refs: [[26, 34, 68], [7, 136, 145]],
      fr: {
        t: '3. Les signes, la mer ouverte et les Tablettes',
        p: 'Devant l’arrogance de Pharaon, les signes clairs manifestèrent la vérité, au point que les magiciens eux-mêmes se prosternèrent en croyants. Lorsque Musa quitta l’Égypte de nuit avec son peuple, la mer s’ouvrit miraculeusement devant eux tandis que Pharaon et son armée furent engloutis. Plus tard, au rendez-vous de quarante nuits sur le mont, Musa reçut les Tablettes contenant guidance et lumière.',
      },
      en: {
        t: '3. Clear Signs, the Parted Sea, and the Tablets',
        p: 'Faced with Pharaoh’s arrogance, clear signs unveiled the truth until even Pharaoh’s own magicians fell in prostration believing. When Musa led his people out of Egypt by night, the sea parted to save them while Pharaoh’s army was drowned. Later, after forty nights at the mountain, Musa received the Tablets bearing guidance and mercy.',
      },
      ar: {
        t: '٣. الآيات وانشقاق البحر والألواح',
        p: 'أمام طغيان فرعون أظهر الله الآيات البيّنات حتى خرّ السحرة ساجدين مؤمنين. ولما خرج موسى بقومه ليلًا انفلق لهم البحر فنجوا، بينما غرق فرعون وجنوده. وبعد ميقات أربعين ليلة عند الطور آتاه الله الألواح فيها هدى وموعظة.',
      },
    },
    {
      refs: [[20, 83, 98], [7, 148, 154]],
      fr: {
        t: '4. L’épreuve du veau d’or et As-Samiri',
        p: 'Pendant que Musa séjournait sur le mont, un homme nommé As-Samiri profita de son absence pour fondre les bijoux du peuple et façonner la statue d’un veau qui émettait un mugissement. Malgré les avertissements fermes de Harun, une grande partie du peuple se laissa égarer. De retour bouleversé, Musa reprocha leur faiblesse, écouta les explications de Harun avec lucidité, puis pria pour le pardon des repentants et mit fin à l’idole.',
      },
      en: {
        t: '4. The Trial of the Golden Calf and As-Samiri',
        p: 'While Musa was away at the mountain, As-Samiri collected the people’s ornaments and fashioned a golden calf that produced a lowing sound, leading many astray despite Harun’s urgent warnings. Returning in deep grief, Musa confronted the error, listened to Harun’s explanation, prayed for forgiveness for the repentant, and put an end to the idol.',
      },
      ar: {
        t: '٤. فتنة العجل والسامري',
        p: 'في أثناء غياب موسى عند الميقات، صنع السامري لهم عجلًا من الحليّ له خوار وفتنهم به رغم تحذير هارون المتكرر. فلما رجع موسى غضبان أسِفًا واجه قومه بخطئهم، وسمع عذر أخيه هارون، ثم دعا بالمغفرة للتائبين وأحرق العجل ونسفه في اليم.',
      },
    },
    {
      refs: [[18, 60, 82]],
      fr: {
        t: '5. Le voyage en quête de savoir (Al-Khidr)',
        p: 'Sourate Al-Kahf rapporte le voyage de Musa à la rencontre d’un serviteur d’Allah doté d’une science particulière. À travers trois événements qui parurent d’abord incompréhensibles, Musa apprit la patience et l’humilité face à la sagesse divine : ce que nous voyons comme une épreuve immédiate cache parfois une protection profonde que seul Allah embrasse.',
      },
      en: {
        t: '5. A Journey of Humility and Wisdom',
        p: 'Surah Al-Kahf recounts Musa’s journey to meet a righteous servant endowed with special knowledge. Through three events that initially seemed baffling, Musa learned patience and humility before divine wisdom: what appears troubling at first sight may conceal a deeper mercy known fully only to Allah.',
      },
      ar: {
        t: '٥. رحلة التواضع وطلب العلم',
        p: 'تحكي سورة الكهف رحلة موسى للقاء عبدٍ صالح آتاه الله علمًا من لدنه. ومن خلال ثلاثة مواقف بدت في ظاهرها غريبة، تعلّم موسى الصبر والتواضع أمام حكمة الله التي قد تخفى في اللحظة الأولى ثم تظهر رحمتها لاحقًا.',
      },
    },
    {
      refs: [[20, 25, 28], [20, 44, 46], [28, 24, 24]],
      fr: {
        t: '6. Leçons pour notre quotidien',
        p: 'La vie de Musa nous rappelle d’unir courage et douceur dans la parole (comme face à Pharaon), de multiplier les invocations simples dans le besoin (« Seigneur, j’ai grand besoin de tout bien que Tu feras descendre vers moi »), de ne jamais suivre aveuglément la foule face aux illusions (le veau d’or), et de garder l’humilité de continuer à apprendre toute sa vie.',
      },
      en: {
        t: '6. Lessons for Daily Life',
        p: 'Musa’s journey reminds us to pair courage with gentle speech, make sincere prayers in times of need (“My Lord, I am in need of whatever good You send down to me”), resist blindly following crowds into illusion, and stay humble enough to keep learning.',
      },
      ar: {
        t: '٦. دروس لحياتنا اليومية',
        p: 'تعلمنا سيرة موسى الجمع بين الشجاعة ولين القول، والإكثار من الدعاء الصادق عند الحاجة («رب إني لما أنزلت إلي من خير فقير»)، والحذر من الانسياق خلف القطيع والفتن، والتواضع الدائم في طلب العلم.',
      },
    },
  ],
};
