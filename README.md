# Sudoku Replay Viewer

Petite application web qui rejoue, étape par étape, la résolution d'un Sudoku décrite dans un fichier JSON. Elle ne résout rien elle-même : elle affiche uniquement la trace fournie.

**En ligne : https://gabrielkast.github.io/sudoku-replay-viewer/**

Ouvrir directement une trace : https://gabrielkast.github.io/sudoku-replay-viewer/?trace=examples/norvig-difficile.json (à l'étape 7, une élimination de candidat : `&step=7`)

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

Pour ouvrir une trace à une étape précise, ajoutez `&step=<numéro>` au lien, par exemple `?trace=examples/norvig-difficile.json&step=7`. Pendant la navigation, la barre d'adresse suit l'étape affichée : il suffit de copier le lien pour partager le moment exact.

Le site qui héberge le fichier doit autoriser sa lecture depuis une autre page (en-tête CORS `Access-Control-Allow-Origin`). C'est le cas de `raw.githubusercontent.com` et des Gists GitHub. Une adresse relative (`?trace=examples/norvig-difficile.json`) désigne un fichier servi avec l'application.

Le switch « Afficher les candidats » (activé par défaut) montre les candidats de chaque case vide :
- si la trace n'a pas donné de liste pour la case, les chiffres absents de sa ligne, de sa colonne et de son bloc ;
- si elle en a donné une, cette liste telle quelle (version 1 de l'affichage, par défaut). Voir la question ouverte plus bas sur la version 2.

Navigation : boutons Début / Précédent / Suivant / Fin, curseur, ou clavier (← → Home End).

## Format JSON (v1.2)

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
- Les fichiers en version `1.0` (affectations seules) et `1.1` restent acceptés.

Exemples dans `public/examples/` :
- `example.json` : la grille classique, dans l'ordre de déduction du solveur de [Peter Norvig](https://norvig.com/sudoku.html) (chargée par « Charger l'exemple ») ;
- `norvig-difficile.json` : une grille plus difficile, avec les éliminations de candidats, les essais ratés et les retours arrière du solveur.

Ces deux fichiers sont produits par `tools/norvig_trace.py` (Python 3, sans dépendance), qui ne fait pas partie de l'application. L'option `--candidates` ajoute les étapes de candidats (version 1.2) :

```sh
python3 tools/norvig_trace.py [--candidates] '<grille sur 81 caractères>' sortie.json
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

- Le schéma vérifie la structure. Deux règles dépendent d'autres parties du fichier et ne sont vérifiées que par le viewer : aucune étape ne doit viser une case donnée dans `puzzle`, et une étape de candidats ne doit viser qu'une case vide à ce moment.
- Le schéma refuse les champs inconnus, pour signaler les fautes de frappe ; le viewer, lui, les ignore.

## Questions ouvertes

- [ ] **Masquer ou non les candidats en conflit (version 1 ou 2 de l'affichage) ?**
  Exemple : la trace donne à une case les candidats 2, 5, 9, puis un 5 est placé dans la même ligne.
  - **Version 1 (actuelle, par défaut)** : la case affiche toujours 2, 5, 9 tant que la trace n'envoie pas d'élimination pour cette case. L'écran est juste seulement si le solveur émet aussi les éliminations évidentes (357 au lieu de 17 sur la grille classique avec le solveur de Norvig).
  - **Version 2** : le viewer masque lui-même le 5, car il est déjà dans la ligne ; la case affiche 2, 9. La trace ne contient plus que les vraies déductions.
  - Le choix se fait par la constante `MASK_CONFLICTING_CANDIDATES` dans `src/replay/candidates.ts` (`false` = version 1, `true` = version 2).
  - À savoir : `norvig-difficile.json` a été générée pour la version 2 (`tools/norvig_trace.py --candidates`). Avec la version 1, elle affiche des candidats en conflit avec des chiffres placés.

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
