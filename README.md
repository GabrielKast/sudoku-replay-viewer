# Sudoku Replay Viewer

Petite application web qui rejoue, étape par étape, la résolution d'un Sudoku décrite dans un fichier JSON. Elle ne résout rien elle-même : elle affiche uniquement la trace fournie.

**En ligne : https://gabrielkast.github.io/sudoku-replay-viewer/**

Ouvrir directement une trace : https://gabrielkast.github.io/sudoku-replay-viewer/?trace=examples/norvig-difficile.json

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

Le site qui héberge le fichier doit autoriser sa lecture depuis une autre page (en-tête CORS `Access-Control-Allow-Origin`). C'est le cas de `raw.githubusercontent.com` et des Gists GitHub. Une adresse relative (`?trace=examples/norvig-difficile.json`) désigne un fichier servi avec l'application.

Le switch « Afficher les candidats » (activé par défaut) montre, dans chaque case vide, les candidats donnés par la trace. Si elle n'en donne pas, le viewer affiche les chiffres absents de la ligne, de la colonne et du bloc de la case.

Navigation : boutons Début / Précédent / Suivant / Fin, curseur, ou clavier (← → Home End).

## Format JSON (v1.1)

```json
{
  "version": "1.1",
  "puzzle": [[5, 3, 0, 0, 7, 0, 0, 0, 0], "... 9 lignes de 9 entiers ..."],
  "steps": [
    { "type": "assign", "row": 0, "col": 2, "value": 4 },
    { "type": "unassign", "row": 0, "col": 2, "candidates": [1, 2, 4] }
  ]
}
```

- `puzzle` : 9 lignes de 9 entiers, `0` = case vide.
- `steps` : les étapes, dans l'ordre ; `row` et `col` vont de 0 à 8.
- `assign` place `value` (de 1 à 9) dans une case. Le champ `type` peut être omis : il vaut alors `assign`.
- `unassign` vide une case (retour arrière du solveur) et y affiche les `candidates` : des chiffres de 1 à 9, sans doublon, éventuellement aucun. Ce type demande `"version": "1.1"`.
- Une étape ne peut pas modifier une case donnée dans la grille initiale.
- Les fichiers en version `1.0` (affectations seules) restent acceptés.

Exemples dans `public/examples/` :
- `example.json` : la grille classique, dans l'ordre de déduction du solveur de [Peter Norvig](https://norvig.com/sudoku.html) (chargée par « Charger l'exemple ») ;
- `norvig-difficile.json` : une grille plus difficile, avec les essais ratés et les retours arrière du solveur.

Ces deux fichiers sont produits par `tools/norvig_trace.py` (Python 3, sans dépendance), qui ne fait pas partie de l'application :

```sh
python3 tools/norvig_trace.py '<grille sur 81 caractères>' sortie.json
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

- Le schéma vérifie la structure. Une règle croise deux parties du fichier et n'est vérifiée que par le viewer : aucune étape ne doit viser une case donnée dans `puzzle`.
- Le schéma refuse les champs inconnus, pour signaler les fautes de frappe ; le viewer, lui, les ignore.

## Tests et vérifications

```sh
npm test           # tests (Vitest)
npm run lint       # linter (ESLint)
npm run typecheck  # vérification des types TypeScript
```
