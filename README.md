# Sudoku Replay Viewer

Petite application web qui rejoue, étape par étape, la résolution d'un Sudoku décrite dans un fichier JSON. Elle ne résout rien elle-même : elle affiche uniquement la trace fournie.

**En ligne : https://gabrielkast.github.io/sudoku-replay-viewer/**

Ouvrir directement une trace : https://gabrielkast.github.io/sudoku-replay-viewer/?trace=examples/norvig-difficile.json (à l'étape 7, une élimination de candidat : `&step=7`)

Avec les essais ratés en variantes (format 1.3) : https://gabrielkast.github.io/sudoku-replay-viewer/?trace=examples/norvig-variantes.json

## Lancer le serveur

Prérequis : [Node.js](https://nodejs.org/) 22.12 ou plus récent (`node --version` pour vérifier).

```sh
npm install    # une seule fois, installe les dépendances
npm run dev    # lance le serveur de développement
```

Ouvrez ensuite http://localhost:5173/ dans votre navigateur. Le serveur recharge la page automatiquement à chaque modification du code. Pour l'arrêter : `Ctrl+C` dans le terminal.

Pour le rendre accessible depuis d'autres appareils du même réseau (téléphone, autre ordinateur) : `npm run dev -- --host`, puis utilisez l'adresse « Network » affichée.

Version de production : `npm run build` produit le dossier `dist/`, que `npm run preview` sert localement (http://localhost:4173/) et que n'importe quel hébergement statique peut publier. Le site en ligne est mis à jour automatiquement à chaque push sur `main`.

## Utilisation

Cliquez sur « Charger l'exemple », ou chargez votre propre trace.

Trois façons de charger une trace :
- **un fichier** de votre ordinateur, avec le bouton ou par glisser-déposer. Il est lu par le navigateur, rien n'est envoyé nulle part ;
- **une adresse** (URL) saisie dans le champ prévu, par exemple un fichier sur GitHub (`https://raw.githubusercontent.com/…/trace.json`) ;
- **un lien** vers le viewer contenant `?trace=<adresse>` : la trace s'ouvre directement. Après un chargement par adresse, la barre d'adresse du navigateur contient ce lien, prêt à être partagé.

Pour ouvrir une trace à une étape précise, ajoutez `&step=<numéro>` au lien, par exemple `?trace=examples/norvig-difficile.json&step=7`. Dans un essai raté (version 1.3), le numéro est un chemin : `&step=84.12` est l'étape 12 de l'essai qui est l'étape 84 de la ligne principale (`84.0` : la valeur essayée vient d'être posée), `&step=84.20.3` l'étape 3 d'un essai imbriqué. Pendant la navigation, la barre d'adresse suit l'étape affichée : il suffit de copier le lien pour partager le moment exact.

Le site qui héberge le fichier doit autoriser sa lecture depuis une autre page (en-tête CORS `Access-Control-Allow-Origin`). C'est le cas de `raw.githubusercontent.com` et des Gists GitHub. Une adresse relative (`?trace=examples/norvig-difficile.json`) désigne un fichier servi avec l'application.

Le switch « Afficher les candidats » (activé par défaut) montre les candidats de chaque case vide :
- si la trace n'a pas donné de liste pour la case, les chiffres absents de sa ligne, de sa colonne et de son bloc ;
- si elle en a donné une, cette liste telle quelle (version 1 de l'affichage, par défaut). Voir la question ouverte plus bas sur la version 2.

Liste des coups (à droite de la grille, ou dessous sur un petit écran) : toute la résolution, comme une partie d'échecs.
- Si la trace donne les vagues du solveur (`wave`), une ligne par vague : « Vague 10 · L3C4 ← 5, L6C1 ← 2, L9C7 ← 8 · 6 éliminations ». Une vague est un seul moment du solveur : cliquer dessus montre la grille avec toute la vague appliquée, et ses cases sont surlignées. ▸ déplie la vague pour voir et choisir chaque étape.
- Sans vagues, chaque placement a sa ligne, et les éliminations qui se suivent sont regroupées à part (« ▸ 3 éliminations »), sans les ranger sous un placement : la trace ne dit pas que l'un a causé l'autre.
- Un essai réussi a sa propre ligne : « ★ L1C3 ← 9 essai, après l'échec de 6 ».
- Un essai raté est une ligne rouge, « L1C3 = 6 ✗ une case sans candidat (51 étapes) » : ⊕ déplie ses coups en retrait (et ses propres essais ratés, de la même façon), un clic sur la ligne montre la grille juste avant l'essai.
- Le coup affiché est surligné et la liste défile pour le garder visible ; l'essai raté qui le contient est déplié.

Navigation : boutons Début / Précédent / Suivant / Fin, curseur, ou clavier (← → Home End). Ils se déplacent sur la ligne en cours : la ligne principale, ou l'essai raté dans lequel on est entré.

Essais ratés (traces 1.3) : le switch « Tout dérouler » (activé par défaut, affiché seulement si la trace contient des essais ratés) choisit comment on avance.
- **Tout dérouler** : Suivant entre dans chaque essai raté, le joue jusqu'au bout, puis reprend la ligne après lui ; Précédent fait le chemin inverse. Le curseur couvre toutes les positions (« Position 96 / 320 », avec l'étape de la ligne en cours en dessous) et des bandes rouges sous le curseur montrent où sont les essais ratés, plus foncées pour les essais imbriqués. « Passer la fin de l'essai » (↑) saute à ce qui suit l'essai en cours.
- **Ligne principale** (switch désactivé) : les boutons, le curseur et les flèches restent sur la ligne en cours. Sur une étape d'essai raté, « Entrer dans l'essai » (↓) l'ouvre, la valeur essayée posée ; « Sortir de l'essai » (↑) revient à l'étape de l'essai sur sa ligne.
- Un essai peut en contenir d'autres. Dans les deux modes, ↓ entre dans l'essai affiché, et « Essai précédent / suivant » (Page↑ / Page↓) saute à l'essai précédent ou suivant (essai raté, ou essai réussi de la ligne principale).
- Sous la grille, un bandeau indique où l'on est : « Ligne principale » ou « Essai raté : L4C6 = 3 — une case sans candidat · profondeur 2 », suivi des hypothèses en cours (« Ligne principale › L1C3 = 9 › L4C6 = 3 », en rouge les essais ratés, en bleu les essais réussis). Ces cases sont entourées en pointillé dans la grille, et la grille a un cadre rouge pâle pendant un essai raté. Un essai réussi est décrit « L1C3 ← 9 (essai réussi, après l'échec de 6) ». À la fin de la ligne principale, le bandeau donne le `result` de la trace (« Fin : résolu (2 essais ratés) »).

## Format JSON (v1.3)

```json
{
  "version": "1.2",
  "puzzle": [[5, 3, 0, 0, 7, 0, 0, 0, 0], "... 9 lignes de 9 entiers ..."],
  "steps": [
    { "type": "assign", "row": 0, "col": 2, "value": 4 },
    { "type": "unassign", "row": 0, "col": 2, "candidates": [1, 2, 4] },
    { "type": "eliminateCandidate", "row": 0, "col": 2, "candidates": [1, 4] },
    { "type": "restoreCandidate", "row": 0, "col": 2, "candidates": [1, 2, 4] }
  ]
}
```

- `puzzle` : 9 lignes de 9 entiers, `0` = case vide.
- `steps` : les étapes, dans l'ordre ; `row` et `col` vont de 0 à 8.
- `assign` place `value` (de 1 à 9) dans une case. Le champ `type` peut être omis : il vaut alors `assign`.
- `unassign` vide une case (retour arrière du solveur) et y affiche les `candidates` : des chiffres de 1 à 9, sans doublon, éventuellement aucun. Ce type demande `"version": "1.1"`.
- `eliminateCandidate` et `restoreCandidate` (version `1.2`) fixent les candidats d'une case vide, sans y placer de chiffre. `candidates` est la liste complète **après** l'étape. `eliminateCandidate` la réduit (déduction du solveur), `restoreCandidate` l'agrandit (retour arrière). Pendant l'étape, le viewer montre en rouge barré les chiffres éliminés et en vert les chiffres rétablis.
- Une étape ne peut pas modifier une case donnée dans la grille initiale, et une étape de candidats ne peut viser qu'une case vide à ce moment.
- Les fichiers en version `1.0` (affectations seules), `1.1` et `1.2` restent acceptés.

### Variantes : les essais ratés (version 1.3)

Comme une partie d'échecs commentée : `steps` est la ligne principale, le chemin qui mène à la solution, et chaque essai raté y est accroché, là où il a été tenté, sous forme d'étape `branch` avec ses propres étapes (et éventuellement ses sous-variantes). Pas d'étapes d'annulation : en sortant d'une variante, on revient simplement à la grille d'avant.

```json
{
  "version": "1.3",
  "result": "solved",
  "puzzle": "...",
  "steps": [
    { "type": "eliminateCandidate", "row": 0, "col": 0, "candidates": [1, 3, 6, 9], "wave": 1 },
    { "type": "branch",
      "try": { "row": 0, "col": 2, "value": 6 },
      "outcome": "invalid",
      "steps": [
        { "type": "eliminateCandidate", "row": 0, "col": 5, "candidates": [], "wave": 1 }
      ] },
    { "type": "assign", "row": 0, "col": 2, "value": 9, "attempt": true, "wave": 2 }
  ]
}
```

- `branch` : un essai raté.
  - `try` : la case (`row`, `col`) et la valeur essayée. La case ne doit pas être donnée dans `puzzle` et doit être vide à ce moment de la ligne.
  - `outcome` : pourquoi l'essai a échoué, selon le solveur (le viewer ne le vérifie pas) : `invalid` (une case n'a plus de candidat), `exhausted` (l'essai a atteint le calme et toutes les valeurs essayées à l'intérieur ont échoué : ses étapes se terminent donc par des `branch`), `stopped` (la résolution s'est arrêtée dedans : limite atteinte ou interruption).
  - `steps` : ce qui s'est passé dans l'essai, à partir de la grille d'avant la branche **avec la valeur essayée déjà posée** (elle n'est pas répétée en `assign`). Mêmes règles que partout, branches imbriquées comprises.
  - Sur sa ligne, une branche compte pour une étape mais ne change rien : l'étape suivante s'applique à la grille d'avant la branche.
- `attempt: true` (facultatif, sur `assign`) : ce chiffre est un essai qui a réussi (sur la ligne principale), pas une déduction. Affichage seulement.
- `wave` (facultatif, entier ≥ 1, sur toute étape sauf `branch`) : la vague à laquelle l'étape appartient. Les numéros de vague sont comptés le long de leur ligne ; ils repartent à 1 dans chaque branche. Des étapes consécutives d'une ligne avec le même numéro forment une vague. Affichage seulement.
- `result` (facultatif, en tête de fichier) : comment la résolution s'est terminée : `solved`, `noSolution` (tous les essais ont échoué : la ligne principale s'arrête au calme ou sur une case sans candidat, et les essais sont des `branch` de premier niveau) ou `stopped` (limite atteinte ou interruption). Affichage seulement.
- `unassign` et `restoreCandidate` restent valides en 1.3, y compris dans les branches.
- Le viewer montre une branche comme une étape de sa ligne (la case essayée est mise en évidence) ; on peut y entrer et en sortir (voir « Utilisation »).

Exemples dans `public/examples/` :
- `example.json` : la grille classique, dans l'ordre de déduction du solveur de [Peter Norvig](https://norvig.com/sudoku.html) (chargée par « Charger l'exemple ») ;
- `norvig-difficile.json` (version 1.2) : une grille plus difficile, avec les éliminations de candidats, les essais ratés et les retours arrière du solveur, à plat ;
- `norvig-variantes.json` (version 1.3) : la même résolution, les essais ratés en variantes (19 essais ratés, 6 essais réussis) : 108 étapes sur la ligne principale au lieu de 367, sans étapes d'annulation.

Ces fichiers sont produits par `tools/norvig_trace.py` (Python 3, sans dépendance), qui ne fait pas partie de l'application. L'option `--candidates` ajoute les étapes de candidats (version 1.2), l'option `--variations` écrit les essais ratés en variantes (version 1.3) :

```sh
python3 tools/norvig_trace.py [--candidates] [--variations] '<grille sur 81 caractères>' sortie.json
```

## Schéma JSON

Le format est décrit par un JSON Schema (2020-12), publié à une adresse stable :

https://gabrielkast.github.io/sudoku-replay-viewer/schema/trace.schema.json

- Dans un éditeur comme VS Code, ajouter en tête d'une trace `"$schema": "<adresse ci-dessus>"` active l'autocomplétion et le signalement des erreurs.
- Pour valider la sortie d'un solveur en Python (`pip install jsonschema requests`) :

  ```python
  import json, jsonschema, requests
  schema = requests.get("https://gabrielkast.github.io/sudoku-replay-viewer/schema/trace.schema.json").json()
  jsonschema.validate(json.load(open("trace.json")), schema)
  ```

- Le schéma vérifie la structure. Deux règles dépendent d'autres parties du fichier et ne sont vérifiées que par le viewer : aucune étape ne doit viser une case donnée dans `puzzle`, et une étape de candidats ou un essai (`branch`) ne doit viser qu'une case vide à ce moment de sa ligne.
- Le schéma refuse les champs inconnus, pour signaler les fautes de frappe ; le viewer, lui, les ignore.

## Questions ouvertes

- [ ] **Masquer ou non les candidats en conflit (version 1 ou 2 de l'affichage) ?**
  Exemple : la trace donne à une case les candidats 2, 5, 9, puis un 5 est placé dans la même ligne.
  - **Version 1 (actuelle, par défaut)** : la case affiche toujours 2, 5, 9 tant que la trace n'envoie pas d'élimination pour cette case. L'écran est juste seulement si le solveur émet aussi les éliminations évidentes (357 au lieu de 17 sur la grille classique avec le solveur de Norvig).
  - **Version 2** : le viewer masque lui-même le 5, car il est déjà dans la ligne ; la case affiche 2, 9. La trace ne contient plus que les vraies déductions.
  - Le choix se fait par la constante `MASK_CONFLICTING_CANDIDATES` dans `src/replay/candidates.ts` (`false` = version 1, `true` = version 2).
  - À savoir : `norvig-difficile.json` a été générée pour la version 2 (`tools/norvig_trace.py --candidates`). Avec la version 1, elle affiche des candidats en conflit avec des chiffres placés.

## Évolutions possibles

Proposées pendant le travail sur le format 1.3, pas encore faites.

- [ ] **« Vague suivante »** : avancer d'une vague entière d'un coup, grâce au champ `wave`.
  Exemple : sur la ligne principale, les étapes 1 à 12 portent `"wave": 1` et les étapes 13 à 30 `"wave": 2`. Depuis l'étape 3, « Vague suivante » saute à l'étape 13 et le bandeau affiche « Vague 2 ». Une variante possible : jouer toute la vague en une position, en montrant ensemble toutes les cases qui changent.
  - La liste des coups regroupe déjà les étapes par vague, et un clic sur une vague la joue d'un coup. Il reste à le faire avec un bouton (et une touche) sous la grille.
  - Le solveur CSP écrit les vagues. `tools/norvig_trace.py` n'en écrit pas, car la propagation de Norvig est récursive.

## Tests et vérifications

```sh
npm test           # tests (Vitest)
npm run lint       # linter (ESLint)
npm run typecheck  # vérification des types TypeScript
```

## Temps de réalisation

Ce viewer a été développé avec [Claude Code](https://claude.com/claude-code) le 11 décembre 2026, de la première requête (10 h 05) à la dernière (11 h 43), soit **1 h 38 environ**. Cela couvre la première version, les formats 1.1 et 1.2, le chargement par URL, le JSON Schema, le déploiement sur GitHub Pages et la documentation.

Tokens consommés sur la session (190 réponses de Claude, mesurés dans le journal de Claude Code) :

| Type | Tokens |
|---|---:|
| Lecture du cache (relecture du contexte à chaque réponse) | 30 790 717 |
| Écriture dans le cache (nouveau contenu : messages, fichiers lus, résultats) | 243 308 |
| Entrée hors cache | 490 |
| Sortie (code, documentation, réponses) | 170 646 |
| **Total** | **31 205 161** |

Soit environ 415 000 tokens « neufs » (entrée et sortie), relus d'une réponse à l'autre ; la lecture du cache représente 98,7 % du total.

Pour donner l'échelle : c'est le temps qu'il a fallu pour remplacer 25 switches du clavier par des switches silencieux tactiles, ce qui a été fait en parallèle pendant toute l'implémentation.
