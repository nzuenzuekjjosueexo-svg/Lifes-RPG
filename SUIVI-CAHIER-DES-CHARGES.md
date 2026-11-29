# Suivi du cahier des charges — Life RPG

Ce fichier reprend, point par point, le cahier « Corrections et Évolutions » et dit où on en est.

| # | Point du cahier | État | Détail |
|---|---|---|---|
| 1 | Logo vide dans le carré bleu de la barre latérale | Fait | L'icône (anneau de progression + coche) est dessinée dans le carré. |
| 1 | « N » sur le bouton Nouvelle quête | Fait | Remplacé par une icône « + ». Le raccourci `N` reste indiqué dans la barre latérale. |
| 1 | XP et confettis en haut à gauche | Corrigé | Cause : la position du rond était lue après le redessin de la liste (donc 0,0). Les effets partent maintenant du rond touché. |
| 2 | Onglet Quêtes « pauvre » | Laissé tel quel | Comme demandé. |
| 3 | Courbe d'XP trop dure après le niveau 13 | Fait | Les niveaux 1 à 8 sont inchangés. Ensuite +40 XP par niveau (au lieu de +25 % cumulés). Niveau 13 : 677 XP au lieu de 1 455 pour passer au suivant. Même logique pour les stats. |
| 3 | Mini-personnage lié aux stats | Fait | Teint, coiffure et couleur au choix (Réglages). La tenue et l'accessoire suivent ta classe, le cadre suit ton niveau (argent 5, or 10, dégradé 20). |
| 3 | Dimension multijoueur, petits affrontements | Première version | **Arène** : 3 rivaux par jour (facile, égal, difficile) générés d'après tes stats, combat animé, XP en cas de victoire, 3 nouveaux succès. Les rivaux sont des personnages générés, **pas de vrais joueurs** : il faut un serveur (voir plus bas). |
| 4 | Talents : cartes sur plusieurs lignes quand le menu est ouvert | Corrigé | Les 5 colonnes tiennent sur une seule ligne à toutes les largeurs de PC, menu ouvert ou réduit. Quand la place manque, les descriptions passent en infobulle. |
| 4 | Arbre trop pauvre | Fait (option 2) | 6 paliers par stat (niveaux 2, 4, 6, 8, 10, 12) au lieu de 3 : 30 talents au total. |
| 5 | Succès et Inventaire | Laissé en l'état | 27 succès (5 de plus : arène, maîtrise d'une stat, 30 talents). À enrichir plus tard. |
| 6 | Effet de verre absent, bascule Complet/Réduit cassée | Corrigé | Verre translucide par défaut (barre, cartes, feuilles). « Réduit » donne des surfaces pleines sans flou, et « Complet » revient exactement à l'état d'origine (testé 3 allers-retours, en clair et en sombre). |
| 6 | Espace compte | Préparé | Section « Espace compte » ajoutée (mode local, avantages à venir). Le vrai compte arrive avec Supabase. |
| 6 | Effets sonores | En attente | Comme demandé. Les sons existent (désactivés par défaut) et sont générés par l'appli. |
| 7 | PC, iPhone et Android | En cours | PC et mobile testés dans un navigateur simulé. **À valider sur tes vrais appareils**, surtout l'installation sur iPhone. |

## Pour que l'arène devienne un vrai multijoueur

1. Créer un projet **Supabase** (gratuit) : comptes, base de données.
2. Chaque joueur publie un **instantané** de son personnage (niveau, 5 stats, classe, apparence) — jamais ses quêtes.
3. Les rivaux du jour sont choisis parmi les instantanés d'autres joueurs de niveau proche. Le moteur de combat actuel fonctionne déjà sur des instantanés : il suffit de remplacer la fonction qui génère les rivaux.
4. Protéger les données (règles d'accès Supabase) et prévoir une politique de confidentialité avant d'ouvrir à d'autres personnes.
