# Al-Khalil : consignes pour Claude Code

Répondre en français. Application de lecture du Coran, destinée à Google Play et à l'App Store.

## Règles à ne jamais enfreindre

- Le texte coranique, les traductions et les tafsirs ne sont **jamais** modifiés, reformulés, complétés
  ou générés par une IA. Tout vient des sources épinglées dans `scripts/build_data.py`.
  Les seuls traitements autorisés sont ceux du script ; tout nouveau traitement doit être signalé à l'utilisateur.
- Après un changement du script de données, comparer l'ancienne et la nouvelle sortie et montrer les différences.
- Ne pas ajouter de source de texte ou d'audio sans noter sa licence dans `docs/DROITS.md`.
- Ni publicité ni traceur sans accord explicite (conditions de certaines sources, politique de confidentialité).
- Les quiz ne composent aucun texte : chaque choix est un verset réel ou sa traduction réelle (`src/quiz/`).
  Dans « quel verset vient après », les numéros de verset restent masqués (ils donneraient la réponse).
- Aucune clé de signature ni secret dans le dépôt.
- Nom : « Al-Khalil » dans l’app et sous l’icône ; titre et textes des stores dans `docs/FICHE_STORE.md` (30, 80 et 4000 caractères au plus), à tenir d’accord avec ce que l’app fait vraiment.

## Commandes

Publication : `docs/PLAY_CONSOLE.md` (étapes et réponses aux formulaires), `.github/workflows/play.yml` (fichier `.aab` signé), `scripts/build_store.mjs` (icône, bannière, captures dans `store/`, non versionné).
Position demandée au téléphone par `PlacePlugin.java` (refus, localisation éteinte et délai dépassé sont distingués), exacte ou approximative au choix de l’utilisateur, une seule question, dès le départ (demande de l’auteur). Exacte, elle est aussitôt arrondie à 30 m (`src/prayer/blur.js`), jamais gardée ni envoyée ; ce qui est gardé ou envoyé est arrondi à 2 km environ (plus de 3 km² : « approximative » pour Google). Google demande de la justifier à partir du 27 janvier 2027 : `docs/PLAY_CONSOLE.md`. Toute donnée envoyée ailleurs change `public/privacy.html` et la fiche « Sécurité des données ».
`npm run dev`, `npm run build` (application complète), `npm run build:coran` (sans la bibliothèque), `npm run build:web` (GitHub Pages, sans le livre sur les noms d’Allah), `npm run lint`, `npm test`, `npm run data`, `npm run check:audio`.
Avant de dire qu'une modification est terminée : `npm run lint && npm test`.

## Architecture

- `index.html` : structure de tous les écrans. `src/styles/app.css` : styles, thèmes clair et sombre.
- `src/main.js` : démarrage et branchement des évènements.
- `src/data.js` : chargement des données et des polices. `src/state.js`, `src/storage.js` : réglages (Capacitor Preferences).
- `src/reader/` : page du mushaf (`leaf.js`), cartes de versets (`study.js`), changement de page (`pages.js`),
  panneau tafsir (`tafsir.js`), navigation (`nav.js`).
  Police de la page : QCF4, édition 1441 H (`qpc1` à `qpc47`, `core.pf` : celle de chaque page). Tajwid : même dessin et mêmes largeurs dans la
  police QPC V4 colorée (`qtjN`, une par page, `tajweed.js`), dont chaque lettre est découpée en morceaux, un par couleur (`colourfont.js`), posés l’un sur l’autre avec le même contour que la page : un navigateur n’épaissit pas une police en couleurs ; téléchargée page par page depuis
  Quran Foundation puis gardée (IndexedDB), sinon la page reste sans couleurs. En séance : jamais de couleurs.
- `src/memo/` : ce qu’on mémorise (`passage.js` : versets, pages, hizb ou juz’ ; suivi verset par verset jusqu’à une page, page par page au-delà), suivi (`store.js`), calendrier de révision (`dashboard.js`), séance avec mots masqués (`practice.js`) ; « Révision libre » (`startFree`) : exactement la même séance sur tout le mushaf, sans passage choisi : mêmes boutons aux mêmes places, même départ (tous les mots visibles), demande de l’auteur. Rien n’est compté, elle garde seulement sa page (`prefs.revise`), sauf ce qu’on y marque avec « J’ai appris » : la page est alors suivie comme un passage (`openPage`). L’en-tête (`#memoPick`, entre les flèches) dit ce qu’on travaille et ouvre la liste des passages, ou l’index en révision libre.
  Séance simple, demande de testeurs qui se perdaient parmi 17 boutons : « Mots masqués » (Aucun, Sauf le 1ᵉʳ mot de chaque verset, Tous : des mots exacts, pas « un peu » ni « beaucoup » ; « 1 sur 2 » retiré, jugé inutile par l’auteur) et quatre actions au plus (Écouter, Mot suivant, Réciter, J’ai appris) ; ne pas en ajouter. « Mot suivant » devient « Recacher » quand tout est découvert ; toucher le numéro d’un verset le découvre ou le recache en entier. « J’ai appris » (`openKnow`, `#knowDlg`), aussi sur la carte du passage : un toucher, acquis ; deux, hésitant ; trois, rien ; tout acquis : le passage l’est à la fermeture.
  Passage acquis (`offerNext`, `#nextDlg`, demande d’un testeur obligé de tout rechoisir) : la suite est proposée, un toucher et la séance continue. Autant de versets que le précédent (`following` dans `passage.js`), puis la sourate suivante pas encore sue ; après An-Nas, celle d’avant ; après une révision, la révision suivante du jour. Rien n’est ajouté sans ce toucher ; en révision libre, un simple message.
  « Modifier » sur chaque carte (`openEdit`, `#addDlg`, demande de l’auteur : il fallait retirer le passage et tout refaire) : le formulaire de l’ajout, déjà rempli, pour changer la date, les versets ou la façon de choisir ; ce qui est acquis ou hésitant est gardé verset par verset (`carry` dans `passage.js`), et l’app prévient avant d’enregistrer si des versets acquis ne seraient plus comptés. Passage déjà acquis : seulement la date de sa prochaine révision. « Retirer » est dans ce panneau, plus sur la carte.
  Le titre « Mots masqués : » reste grand et au-dessus de ses choix : sans lui, « Aucun » ne se comprend pas (même testeur).
  « Réciter » (`src/memo/ear/`) : les mots se découvrent avec la voix, tout sur l’appareil, rien n’est envoyé ni gardé. Micro (`mic.js`, dans le fil du son), modèle dans un worker (`worker.js`, `public/ear/model.int8.onnx`, livré avec l’app, licence dans `docs/DROITS.md`), son tel que le modèle l’a appris (`fbank.js`, ne pas en changer les nombres), dernières secondes réanalysées à chaque passage et silences raccourcis (`follow.js`), suivi dans le texte connu (`track.js` : mot juste, autre mot, mot sauté, reprise, départ d’ailleurs), `ear.js` pour la page.
  Le modèle n’écrit que des lettres : ni les voyelles ni le tajwid ne sont jugés, et l’app le dit. Vert dès que le mot est entendu ; pointillé gris : mal entendu, jamais compté comme une faute ; orange : autre mot ; rouge : sauté. Une faute est dite dès que le lecteur s’arrête (une demi-seconde), continue plus d’une seconde avec autre chose, ou dit juste le mot suivant (`STRAY`, `makeJudge`) ; redit juste, le mot redevient vert. Un mot seulement commencé puis un silence n’est pas une faute : dans le doute, ne rien reprocher. La page se tourne avec la voix (`goOn`).
  Avant de toucher aux réglages (`COSTS`, `TUNING`), mesurer avant et après sur des enregistrements de lecteurs ordinaires, avec des erreurs mises exprès. `tests/recite.wav` : vraies voix, essayées avec le vrai modèle dans `tests/e2e.mjs`, seules après les autres essais (un PC chargé perd du son avant qu’il arrive à l’app).
- `src/listen/` : récitateurs (`reciters.js`), lecteur sans interface (`player.js` : un fichier par sourate suivi grâce à `timings.js`, versets collés en un seul flux sur Android `stream.js` (saute le blanc total au bord des MP3, 0,2 s au plus, jamais la voix), sinon deux éléments audio qui se relaient ; `prefs.chain` : passer à la sourate suivante, jamais en mémorisation),
  écoute écran éteint sur Android (`background.js` et le service `PlaybackService.java` : le son reste dans la page, le service garde l’app éveillée et affiche les boutons),
  minutage des versets (`timings/*.json`, produits par `node scripts/build_timings.mjs` depuis mp3quran.net, jamais modifiés à la main),
  sourates téléchargées (`downloads.js`, application seulement ; les fichiers sur l'appareil font foi, hors sauvegarde), écran et mini-lecteur (`screen.js`).
- Deux éditions, même code : `src/more.js` et les blocs `<!-- plus -->` de `index.html` (prophètes, Omra, dou‘a, humeur,
  apprendre à prier) sont absents de l'édition « coran ». Rien d'autre ne doit importer ces modules.
- `src/library/` : 99 noms d'Allah (`names.js` : liste et références, `namescreen.js` ; explication, en français, en anglais et en arabe (l’original) : un livre, « Le Compagnon des aimants » d’al-Qahtani (IslamHouse), demande de l’auteur : d’abord le passage qui donne le sens du nom, choisi dans `book-map.js`, puis « Lire tout le chapitre » (`book.js`). Ses textes, `data/book.*.json`, viennent de `scripts/build_names.py` (arabe : `names_ar.py`, qui lit les lettres du PDF signe par signe) : ne jamais les modifier à la main, ses versets arabes sont pris dans les données de l’app, et en arabe affichés dans la phrase avec les lettres du mushaf ; accord écrit d’IslamHouse reçu le 1ᵉʳ janvier 2027 pour l’app, à des conditions (`docs/DROITS.md`) : gratuite et sans publicité, texte intact, et sous chaque explication le titre entier, l’auteur et « Source : IslamHouse.com » avec le lien ; « As-Sayyid » en français reste masqué jusqu’à la correction du fichier. La version web, publique, est construite sans le livre (`npm run build:web`) : ne pas l’y mettre avant leur réponse. Sur la version web, et pour les noms absents du livre : tafsir du verset, entier, Al-Mukhtasar ou Al-Muyassar ; `explained.js` : les mots surlignés, recopiés de ces tafsirs à la lettre et vérifiés par les tests ; en haut, le nom à apprendre : `prefs.names`, un par jour, ou plus si on veut, dans l’ordre de la liste, jamais lié à une date ni appelé « du jour », demande de l’auteur) et 42 hadiths de Nawawi (`hadiths.js`).
  `src/library/data/` est produit par `node scripts/build_library.mjs` depuis HadeethEnc.com : ne jamais modifier ces fichiers à la main ;
  relancer le script pour suivre les mises à jour de la source, puis relire `git diff`.
- Barre en bas (`#tabs`, dans `footer`) : Accueil, Coran, Hifz, Écouter, Bibliothèque, la même partout, séance de mémorisation comprise (demande de l’auteur : pas de bouton « Menu » ni de croix), sauf au choix de la langue et en plein écran ; la rubrique où l’on est y est allumée (`section` dans `src/listen/screen.js`). Les rubriques ne sont que là : l’accueil ne les répète pas. Pas d’onglet Prière : les horaires sont en haut de l’accueil. Dans le lecteur, les flèches de page l’encadrent et prennent la place de « Coran » ; le curseur des pages est dans l’index (`#navDlg`).
  `#topbar` en haut de chaque écran (flèche retour, titre repris du `h1` de l’écran), `#homeBtn` (retour) dans l’en-tête du lecteur.
  `up` dans `src/listen/screen.js` dit où mène le retour, aussi pour le bouton du téléphone ; le lecteur revient à l’écran d’où il a été ouvert. Réglages : `#homeSet` et `#setBtn`.
- Ressenti d’application (fin de `app.css`) : appui (`scale`, jamais `transform`), pas de sélection de texte dans les menus, glissement d’un écran à l’autre (`data-move`), page qui glisse (`slide` dans `pages.js`), `buzz` pour vibrer. Rien de tout cela si le téléphone demande moins d’animations.
- Conseils (`src/ui/tips.js`) : trois phrases, au bon moment, une seule fois chacune (`prefs.tips`) : tafsir (quand on le coche, jamais à l’ouverture de la page, demande d’un testeur), lecture libre qui ne compte pas, première séance. Pas de visite guidée ; ne pas en ajouter sans raison.
- Panneaux : sur téléphone, les `dialog` et `#tafsir` montent du bas et se referment en les poussant du doigt (`src/ui/sheet.js`). Listes de choix : le `<select>` garde la valeur, `src/ui/picker.js` l’ouvre dans un panneau au toucher.
- Couleurs : fond ivoire (`--desk`), vert pour ce qui se touche, or (`--gilt` pour du texte, lisible ; `--gold` pour les traits). Carte « Mon programme du jour » : dégradé vert profond, le même dans les deux thèmes.
- Thème : `prefs.theme` (`auto`, `light`, `dark`) ; `src/ui/theme.js` pose toujours `data-theme` sur `html`. Dans le CSS, `:root[data-theme="dark"]` seulement, jamais `prefers-color-scheme`.
- Séance de mémorisation : la barre se pousse vers le bas (`src/memo/bar.js`, classe `memo-min`), celle des rubriques avec elle, et la page prend tout l’écran ; elle revient en tirant vers le haut ou en touchant la poignée.
- Pas d’émoji comme icône : dessins `#i-…` en tête de `index.html` (ceux de la bibliothèque dans le bloc `plus`), `icon()` dans `dom.js`. Boutons sans cadre, fond `--soft`.
- `src/words/` : « Mots du Coran » (demande de l’auteur), en français et en anglais seulement : 100 mots parmi les plus fréquents (près d’un mot du Coran sur deux, toutes formes réunies), cinq nouveaux à la fois, autant de fois qu’on veut (demande de l’auteur : chacun à son rythme, ni nombre par jour ni réglage), redemandés après 1, 3, 7, 14 et 30 jours (`rules.js`, sans interface) ; « Revoir » et « nouveaux mots » sont deux boutons. À partir de 10 mots connus (`QUIZ`), un quiz sur tous (demande de l’auteur) : chacun demandé une fois, dans le désordre, une bonne réponse passe toute seule à la suivante, puis le score et les mots à revoir ; un mot manqué est à réapprendre (`quizzed`). Sur l’accueil : le nombre de mots connus sur 100.
  Aucun sens n’est écrit par l’app : c’est un morceau de la traduction affichée avec le verset (`list.js`, entre `{ }` ; Hamidullah ou Saheeh International, quelle que soit la traduction choisie ailleurs), le mot surligné dans les deux. Un mot qui a plusieurs sens a plusieurs versets.
  Nombres : `node scripts/words.mjs` (formes comptées pour chaque mot), comparés à la liste par les tests ; ils servent à choisir les mots et ne sont jamais affichés, ni en pourcentage : ils dépendent des formes réunies, et l’auteur ne veut pas d’« environ ». Une question ne propose jamais deux sens qui pourraient être justes (`kin`). Choisir des versets courts et doux.
  Sur l’accueil à la place du Tasbih ; en arabe, le Tasbih y reste. Ce n’est pas dans « Mon programme du jour ».
- `src/library/tasbih.js` : compteur (`prefs.tasbih`, gardé), huit formules avec leur source ; 33, 100 ou libre. Le dessin est un rond de 33 perles.
- `src/omra/` : la Omra pas à pas, d’après le seul guide cité en tête de `data.js` (ne rien ajouter qui n’y soit pas) ; tours comptés dans `prefs.omraTawaf` et `prefs.omraSai`.
- `src/purify/` : ablutions (`wudu`) et grandes ablutions (`ghusl`) ; chaque étape cite son hadith, rien sans source. `src/library/steps.js` affiche les étapes, aussi pour la Omra.
- `src/library/sources.js` : aussi les pages qui appuient les avis d’écoles (`views` d’une carte, lien sous le texte) ; lire la page avant de l’ajouter.
- Phonétique ou traduction cochée : versets en liste sur toute la largeur (`study.js`), choix (`.opts`) toujours en bas, au même endroit que sous la page (demande de l’auteur : ils ne doivent jamais remonter), numéro dans son cadre (ouvre le tafsir), écoute dessous, deux teintes alternées.
- Page du mushaf (`fit` dans `leaf.js`) : sa taille ne dépend que de l’écran (jamais du réglage « taille de l’arabe » ni du zoom de texte d’Android) ; sur téléphone les lignes s’étalent sur la hauteur, et le plein écran masque les barres du téléphone (`native.js`, SystemBars).
  Sur téléphone, sans cadre ni marge ; lettres un peu épaissies (`--heavy`, contour de la même couleur : le texte et la police ne changent pas), celles du tajwid aussi. `SPACE` (`leaf.js`) et `.06em` (`app.css`) vont ensemble.
  Plein écran : si Tafsir est coché, toucher un verset ouvre le tafsir sans quitter le plein écran ; le haut ou le bas de l’écran (44 px) ramène les menus. Sinon, tout toucher ramène les menus.
- `src/practise/` : jeûne (`fasting.js`), cas particuliers de la prière (`cases.js` : tayammum, voyage, maladie, oubli), prière mortuaire (`janaza.js`). Même règle : rien sans source, divergences des écoles signalées.
  `src/library/guides.js` affiche ces pages et les ablutions ; `src/library/sources.js` : noms des recueils.
  `src/library/verse.js` affiche les versets cités dans la bibliothèque depuis les données du Coran.
- Ouverture : `assets/splash.svg` et `assets/icon.svg` sont les seuls dessins à modifier, puis `node scripts/build_icons.mjs` (icônes Android 7 et iPhone, écran d’ouverture, copie dans `#splash` de `index.html`).
  Le téléphone montre ce dessin, puis la page montre le même au même endroit (couleur `#0a4a3a` partout) ; `lift` dans `main.js` le retire quand l’accueil est prêt, 0,7 s au plus après le démarrage, une fois la scène animée finie (`src/home/intro.js`) :
  3,6 s la toute première fois, avant le choix de la langue ; 1,8 s ensuite. La basmala s’y écrit au-dessus du Coran, à la place du salut (demande de l’auteur) : `basmala.js`, contour tel quel de celle du mushaf (police QCF4, U+F8DD), à ne jamais redessiner. Un toucher la passe ; pas de scène courte si un rappel a ouvert l’app ou si le téléphone demande moins d’animations.
- Haut de l’accueil (`src/home/hero.js`, règles dans `sky.js`) : ciel du moment derrière la mosquée de l’ouverture (`SKYLINE`), d’après les horaires de prière (`html[data-part]` : nuit, aube, jour, couchant) et la météo (`html[data-cover]`), couleurs à la fin de `app.css` ; temps restant avant la prochaine prière, à la seconde. Haut du ciel toujours sombre : texte et horloge du téléphone en blanc (`paintBars` dans `theme.js`). Sans météo ou dans l’édition « coran » : ciel dégagé ; sans ville : d’après l’heure du téléphone.
- `src/home/` : choix de la langue et accueil (prières du jour, carte du moment, programme du jour).
  Carte du moment, pour méditer, une autre chaque heure (`src/dua/moment.js`, règles sans interface) : la météo
  (pluie, après la pluie, orage, vent, forte chaleur : deux heures sur trois tant que ça dure), puis hadith et versets à tour de rôle. Édition « coran » : un verset par heure, sans météo.
  Bouton des adhkar (`#goAdhkar`, `adhkarNow` dans `moment.js`), à réciter : matin (de Fajr à Dhuhr, dou‘a du réveil en premier), après la prière (jusqu’à Maghrib), soir, coucher (de 21 h à Fajr). Ces invocations ne sont jamais dans la carte : pas de doublon (demande de l’auteur). À côté, Mots du Coran (Tasbih en arabe ; ailleurs, il s’ouvre aussi depuis les adhkar d’après la prière) et Noms d’Allah avec le nombre de noms appris (`#homeGo`) : pages de la bibliothèque, le retour ramène à l’accueil si elles en viennent (`shortcut` dans `src/listen/screen.js`).
  À l’heure d’une prière (jusqu’au lever du soleil pour Fajr, 45 minutes pour les autres), avant tout : hadith sur Fajr et ‘Isha, sur le Maghrib, verset 2:238 à Dhuhr et ‘Asr (`SALAT` dans `moment.js`, textes absents de HadeethEnc dans `salat.js`).
  Jours mis en avant (carte dorée, `special`) avant la météo : le vendredi (Al-Kahf), et les jours blancs, qui laissent à la météo une heure sur trois, du 11 au 14 du mois lunaire (`whiteDays` dans `date.js`), jamais en ramadan ni en dhou al-hijja (le 13 n’y est pas jeûné).
  Titre « du moment » seulement si le texte parle de ce moment (`TIMED` dans `verses.js` et `moment.js`), sinon « à méditer ».
  Toujours là, jamais masquée, sans cadre (sauf les jours mis en avant), toujours l’arabe avec la traduction (demande de l’auteur). `fitCard` réduit la police (12 px au moins) pour que l’accueil tienne sans défiler dès 360 × 720 ; plus petit, l’accueil défile. Retirer un texte trop long plutôt que le laisser déborder. Un toucher ouvre toujours quelque chose dans l’app, jamais un site : `#thinkDlg` (`src/home/think.js`) avec le verset et le tafsir choisi (à défaut l’Al-Mukhtasar ou l’Al-Muyassar, toujours sur l’appareil), ou le hadith entier et son explication (HadeethEnc.com) ; les invocations de la météo ; la lecture d’Al-Kahf le vendredi. Sans explication publiée dans la langue (3366 en français, `maghrib`), rien ne s’ouvre et rien ne l’annonce. N’y mettre que des textes courts.
  Météo : `src/home/weather.js` (MET Norway, position arrondie à 0,1°, réglage `prefs.weather` ; l’app s’y présente et respecte l’heure `Expires`, voir `docs/DROITS.md`). Température à côté de la ville (`#homeSky`, posé par `src/dua/screen.js`) ; la source n’est pas nommée à l’accueil : un toucher mène au réglage, où est son lien. Hadiths : `src/library/data/moment.*.json`, produits par `build_library.mjs`.
  Date dans les deux calendriers (`date.js`, Umm al-Qura, calculée : peut différer d’un jour de l’observation de la lune).
  Un toucher ouvre le calendrier (`calendar.js`, `#calDlg`, demande de l’auteur) : un mois dans les deux calendriers ; en or, Ramadan, les deux Aïd, ‘Arafa, ‘Achoura et les jours blancs (`dayKind`), avec leurs dates dessous ; « À venir » : le prochain Ramadan et les deux Aïd. Seulement des noms et des dates, et la phrase « à un jour près » ; ni notes ni rendez-vous, ni dates dont la célébration est discutée (Mawlid, 27 rajab). Hauteur fixe : les flèches ne bougent pas d’un mois à l’autre.
  Le vendredi jusqu’à Maghrib, tant qu’Al-Kahf n’est pas lue : hadith sur cette sourate (`friday.js`), avant la météo et les jours blancs, seulement après les hadiths de l’heure d’une prière (demande de l’auteur : un jour de pluie, il ne le voyait plus). Ce jour-là, Al-Kahf est d’elle-même dans le programme (`withKahf` dans `today/logic.js`, `auto`), jusqu’au soir ; « Retirer » l’enlève pour de bon (`journey.noKahf`), la rajouter la remet.
  `verses.js` ne contient que des références ; un verset est toujours affiché entier.
- `src/prayer/` : ouvert depuis l’accueil par trois boutons, un par onglet (`#homePrayer` horaires, `#homeQibla`, `#homeMosques` ; `setPrayerTab`) ; la boussole part seule (iPhone : autorisée une fois par le bouton, `prefs.compass`) ; horaires (`screen.js`, calculés sur l’appareil), mosquées (`mosques.js`, position envoyée à OpenStreetMap ; réunies par `merge.js` avec la liste gardée dans l’app, `data/mosques/`, produite par `scripts/build_mosques.py` depuis Overture Maps : ne pas la modifier à la main, une mosquée qui manque partout va dans `EXTRA` avec sa source).
  Qibla (`qibla.js` : le cadran et ce qu’il faut faire, en mots ; `bearing.js`, sans interface) : angle depuis le **vrai** nord. Une boussole montre le nord magnétique : `wmm.js` corrige l’écart selon le lieu (2,6° à Bruxelles, 13,6° à Montréal), à renouveler en 2030.
  Sur Android, `CompassPlugin.java` lit les capteurs et dit s’ils sont fiables ; ailleurs, le navigateur (`compass.js`). Des angles qui ne partent pas du nord (`absolute` faux) ne servent jamais. Boussole à calibrer, métal ou aimant : dit à l’écran, et jamais « Vous êtes face à la Qibla » ni ✓. Le soleil dessiné sur le cadran sert à vérifier.
  Distances des mosquées : à vol d’oiseau, depuis l’endroit où est le téléphone à l’instant (`here`, `whereNow` dans `screen.js`), pas depuis le lieu gardé pour les horaires, qui ne suit qu’à partir de 5 km. Position approximative : kilomètres entiers, et l’écran dit d’où elles partent. Position exacte : à 30 m près, et par 50 m en dessous de 1 km.
  Lieu demandé au téléphone une seule fois, à l’accueil (`findPlace`), puis suivi ; nom de la ville trouvé sur l’appareil (`place.js`, GeoNames, `python scripts/build_places.py`).
  Sans lieu (position refusée ou introuvable), l’accueil montre à la place des horaires de quoi choisir ou écrire sa ville (`#homeCity`, `pickCity`).
  Ville absente de la liste : on l’écrit, elle est cherchée sur l’appareil parmi 100 000 (`towns.js`, `lookUp` dans `ui/picker.js`) et gardée dans `prefs.prayerTown`.
  France : 16° pour Fajr et ‘Isha, choix de l’auteur de l’app (les 12° de l’UOIF restent dans la liste). La méthode par défaut est celle du pays, puis de la ville la plus proche (`methodNear`).
  Belgique : 18° / 17°, d’après les calendriers publiés à Bruxelles (comparés le 25 décembre 2026, voir `method.js`).
  Méthodes : `method.js` (sans interface). « Caler sur ma mosquée » a été retiré à la demande de l’auteur (`rev` 5 dans `state.js` : retour au calcul du pays). L’API de Mawaqit est privée : ne pas l’utiliser sans leur accord écrit.
  Aucune ville par défaut : tant que `prefs.prayerCity` est vide et sans GPS, l’app demande le lieu et n’affiche aucun horaire.
  Rappels : une notification datée par prière (`plan.js`), sur 30 jours (12 sur iOS, limité à 64), renouvelées à chaque ouverture.
  Adhan (Android seulement, `adhan.js`, `adhanbox.js`) : désactivé, court (les premiers takbirs) ou complet (`prefs.adhan`), six muezzins au plus (`prefs.muezzin`) ; activé, les 30 jours sont confiés au téléphone (`AdhanPlan.java`, une alarme exacte à la fois, `AdhanService.java` joue le fichier sur le volume des alarmes) à la place des notifications. Silencieux, « Ne pas déranger », appel, fichier absent ou alarmes exactes refusées : la notification seule.
  `voices.js` : liste vérifiée par mesure et par transcription (taille exacte du fichier, `short` = fin des premiers takbirs, `fajr` = enregistrement qui contient « la prière est meilleure que le sommeil ») ; un muezzin sans adhan du Fajr emprunte celui d’un autre, dit à l’écran ; jamais un adhan du Fajr pour les autres prières. Fichiers pris chez Assabile et TvQuran, jamais dans l’app ni dans le dépôt : **accords pas encore reçus**, voir `docs/DROITS.md`.
- `src/today/` : « Mon programme du jour » (`screen.js`, le « quotidien » dans ce fichier) avec deux blocs : lecture du jour et versets à mémoriser.
  Une seule question pour la lecture (`readForm`, « Lire par ») : pages, hizb ou juz’ (la lecture du jour, une seule ; `u`, `n`, `q` en quarts de hizb), sourate ou versets (en plus).
  Rappel du soir (`setEvenings` dans `reminder.js`, `journey.evening`, 21 h, réglable) : activé d’office dès qu’une lecture du jour est choisie, l’autorisation est demandée à ce moment-là ; notifications datées, 14 soirs d’avance (3 sur iOS), celle du soir retirée dès que la lecture est finie. C’est le seul rappel de lecture : celui du matin (8 h) a été retiré.
  Un hizb non terminé reste celui du lendemain. La lecture se choisit d’abord : sans `set`, ce n’est qu’une suggestion, ni comptée ni suivie.
  Règles sans interface (`logic.js`, testé par `tests/logic.mjs`), la position suit la page où le lecteur s'arrête, sans minuteur
  (`track.js`), suivi (`store.js`), notes écrites depuis le tafsir (`journal.js`), rappel local (`reminder.js`, dans
  les réglages). Un passage à mémoriser est un élément de `mushaf-hifz-v1` avec une échéance `by` et ses versets acquis `ok` et hésitants `hes`, retirés quand tout est acquis.
  L’accueil, le programme et le Hifz montrent d’abord sa part du jour (`src/memo/share.js`, sans interface, testé par `tests/logic.mjs` ; demande de l’auteur : une date lointaine n’a pas sa place en premier dans un programme du jour), la date et le total en petit dessous : ce qui reste, divisé par les jours restants, un verset par jour au moins ; en pages au-delà d’une page, ou « 1 page tous les N jours ». La part ne bouge pas dans la journée (`had` : ce qui était su le matin du jour `on`), un jour manqué se répartit sur les suivants, et une date dépassée laisse encore une semaine (une page par jour), jamais tout d’un coup.
  Une sourate, en entier ou de tel verset à tel verset (`surahs.js`, `journey.surahs`, repérée par `surahKey`) : une fois, chaque vendredi ou chaque jour, sans déplacer la lecture du jour ;
  ouverte par son bouton, elle seule avance (`follow` dans `track.js`).
  « Lecture libre » (onglet Coran, recherche) garde sa propre page (`prefs.page`) et ne déplace jamais la lecture du jour. Elle compte à partir de 5 pages dans la journée, une minute au moins sur chacune (`FREE`, `STAY` dans `logic.js`, demande de l’auteur : Al-Kahf le vendredi, ou relire ce qu’on sait par cœur) : l’objectif du jour est alors atteint, quel qu’il soit, et toutes ces pages entrent dans le bilan ; en dessous, rien. Sans lecture programmée, l’accueil et le programme disent quand même combien de pages ont été lues (`freeShort`, `freeDone`, demande de l’auteur). Le temps s’arrête quand l’app est cachée, et s’ajoute si on revient sur la page (`watch` dans `track.js`) ; une page compte une fois par jour (`journey.free`). Une sourate du programme, ou Al-Kahf pour la carte du vendredi, lue ainsi en entier est considérée comme lue (`covers`). `dayGoal` (`store.js`) dit si l’objectif est atteint : l’utiliser partout plutôt que `portion`.
  `#readMode`, sous l’en-tête du lecteur, dit laquelle est ouverte ; sauter ailleurs dans le mushaf fait passer en lecture libre, avec un bouton pour reprendre.
- `src/parcours/` : « Mon bilan », les jours de suite et le bilan par semaine, mois et année (`rules.js` sans interface, `log.js` : pages et versets de chaque jour, `screen.js`). Ouvert en bas du programme (`#todayStreak`). Le petit livre n’est que dans le bilan, où une phrase l’explique : fermé tant que rien n’est lu ce jour-là, il s’ouvre ensuite (`i-shut`, `i-open` ; pas de flamme, demande de l’auteur). Retiré de l’accueil et du programme : à côté du seul chiffre, il semblait ne pas se mettre à jour.
  Ne compte que ce que compte le programme (lecture du jour, sourates ajoutées, versets acquis ou travaillés), et la lecture libre à partir de 5 pages dans la journée, jamais la révision libre ; ce qui est repris (page en arrière, verset décoché) est retiré.
  Ton bienveillant, sans reproche, sans classement ni notification : le jour en cours n’interrompt jamais la série, un jour manqué par semaine non plus (`SPARED`), et elle peut être mise en pause (maladie, voyage, règles).
- Flèches « › » et « ‹ » en texte : le navigateur les retourne tout seul en arabe, ne pas ajouter de `scaleX`.
- `src/quiz/` : tirage des questions (`questions.js`) et affichage (`view.js`).
- Pas d’export des données dans l’app (retiré à la demande de l’auteur) : seule la sauvegarde d’Android ou d’iOS les garde, si le téléphone l’a activée.
- Clés de stockage : `mushaf-prefs-v1`, `mushaf-hifz-v1`, `mushaf-journey-v1`, `mushaf-log-v1`, `mushaf-words-v1`. Changer leur format demande
  une reprise des anciennes données.

Les modules partagent leur état par des `export let` (liaisons vivantes) : seul le module propriétaire
réaffecte la variable. Les imports circulaires existants sont sans effet tant qu'aucun module n'appelle
une fonction importée au niveau racine.

## Données (`public/data`, générées, non versionnées)

- `core.json` : sourates, page de chaque verset, juz’, catalogues, polices communes.
- `p/N.json` : 4 pages par fichier, lignes et mots `[sourate, verset, glyphe, texte, glyphe coloré]`. `q/N.woff2` : les 47 polices.
  Le texte arabe est affiché par glyphes propres à chaque page : ne pas le remplacer par du texte Unicode
  sans changer de police.
- `ph.json` : translittération ; h et ḥ (ه, ح), s et ṣ, d et ḍ, t et ṭ, th, dh et ẓ y sont distingués par le script, chaque lettre étant retrouvée dans le verset arabe (demande de l’auteur ; en 2:245 et 7:69 Hafs lit « s »). Même écriture pour les invocations (`ph` à côté de `ar`), vérifiée par les tests. À afficher en `--read` : la police des menus n’a pas ces lettres. `t/<id>.json` : 6236 versets par traduction. Par défaut en français : Hamidullah (`fr1`), édition révisée de QuranEnc avec ses notes.
- `f/<id>/N.json` : tafsirs en blocs gzip + base64, repérés par `core.tf[].starts`.
  Les neuf longs (`src/tafsirs.js`) ne sont pas dans l’app Android ou iPhone (`scripts/lighten.mjs`, lancé tout seul par Capacitor avant la copie) :
  elle les lit bloc par bloc sur la version web (GitHub Pages) et les garde (`src/reader/online.js`) ; en Wi-Fi, le tafsir ouvert est gardé en entier tout seul, en données mobiles sur demande. Ce site doit donc rester en ligne, avec ses tafsirs ;
  un découpage changé là-bas est refusé par les anciennes versions de l’app (`starts`), jamais lu de travers.
- Taille de l’app Android (73 Mo environ, demande de l’auteur : plus petite sans rien enlever) : `scripts/pack.mjs`, lancé tout seul par Capacitor après la copie, compresse autrement (Brotli) tafsirs, traductions, mosquées, villes et moteur de la récitation, dans la copie Android seulement (`dist`, le web et l’iPhone ne changent pas) ; `PackedFiles.java` les relit à la demande.
  Ce que l’app lit à l’ouverture (programme, pages du mushaf, `fr1` et `en1`, minutages) reste tel quel : ne pas l’y ajouter. Polices (37 Mo) et modèle vocal (15 Mo) : déjà au plus petit, mesuré le 30 décembre 2026 ; ne pas refaire l’essai.
- Un verset est identifié par `sourate:verset` ; son rang de 1 à 6236 sert au serveur audio.
- Lecture : Hafs ‘an ‘Asim. Un récitateur d'une autre riwaya ne correspondrait pas au texte affiché.
- Défaut constaté dans la source : 26 des 6212 entrées d'Al-Mukhtasar en français contiennent « ( ) » vide
  (par exemple au verset 1:1). Un signe a pu se perdre : comparer avec l'édition d'origine et le signaler
  à la source, ne rien compléter à la main.

## Récitations

Une seule liste, un enregistrement par récitateur (murattal), choisi dans l’écran d’écoute ou les réglages (`prefs.reciter`, gardé, utilisé partout).
Vingt-trois ont un fichier par sourate chez mp3quran.net, suivi grâce au minutage ; quatre un fichier par verset
(`https://cdn.islamic.network/quran/audio/<kbps>/<édition>/<1..6236>.mp3`), leur fichier par sourate étant moins bon.
La qualité passe avant le nombre : un récitateur n’entre dans la liste qu’avec ses 114 sourates, un son correct et une voix confirmée par une
autre source (`docs/RECITATEURS.md`, à compléter pour tout nouveau). Un récitateur qui change de serveur va dans `RENAMED`.
Le minutage dit souvent un verset commencé quelques centièmes de seconde trop tard : `EDGE` dans `player.js`. Avant d’ajouter un récitateur,
vérifier qu’il s’agit bien de Hafs (les dossiers `r1`, `r2`… mêlent plusieurs lectures) et que ses repères tombent dans le silence entre les versets. Les tests simulent ces serveurs. La liste des récitateurs a été vérifiée contre les vrais serveurs le 27 décembre 2026
(premier et dernier verset) : relancer `npm run check:audio` après tout changement de `reciters.js`.
Vérifier aussi à l'oreille la basmala au début des sourates, selon le récitateur.

## Feuille de route

1. `npm run check:audio`, écoute réelle sur un téléphone Android et un iPhone.
   Essayer aussi le rappel du soir (autorisation, heure, après redémarrage du téléphone) : il n'a jamais
   tourné sur un appareil.
2. Choisir `appId`, générer `android/` et `ios/`, les versionner. Icône et écran de démarrage (`@capacitor/assets`).
3. Audio en arrière-plan : Android fait (service au premier plan), à essayer sur un vrai téléphone ; iOS (`UIBackgroundModes` = `audio`,
   session audio) reste à vérifier. Les pauses entre versets, en JavaScript, peuvent être un peu ralenties écran éteint.
   Google Play demande de déclarer l’usage du service « mediaPlayback » dans la Play Console.
4. Téléchargement des sourates : fait, à essayer sur de vrais téléphones. Pour l'App Store, `@capacitor/filesystem`
   demande un fichier `PrivacyInfo.xcprivacy` (NSPrivacyAccessedAPICategoryFileTimestamp, raison C617.1).
5. Bouton retour Android (fermer tafsir, dialogues, séance) avec `@capacitor/app`.
6. Garder l'écran allumé pendant la lecture ; zones sûres sur appareils réels.
7. Taille de l'app : les longs tafsirs sont téléchargés à la demande et le reste est compressé au mieux (fait) ; restent les polices du mushaf (37 Mo) et la récitation (17 Mo, qui pourrait se télécharger au premier « Réciter » : décision de l’auteur).
8. Politique de confidentialité en ligne, fiches des stores, signature, tests fermés Google Play.
9. Option : comptes et synchronisation de la mémorisation (`src/memo/store.js`).
10. Idées non faites : mot à mot et versets semblables (demandent des données sous
    licence), s'enregistrer et se réécouter (micro), voyelles et tajwid à la voix.
