// Fiqh al-'Ibadat reference guide organized by the 4 Sunni legal schools (madhahib).
// Concise educational reminders only — does not replace a teacher or primary book of the school.

export const MADHHABS = [
  { id: 'hanafi', fr: 'Hanafite', en: 'Hanafi', ar: 'الحنفي', imam: 'Abū Ḥanīfa' },
  { id: 'maliki', fr: 'Malikite', en: 'Maliki', ar: 'المالكي', imam: 'Mālik ibn Anas' },
  { id: 'shafii', fr: 'Chafiite', en: 'Shafi‘i', ar: 'الشافعي', imam: 'Ash-Shāfi‘ī' },
  { id: 'hanbali', fr: 'Hanbalite', en: 'Hanbali', ar: 'الحنبلي', imam: 'Aḥmad ibn Ḥanbal' },
];

export const FIQH_TOPICS = [
  {
    id: 'taharah',
    fr: { title: 'Purification (At-Taharah)', sub: 'Les piliers du wudu et principaux points par école' },
    en: { title: 'Purification (At-Taharah)', sub: 'Pillars of wudu and key differences by school' },
    ar: { title: 'الطهارة', sub: 'فرائض الوضوء وأبرز الفروق بين المذاهب' },
    consensus: {
      fr: 'Consensus coranique (5:6) : lavage du visage, des avant-bras jusqu’aux coudes inclus, essuyage de la tête et lavage des pieds jusqu’aux chevilles incluses.',
      en: 'Quranic consensus (5:6): washing the face, arms including elbows, wiping the head, and washing the feet including ankles.',
      ar: 'القدر المتفق عليه قرآنيًا (5:6): غسل الوجه، وغسل اليدين مع المرفقين، ومسح الرأس، وغسل الرجلين مع الكعبين.',
    },
    schools: {
      hanafi: {
        fr: [
          '4 piliers (fard) : visage, bras, quart de la tête, pieds. L’intention (niyya) est une sunna appuyée (condition pour le tayammum).',
          'Ordre (tartib) et continuité (muwalat) : sunnas recommandées.',
          'Le saignement abondant qui s’écoule annule le wudu.',
          'Le simple contact peau à peau avec une femme (sans rapport) n’annule pas le wudu.',
        ],
        en: [
          '4 obligatory acts (fard): face, arms, a quarter of the head, feet. Intention (niyyah) is an emphasized sunnah (required for tayammum).',
          'Sequence (tartib) and continuity (muwalat) are recommended sunnahs.',
          'Flowing blood from a wound breaks wudu.',
          'Simple skin contact with a spouse does not break wudu.',
        ],
        ar: [
          'فرائض الوضوء 4: الوجه، اليدان، ربع الرأس، الرجلان. والنية سنة مؤكدة (وشرط في التيمم).',
          'الترتيب والموالاة من السنن المؤكدة.',
          'خروج الدم السائل من الجسد ينقض الوضوء.',
          'مجرد لمس المرأة لا ينقض الوضوء.',
        ],
      },
      maliki: {
        fr: [
          '7 piliers (fard) : intention, visage, bras, totalité de la tête, pieds, friction (dalk) et continuité (muwalat).',
          'L’ordre (tartib) est une sunna.',
          'Toucher le sexe directement (sans barrière) avec la paume annule le wudu ; le saignement ne l’annule pas.',
          'Toucher une personne du sexe opposé avec désir (ou en y trouvant plaisir) annule le wudu.',
        ],
        en: [
          '7 obligatory acts: intention, face, arms, the entire head, feet, rubbing (dalk), and continuity (muwalat).',
          'Sequence (tartib) is a sunnah.',
          'Bleeding does not break wudu.',
          'Touching the opposite sex with desire (or finding pleasure) breaks wudu.',
        ],
        ar: [
          'فرائض الوضوء 7: النية، الوجه، اليدان، مسح جميع الرأس، الرجلان، الدلك، والموالاة.',
          'الترتيب سنة في الوضوء.',
          'خروج الدم لا ينقض الوضوء.',
          'لمس المرأة بشهوة أو وجود لذة ينقض الوضوء.',
        ],
      },
      shafii: {
        fr: [
          '6 piliers (rukn) : intention, visage, bras, une partie de la tête (même minime), pieds et ordre strict (tartib).',
          'La continuité (muwalat) est une sunna.',
          'Tout contact peau à peau direct entre un homme et une femme non-mahram (épouse comprise) annule le wudu.',
          'Le saignement d’une blessure n’annule pas le wudu.',
        ],
        en: [
          '6 pillars: intention, face, arms, part of the head, feet, and strict sequence (tartib).',
          'Continuity (muwalat) is a sunnah.',
          'Direct skin-to-skin contact between a man and a non-mahram woman (spouse included) breaks wudu.',
          'Bleeding from a wound does not break wudu.',
        ],
        ar: [
          'أركان الوضوء 6: النية، الوجه، اليدان، بعض الرأس، الرجلان، والترتيب.',
          'الموالاة سنة.',
          'تلاقي البشرتين بين الرجل والمرأة الأجنبية (ومنها الزوجة) ينقض الوضوء.',
          'خروج الدم من غير السبيلين لا ينقض الوضوء.',
        ],
      },
      hanbali: {
        fr: [
          '6 piliers (fard) : visage (dont rinçage bouche et nez), bras, totalité de la tête (dont oreilles), pieds, ordre (tartib) et continuité (muwalat).',
          'L’intention (niyya) est une condition de validité.',
          'Manger de la viande de chameau annule le wudu.',
          'Toucher son conjoint n’annule le wudu que s’il y a désir.',
        ],
        en: [
          '6 obligatory acts: face (including mouth and nose), arms, entire head (including ears), feet, sequence (tartib), and continuity (muwalat).',
          'Intention (niyyah) is a condition of validity.',
          'Eating camel meat breaks wudu.',
          'Touching a spouse breaks wudu only when accompanied by desire.',
        ],
        ar: [
          'فروض الوضوء 6: الوجه (مع المضمضة والاستنشاق)، اليدان، جميع الرأس (مع الأذنين)، الرجلان، الترتيب، والموالاة.',
          'النية شرط لصحة الوضوء.',
          'أكل لحم الإبل ينقض الوضوء.',
          'لمس المرأة بشهوة ينقض الوضوء.',
        ],
      },
    },
  },
  {
    id: 'salah',
    fr: { title: 'La Prière (As-Salah)', sub: 'Repères pratiques selon votre école' },
    en: { title: 'Prayer (As-Salah)', sub: 'Practical points according to your school' },
    ar: { title: 'الصلاة', sub: 'أهم الفروق العملية حسب المذهب' },
    consensus: {
      fr: 'Les 5 prières obligatoires quotidiennes, leur orientation vers la Qibla, les conditions de validité (pureté, temps, couverture) et les grands piliers (takbir, récitation, ruku‘, sujud, assise finale) font l’unanimité.',
      en: 'The 5 daily obligatory prayers, facing the Qibla, core conditions (purity, time, covering), and main pillars (takbir, recitation, bowing, prostration, final sitting) are agreed upon.',
      ar: 'الصلوات الخمس، استقبال القبلة، شروط الصحة، والأركان الكبرى (تكبيرة الإحرام، القراءة، الركوع، السجود، الجلوس الأخير) محل إجماع.',
    },
    schools: {
      hanafi: {
        fr: [
          'Mains placées sous le nombril (hommes) ou sur la poitrine (femmes) ; on lève les mains uniquement au takbir d’entrée.',
          'La basmala se récite à voix basse avant Al-Fatiha.',
          '« Amin » se dit à voix basse.',
          'La prière du Witr est wajib (3 unités avec Qunut avant le ruku‘ de la 3ᵉ).',
        ],
        en: [
          'Hands placed below the navel (men) or on the chest (women); raised only at the opening takbir.',
          'Basmala is recited silently before Al-Fatihah.',
          '“Amin” is said silently.',
          'Witr prayer is wajib (3 rak‘ahs with Qunut before bowing in the 3rd).',
        ],
        ar: [
          'وضع اليدين تحت السرة (للرجال)، ورفعهما عند تكبيرة الإحرام فقط.',
          'قراءة البسملة سرًا قبل الفاتحة.',
          'قول «آمين» سرًا.',
          'صلاة الوتر واجبة (3 ركعات بقنوت قبل الركوع في الثالثة).',
        ],
      },
      maliki: {
        fr: [
          'Position de référence (mashhur) : bras le long du corps (sadl) — le qabd est aussi rapporté.',
          'Pas de basmala récitée avant Al-Fatiha dans la prière obligatoire.',
          'Qunut recommandé à voix basse avant le ruku‘ de la 2ᵉ unité du Subh.',
          'Le Witr est une sunna appuyée (1 unité précédée du Shaf‘).',
        ],
        en: [
          'Well-known position (mashhur): hands resting at the sides (sadl); clasping is also narrated.',
          'Basmala is not recited aloud or silently before Al-Fatihah in obligatory prayers.',
          'Qunut is recommended silently before bowing in the 2nd rak‘ah of Fajr.',
          'Witr is an emphasized sunnah (1 rak‘ah preceded by Shaf‘).',
        ],
        ar: [
          'المشهور إرسال اليدين في القيام (السدل)، ورُوي القبض أيضًا.',
          'ترك قراءة البسملة في الفريضة.',
          'يُندب القنوت سرًا قبل الركوع في الركعة الثانية من الصبح.',
          'الوتر سنة مؤكدة (ركعة واحدة بعد الشفع).',
        ],
      },
      shafii: {
        fr: [
          'Mains au-dessus du nombril (sous la poitrine) ; lever les mains au takbir d’entrée, avant/après le ruku‘ et en se levant pour la 3ᵉ unité.',
          'La basmala est un verset d’Al-Fatiha : récitée à voix haute dans les prières à voix haute.',
          'Al-Fatiha est obligatoire pour l’imam comme pour celui qui prie derrière lui.',
          'Qunut recommandé après le ruku‘ de la 2ᵉ unité du Subh.',
        ],
        en: [
          'Hands placed above the navel (below chest); raised at opening, before/after ruku‘, and rising from the first tashahhud.',
          'Basmala is part of Al-Fatihah and recited aloud in loud prayers.',
          'Al-Fatihah is obligatory for both imam and follower.',
          'Qunut is recommended after bowing in the 2nd rak‘ah of Fajr.',
        ],
        ar: [
          'وضع اليدين تحت الصدر وفوق السرة، ورفعهما عند الإحرام والركوع والرفع والقيام للثالثة.',
          'البسملة آية من الفاتحة ويُجهر بها في الصلاة الجهرية.',
          'قراءة الفاتحة واجبة على الإمام والمأموم.',
          'يُسن القنوت بعد الركوع في الركعة الثانية من الصبح.',
        ],
      },
      hanbali: {
        fr: [
          'Mains sous ou au-dessus du nombril ; lever les mains au takbir d’entrée, avant/après le ruku‘ et au lever de la 3ᵉ unité.',
          'La basmala est récitée à voix basse.',
          'La récitation de l’imam suffit pour celui qui suit dans les prières à voix haute.',
          'Le Witr est une sunna appuyée (1, 3… jusqu’à 11 unités, avec Qunut après le ruku‘).',
        ],
        en: [
          'Hands placed below or above the navel; raised at opening, before/after ruku‘, and rising to the 3rd rak‘ah.',
          'Basmala is recited silently.',
          'The imam’s loud recitation suffices for followers.',
          'Witr is an emphasized sunnah (odd number with Qunut after bowing).',
        ],
        ar: [
          'وضع اليدين تحت السرة أو فوقها، ورفعهما عند الإحرام والركوع والرفع.',
          'قراءة البسملة سرًا.',
          'قراءة الإمام الجهرية تُجزئ عن المأموم.',
          'الوتر سنة مؤكدة مع القنوت بعد الركوع.',
        ],
      },
    },
  },
  {
    id: 'siyam',
    fr: { title: 'Le Jeûne (As-Siyam)', sub: 'Règles de base du mois de Ramadan' },
    en: { title: 'Fasting (As-Siyam)', sub: 'Essential rulings for Ramadan' },
    ar: { title: 'الصيام', sub: 'أحكام صيام رمضان الأساسية' },
    consensus: {
      fr: 'S’abstenir de manger, boire et avoir des rapports intimes de l’aube véritable (fajr) au coucher du soleil (maghrib) avec intention sincère.',
      en: 'Abstaining from food, drink, and marital relations from true dawn (fajr) until sunset (maghrib) with sincere intention.',
      ar: 'الإمساك عن الطعام والشراب والجماع من طلوع الفجر الصادق إلى غروب الشمس مع النية.',
    },
    schools: {
      hanafi: {
        fr: ['L’intention de Ramadan peut être formulée jusqu’à la mi-journée légale, à mi-temps entre l’aube et le coucher du soleil, donc un peu avant midi solaire (si rien n’a rompu le jeûne).', 'Le jeûne rompu délibérément par nourriture/boisson ou rapport entraîne rattrapage + expiation (kaffara).'],
        en: ['Intention for Ramadan may be made until the Islamic midday (halfway between dawn and sunset, a little before solar noon) if nothing broke the fast.', 'Deliberate breaking by food, drink, or relations requires make-up plus expiation (kaffarah).'],
        ar: ['يصح تبييت نية رمضان أو تجديدها قبل الضحوة الكبرى إن لم يقع مفطّر.', 'الإفطار عمدًا بالأكل أو الشرب أو الجماع يوجب القضاء والكفارة.'],
      },
      maliki: {
        fr: ['Une seule intention en début de mois suffit pour tout Ramadan (tant qu’il n’est pas interrompu).', 'L’expiation (kaffara) s’applique à la rupture volontaire par nourriture, boisson ou rapport sans excuse.'],
        en: ['One intention at the start of Ramadan suffices for the whole month if uninterrupted.', 'Expiation (kaffarah) applies to deliberate breaking by food, drink, or relations without excuse.'],
        ar: ['تكفي نية واحدة في أول ليلة لجميع الشهر ما لم ينقطع الصوم بعذر.', 'تجب الكفارة والقضاء على من أفطر عمدًا دون عذر بأكل أو شرب أو جماع.'],
      },
      shafii: {
        fr: ['L’intention doit être renouvelée chaque nuit avant l’aube pour chaque jour de Ramadan.', 'La kaffara majeure ne s’applique qu’au rapport intime volontaire en journée ; sinon seul le rattrapage s’impose.'],
        en: ['Intention must be renewed each night before dawn for each day of Ramadan.', 'Major expiation (kaffarah) applies only to deliberate marital relations; other breaks require make-up.'],
        ar: ['يجب تبييت النية لكل ليلة من ليالي رمضان قبل الفجر.', 'تجب الكفارة الكبرى في الجماع العمد نهارًا فقط، وما سواه يوجب القضاء.'],
      },
      hanbali: {
        fr: ['L’intention doit être formulée chaque nuit avant l’aube pour un jeûne obligatoire.', 'La kaffara majeure s’applique principalement au rapport intime volontaire en journée.'],
        en: ['Intention must be set each night before dawn for an obligatory fast.', 'Major expiation (kaffarah) applies specifically to deliberate daytime marital relations.'],
        ar: ['يجب تبييت النية لكل يوم من الفريضة قبل الفجر.', 'تجب الكفارة الكبرى في الجماع العمد نهار رمضان.'],
      },
    },
  },
  {
    id: 'zakah',
    fr: { title: 'L’Aumône légale (Az-Zakah)', sub: 'Repères sur le nisab et l’année lunaire' },
    en: { title: 'Almsgiving (Az-Zakah)', sub: 'Core rulings on nisab and lunar year' },
    ar: { title: 'الزكاة', sub: 'أحكام النصاب والحول' },
    consensus: {
      fr: '2,5 % sur l’épargne et les biens monétaires ayant atteint le seuil minimal (nisab) et conservés pendant une année lunaire complète (hawl).',
      en: '2.5% on qualifying savings and liquid wealth meeting the minimum threshold (nisab) for one complete lunar year (hawl).',
      ar: '2.5% على الأموال النقدية والمدخرات التي بلغت النصاب وحال عليها الحول القمري.',
    },
    schools: {
      hanafi: {
        fr: ['Les bijoux en or et en argent portés par les femmes sont soumis à la zakat.', 'Référence classique pour le nisab monétaire : souvent le plus bas des deux seuils (argent), par prudence envers les pauvres.'],
        en: ['Gold and silver jewelry worn regularly is subject to zakat.', 'Monetary nisab is traditionally tied to the lower threshold (silver) to benefit the poor.'],
        ar: ['تجب الزكاة في حليّ الذهب والفضة ولو كان للاستعمال.', 'يُحتاط بنصاب الفضة غالبًا رعايةً لمصلحة الفقراء.'],
      },
      maliki: {
        fr: ['Les bijoux portés pour un usage normal licite ne sont pas soumis à la zakat.', 'La dette est déduite si la personne ne possède pas d’autres biens non zakatables couvrant cette dette.'],
        en: ['Permissible jewelry worn regularly is exempt from zakat.', 'Debt is deducted only if one lacks non-zakatable assets covering it.'],
        ar: ['لا زكاة في الحليّ المباح المعدّ للاستعمال.', 'تُخصم الديون إذا لم يكن عنده عروض تفي بها.'],
      },
      shafii: {
        fr: ['Les bijoux portés pour un usage licite habituel sont exemptés de zakat.', 'La dette ne dispense pas de la zakat sur les biens possédés si le reste atteint le nisab.'],
        en: ['Lawful jewelry worn regularly is exempt from zakat.', 'Debts do not automatically cancel zakat on existing qualifying wealth.'],
        ar: ['لا زكاة في الحليّ المباح للاستعمال المعتاد.', 'الدين لا يمنع وجوب الزكاة في المال المملوك عند توافر الشروط.'],
      },
      hanbali: {
        fr: ['Les bijoux portés pour un usage habituel sont exemptés selon l’avis retenu de l’école.', 'Les dettes exigibles peuvent être déduites du montant zakatable.'],
        en: ['Worn permissible jewelry is exempt in the adopted view of the school.', 'Due debts are deducted from zakatable wealth.'],
        ar: ['المذهب إعفاء الحليّ المباح المعدّ للاستعمال.', 'تُخصم الديون الحالة من وعاء الزكاة.'],
      },
    },
  },
  {
    id: 'hajj',
    fr: { title: 'Le Pèlerinage (Al-Hajj)', sub: 'Les piliers incontournables du Hajj' },
    en: { title: 'Pilgrimage (Al-Hajj)', sub: 'Essential pillars of Hajj' },
    ar: { title: 'الحج', sub: 'أركان الحج الأساسية' },
    consensus: {
      fr: 'Obligatoire une fois dans la vie pour tout musulman adulte qui en a la capacité physique et financière. Tous s’accordent sur le stationnement à ‘Arafat (le pilier central) et le Tawaf al-Ifada.',
      en: 'Obligatory once in a lifetime for every adult Muslim physically and financially able. All agree on standing at ‘Arafah and Tawaf al-Ifadah.',
      ar: 'فرض مرة في العمر على المستطيع ماليًا وبدنيًا، والوقوف بعرفة وطواف الإفاضة محل إجماع.',
    },
    schools: {
      hanafi: {
        fr: ['2 piliers (fard) : ‘Arafat et Tawaf al-Ifada. L’Ihram est une condition de validité.', 'Le Sa‘i (Safa/Marwa) est wajib (réparable par un sacrifice en cas d’oubli).'],
        en: ['2 pillars: ‘Arafah and Tawaf al-Ifadah. Ihram is a condition of validity.', 'Sa‘i is wajib (can be compensated if missed).'],
        ar: ['ركنان: الوقوف بعرفة وطواف الإفاضة، والإحرام شرط صحة.', 'السعي واجب يُجبر بالدم عند تركه.'],
      },
      maliki: {
        fr: ['4 piliers : Ihram, ‘Arafat, Tawaf al-Ifada et Sa‘i.', 'La ‘Umra est une sunna appuyée.'],
        en: ['4 pillars: Ihram, ‘Arafah, Tawaf al-Ifadah, and Sa‘i.', '‘Umrah is an emphasized sunnah.'],
        ar: ['أربعة أركان: الإحرام، الوقوف بعرفة، طواف الإفاضة، والسعي.', 'العمرة سنة مؤكدة.'],
      },
      shafii: {
        fr: ['6 piliers : Ihram, ‘Arafat, Tawaf al-Ifada, Sa‘i, rasage/coupe des cheveux (halq/taqsir) et ordre entre la majorité des rites.', 'La ‘Umra est obligatoire une fois dans la vie.'],
        en: ['6 pillars: Ihram, ‘Arafah, Tawaf al-Ifadah, Sa‘i, shaving/trimming hair, and sequence.', '‘Umrah is obligatory once in a lifetime.'],
        ar: ['ستة أركان: الإحرام، الوقوف بعرفة، طواف الإفاضة، السعي، الحلق أو التقصير، والترتيب.', 'العمرة واجبة مرة في العمر.'],
      },
      hanbali: {
        fr: ['4 piliers : Ihram, ‘Arafat, Tawaf al-Ifada et Sa‘i.', 'La ‘Umra est obligatoire une fois dans la vie pour qui en a la capacité.'],
        en: ['4 pillars: Ihram, ‘Arafah, Tawaf al-Ifadah, and Sa‘i.', '‘Umrah is obligatory once in a lifetime for those able.'],
        ar: ['أربعة أركان: الإحرام، الوقوف بعرفة، طواف الإفاضة، والسعي.', 'العمرة واجبة مرة في العمر على المستطيع.'],
      },
    },
  },
];
