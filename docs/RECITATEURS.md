# Récitateurs : ce qui a été vérifié

Contrôle du 27 décembre 2026. Pour entrer dans la liste (`src/listen/reciters.js`), un récitateur doit passer les quatre points.

1. **Complet.** Les 114 sourates répondent. Fichiers par sourate : tous ouverts, durée comparée au minutage. Fichiers par verset : premier,
   milieu et dernier verset de chaque sourate (pas les 6236).
2. **Bon texte.** Dix versets par récitateur, écoutés par un modèle de reconnaissance (Whisper, celui de l’app à cette date) et comparés au texte : score médian de 0,94 à 1.
   Fait pour les fichiers par sourate. Lecture : Hafs ‘an ‘Asim, d’après la source.
3. **Son.** Débit, étendue des aigus, saturation, sur onze sourates.
4. **Bonne voix.** Le son est comparé avec une copie publiée ailleurs sous le même nom (0 à 1 ; au-delà de 0,95, c’est le même
   enregistrement). Valeur du milieu sur trois sourates (93, 97 et 112). Débit : celui de la plupart des fichiers.

| Récitateur | Fichiers | Débit | Voix confirmée par |
|---|---|---|---|
| Mishary Rashid Alafasy | sourate | 128 | QuranicAudio 0,99 |
| Mahmoud Khalil Al-Husary | sourate | 128 | QuranicAudio 1 ; EveryAyah 1 |
| Muhammad Siddiq Al-Minshawi | sourate | 128 | QuranicAudio 1 ; EveryAyah 0,99 |
| Abdul Basit Abdus-Samad | verset | 192 | QuranicAudio 1 ; EveryAyah 1 |
| Abdurrahman As-Sudais | verset | 192 | QuranicAudio 1 ; EveryAyah 1 |
| Saud Ash-Shuraim | sourate | 128 | QuranicAudio 1 ; EveryAyah 1 |
| Maher Al-Muaiqly | verset | 64 | EveryAyah 1 |
| Yasser Al-Dosari | sourate | 128 | QuranicAudio 0,99 ; EveryAyah 1 |
| Nasser Al-Qatami | sourate | 96 à 128 | QuranicAudio 0,99 ; EveryAyah 0,99 |
| Ahmed Al-Ajmi | sourate | 160 | QuranicAudio 1 ; EveryAyah 1 |
| Idris Abkar | sourate | 128 à 192 | QuranicAudio 0,99 |
| Fares Abbad | sourate | 160 | QuranicAudio 1 ; EveryAyah 0,99 |
| Khalid Al-Jalil | sourate | 192 | voix comparée à deux autres enregistrements (archive.org) : 0,82 et 0,69 ; neuf autres récitateurs : 0,52 au plus. La moins certaine de la liste |
| Bandar Baleela | sourate | 128 à 256 | QuranicAudio 0,95 (une sourate sur trois diffère : autre prise) |
| Raad Al-Kurdi | sourate | 128 à 192 | QuranicAudio 0,99 |
| Ali Al-Hudhaify | verset | 128 | QuranicAudio 0,96 ; EveryAyah 1 |
| Abu Bakr Ash-Shatri | sourate | 128 | QuranicAudio 0,99 ; EveryAyah 0,99 |
| Muhammad Ayyub | sourate | 96 | QuranicAudio 0,97 ; EveryAyah 0,97 |
| Muhammad Jibreel | sourate | 128 (six sourates à 32) | QuranicAudio 1 ; EveryAyah 0,99 |
| Abdullah Basfar | sourate | 128 | QuranicAudio 1 |
| Hani Ar-Rifai | sourate | 128 | QuranicAudio 1 ; EveryAyah 0,99 |
| Salah Bukhatir | sourate | 128 | QuranicAudio 0,95 ; EveryAyah 0,99 |
| Mahmoud Ali Al-Banna | sourate | 128 | EveryAyah 0,97 sur une sourate, 0,68 et 0,85 sur deux autres (copie à 32 kb/s) |
| Mustafa Ismail | sourate | 128 | EveryAyah 0,97 |
| Abdul Rashid Sufi (Hafs, dossier `r3`) | sourate | 128 | QuranicAudio 1 |
| Adel Rayyan | sourate | 128 | archive.org 0,99 |
| Haitham Al-Dukhin | sourate | 128 à 192 | archive.org 0,99 |

Écartés ou gardés verset par verset :

- **Hazza Al-Balushi**, retiré : 91 sourates sur 114.
- **Ayman Suwayd**, retiré : récitation d’enseignement, à 64 kb/s ; Al-Husary, clair et posé, tient ce rôle.
- **As-Sudais** par sourate : son saturé. **Al-Hudhaify** par sourate : un peu saturé. **Abdul Basit** par sourate : sans aigus. **Al-Muaiqly** par sourate : autre enregistrement, sans
  autre source trouvée.

À savoir :

- Abkar, Rayyan, Al-Jalil, Al-Ajmi et Al-Qatami répètent parfois un verset, comme pendant les tarawih ; quelques sourates finissent par la
  reprise des derniers versets. Al-Jalil, sourate 27, reprend sept minutes de la sourate : l’app s’arrête à la fin (`followWhole` dans `player.js`).
- Enregistrements anciens ou étroits, au son plus sourd : Al-Banna, Mustafa Ismail, Jibreel, Ayyub, Ar-Rifai.
- Ash-Shuraim, sourate 91 : pas de minutage (16 versets au lieu de 15 dans la source).
