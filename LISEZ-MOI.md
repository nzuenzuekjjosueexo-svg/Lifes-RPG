# Life RPG — mise en ligne et installation

Life RPG peut s'installer comme une vraie application (téléphone et PC) et marcher sans connexion.
Pour ça, il faut le mettre sur le web. GitHub Pages le fait gratuitement.

## 1. Mettre l'appli en ligne (une seule fois, environ 5 minutes)

1. Va sur **github.com** et connecte-toi.
2. Clique sur **+** (en haut à droite) puis **New repository**.
3. Nom du dépôt : `life-rpg`. Laisse **Public**. Ne coche rien d'autre. Clique **Create repository**.
4. Sur la page du dépôt vide, clique sur le lien **uploading an existing file**.
5. Décompresse `life-rpg.zip`, ouvre le dossier, **sélectionne tout son contenu** (fichiers `index.html`, `sw.js`... et dossiers `fonts` et `icons`) et glisse-le dans la page GitHub.
   Attends la fin du téléversement (les dossiers doivent apparaître dans la liste).
6. En bas, clique **Commit changes**.
7. Va dans **Settings** (onglet du dépôt), puis **Pages** (menu de gauche).
   Sous **Build and deployment**, choisis **Deploy from a branch**, branche **main**, dossier **/ (root)**, puis **Save**.
8. Attends 1 à 2 minutes. Ton appli est alors à l'adresse :
   `https://TON-PSEUDO.github.io/life-rpg/`

## 2. Installer l'application

- **Android (Chrome) ou PC (Chrome, Edge)** : ouvre l'adresse, va dans **Réglages** de l'appli, puis touche **Installer Life RPG**.
  Sinon, utilise le menu du navigateur : « Installer l'application » ou « Ajouter à l'écran d'accueil ».
- **iPhone / iPad (Safari)** : touche **Partager**, puis **Sur l'écran d'accueil**.

Dans **Réglages > Application**, « Utilisable hors-ligne » doit afficher **Prêt**.

## 3. Premier lancement

À la première ouverture, un tutoriel en 6 étapes explique l'appli et te laisse choisir tes premières quêtes. Tu peux le revoir à tout moment : **Réglages > Aide > Revoir le tutoriel**.

## 4. Reprendre tes données

Tes données restent sur chaque appareil (il n'y a pas encore de synchronisation).
Pour les transférer depuis l'ancienne version (le fichier ouvert sur ton PC) :
1. Dans l'ancienne version : **Réglages > Exporter la sauvegarde**.
2. Dans la nouvelle (en ligne) : **Réglages > Importer une sauvegarde**, et choisis le fichier exporté.

Le navigateur du PC et l'appli installée sur le téléphone ont chacun leurs données : utilise l'export puis l'import pour les passer de l'un à l'autre.

## 5. Mettre à jour l'appli

Sur la page du dépôt GitHub : **Add file > Upload files**, glisse les fichiers modifiés, puis **Commit changes**.
Au prochain lancement avec une connexion, l'appli se met à jour toute seule. Aucun numéro de version à changer.

## Bon à savoir

- Un dépôt GitHub gratuit est **public** : le code est visible par tout le monde, **pas tes données** (elles restent sur ton appareil).
- L'appli marche aussi ouverte comme un simple fichier, mais sans installation ni mode hors-ligne.
- Conçu par DexoTech.

## Protocoles de publication

**Principal : GitHub Pages** (décrit plus haut). Gratuit, adresse en `github.io`, mise à jour par simple téléversement.

**Alternatives équivalentes** (même dossier, rien à modifier) :
- **Netlify Drop** : glisser le dossier sur la page « Netlify Drop » ; une adresse est créée tout de suite (créer un compte pour la garder).
- **Cloudflare Pages** ou **Vercel** : relier le dépôt GitHub, publication automatique à chaque modification.
- **Ton propre hébergement** : copier le dossier tel quel. L'adresse doit être en **https**, sinon l'installation et le mode hors-ligne ne fonctionnent pas.

**Après la mise en ligne, vérifie dans l'ordre :**
1. L'adresse s'ouvre et le tutoriel se lance.
2. Réglages > Application : « Utilisable hors-ligne » affiche **Prêt**.
3. Coupe le réseau, recharge : l'appli démarre toujours.
4. Installe-la (Android/PC : bouton dans Réglages ; iPhone : Partager > Sur l'écran d'accueil).
5. Importe ta sauvegarde (voir plus haut).

**Avant de la partager à d'autres personnes :** chacun a ses propres données sur son appareil (pas de compte pour l'instant). Le compte et les duels entre joueurs viendront avec Supabase : voir `SUIVI-CAHIER-DES-CHARGES.md`.
