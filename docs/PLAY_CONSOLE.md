# Publier Al-Khalil sur Google Play, pas à pas

Règles lues dans l'aide de Google le 25 décembre 2026. Elles changent : en cas de différence, l'écran de la Play Console a raison.

## 1. La clé de signature (une seule fois)

1. Dans Ubuntu, à la racine du projet : `bash scripts/make_upload_key.sh`. Choisir un mot de passe et le garder dans un coffre.
2. Copier le dossier `~/al-khalil-cle` sur une clé USB. Il ne va jamais dans le dépôt.
3. Sur GitHub : Settings → Secrets and variables → Actions → New repository secret, deux fois :
   - `UPLOAD_KEY_BASE64` : tout le contenu de `upload-base64.txt` ;
   - `UPLOAD_KEY_PASSWORD` : le mot de passe.

Si la clé est perdue, Google peut la remplacer sur demande : celle qui signe vraiment l'app est gardée par Google (Play App Signing).

## 2. Le fichier à envoyer

1. `git push`, puis GitHub → Actions → **Play** → Run workflow.
2. Télécharger `al-khalil-play` et le décompresser : il contient `al-khalil-N.aab`. N augmente à chaque lancement, comme Google le demande.

## 3. Créer l'app dans la Play Console

Nom : voir `docs/FICHE_STORE.md`. Langue par défaut : français. Application (pas jeu), **gratuite** (une app gratuite ne peut plus devenir payante).
L'identifiant `com.mushaftafsir.app` devient définitif au premier envoi.

Fiche : textes de `docs/FICHE_STORE.md`, images du dossier `store/`. Catégorie : Livres et références.

## 4. « Contenu de l'application » : les réponses

| Page | Réponse |
|---|---|
| Règles de confidentialité | https://aymch.github.io/mushaf-et-tafsir/privacy.html |
| Annonces | Non, l'app ne contient pas d'annonces |
| Accès à l'application | Tout est accessible sans connexion ni compte |
| Public cible | 13 ans et plus. Cocher moins de 13 ans impose en plus les règles « Familles » |
| Classification du contenu | Catégorie référence / éducation ; non aux questions sur la violence, le sexe, les drogues, les jeux d'argent, les échanges entre utilisateurs et le partage de position entre utilisateurs |
| Identifiant publicitaire | Non |
| Actualités, santé, finance, organisme public | Non |

### Sécurité des données

- L'app recueille ou partage-t-elle des données ? **Oui** (pour Google, tout envoi hors du téléphone compte, même si nous ne recevons rien).
- Chiffrées pendant l'envoi ? **Oui** : l'app n'utilise que https.
- Création de compte ? **Non**.

| Donnée | Recueillie | Partagée | Traitement éphémère | Obligatoire | But |
|---|---|---|---|---|---|
| Position approximative | Oui | Oui | Non | Non, facultative | Fonctionnement de l'app |
| Enregistrements vocaux | Oui | Non | Oui | Non, facultative | Fonctionnement de l'app |

- **Position** : envoyée à OpenStreetMap dans l'onglet « Mosquées », et, arrondie à 10 km environ, à MET Norway pour la météo de l'accueil (à l'ouverture, réglage « Accueil selon la météo » pour l'arrêter). Ce second envoi se fait sans geste de l'utilisateur : la collecte et le partage sont à déclarer.
- **Voix** : à trancher par l'éditeur. « Voix Coran » reste sur le téléphone, mais le micro standard confie le son à la reconnaissance vocale du téléphone, qui peut l'envoyer à Google. L'aide de Google ne traite pas ce cas ; le tableau donne la réponse prudente. L'app elle-même ne garde aucun son.
- Notes, réglages et progression restent sur le téléphone : rien à déclarer.

### Service au premier plan : lecture multimédia

À déclarer pour `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, usage « Media playback ».

```text
1) Quran recitation. The user starts it by tapping "Listen". The service keeps this audio playing when the screen is off or another app is open, and shows a notification with previous, pause, next and stop buttons. It ends when the recitation stops. Without it, the recitation would be cut off as soon as the screen turns off.
2) Adhan (call to prayer). If the user turned it on and chose a muezzin, an exact alarm starts the service at each prayer time to play the adhan (about 3 minutes, or only its first seconds), with a notification and a Stop button. It ends by itself, and does not play when the phone is on silent, in "Do not disturb" or in a call.
```

Vidéo demandée (30 secondes suffisent, filmée sur le téléphone, sur YouTube en « non répertoriée ») :
1. ouvrir l'app, toucher Écouter, choisir une sourate, lancer ;
2. montrer la notification et ses boutons ;
3. éteindre l'écran : le son continue ; rallumer et arrêter depuis la notification ;
4. Prière → Rappels et adhan → choisir « Complet », « Essayer dans 10 secondes », éteindre l'écran : l'adhan sonne ; l'arrêter depuis la notification.

## 5. Le test fermé

1. Tester et publier → Tests → Tests fermés → Gérer le canal.
2. Testeurs : créer une liste d'adresses Gmail. Pays : tous ceux où se trouvent des testeurs.
3. Créer une version, y déposer le fichier `.aab`, écrire deux lignes sur les nouveautés, envoyer pour examen.
4. Quand la version est publiée, copier le lien d'inscription et l'envoyer.

**12 personnes au moins, inscrites 14 jours d'affilée.** En inviter 15 à 20. Le compte repart de zéro pour qui se désinscrit.
Chacun ouvre le lien avec le même compte Google que son Play Store. Un APK de test déjà installé doit être retiré avant (ses réglages et sa mémorisation repartent alors de zéro).

### Message aux testeurs

```text
Salam ‘alaykum ! J’ai créé Al-Khalil, une app gratuite et sans pub pour lire, comprendre et mémoriser le Coran. Avant de la publier, Google me demande 12 testeurs pendant 14 jours. Tu veux bien m’aider ?

1. Envoie-moi l’adresse Gmail de ton téléphone Android.
2. Je t’enverrai un lien : ouvre-le, accepte le test et installe l’app.
3. Garde-la 14 jours sans te désinscrire, et utilise-la un peu chaque jour si tu peux.

Dis-moi ce qui ne marche pas, ce que tu ne comprends pas et ce qui te manque. BarakAllahu fik !
```

### À noter pendant les 14 jours

Google le demandera : comment les testeurs ont été trouvés, ce qu'ils ont utilisé, leurs remarques, ce qui a été corrigé.

| Date | Testeur | Remarque | Corrigé dans |
|---|---|---|---|

## 6. La demande de mise en production

Tableau de bord → Demander l'accès à la production. Réponse en sept jours ou moins, en général.

Avant la sortie publique, régler les points ouverts de `docs/DROITS.md` : police des noms de sourates, polices du mushaf et du tajwid, téléchargement des récitations.
