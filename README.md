# Al-Khalil

Coran page par page (mushaf de Médine), phonétique, traductions, tafsirs, mémorisation et écoute.
Parcours quotidien, quiz, khatma, journal personnel, recherche dans la traduction et sauvegarde, sans compte
ni publicité.
Application web (JavaScript sans framework, Vite) emballée pour Android et iOS avec Capacitor.

## Démarrer dans VS Code

Prérequis : [Node.js](https://nodejs.org) 22.12 ou plus récent, Python 3.10+, Git, environ 3 Go libres.

```bash
npm install
npm run data      # télécharge les sources et construit public/data (quelques minutes, une seule fois)
npm run dev       # ouvre l'adresse affichée, en général http://localhost:5173
```

Ensuite, dans le dossier du projet, lancez Claude Code : il lit `CLAUDE.md`.

Le dossier `.data-cache/` (environ 2,5 Go) peut être supprimé après `npm run data`.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | développement avec rechargement automatique |
| `npm run lint` | vérification du code |
| `npm test` | teste les règles de dates, construit l'app et lance les tests navigateur (`npx playwright install chromium` la première fois, sinon le Chrome installé est utilisé) |
| `npm run check:audio` | vérifie que chaque récitateur répond |
| `npm run build` | version de production dans `dist/` |

## Android

Avec [Android Studio](https://developer.android.com/studio) installé :

```bash
npm run build
npx cap add android     # une seule fois, après avoir choisi appId dans capacitor.config.json
npm run android         # synchronise et ouvre Android Studio
```

Sans Android Studio : poussez le projet sur GitHub, onglet **Actions → Android → Run workflow**,
puis téléchargez l'APK produit. Google Play demande un fichier `.aab` signé (`./gradlew bundleRelease`).

## iOS

Il faut un Mac avec Xcode 26 ou plus récent :

```bash
npm run build
npx cap add ios         # une seule fois
npm run ios
```

Sans Mac, le workflow **iOS** vérifie seulement que l'app compile. La publication demande
un compte développeur Apple et la signature.

## Avant toute publication

Lire `docs/DROITS.md` : plusieurs textes, polices et récitations demandent une vérification ou une autorisation.
