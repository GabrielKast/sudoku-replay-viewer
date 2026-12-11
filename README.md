# Sudoku Replay Viewer

Petite application web qui rejoue, étape par étape, la résolution d'un Sudoku décrite dans un fichier JSON. Elle ne résout rien elle-même : elle affiche uniquement la trace fournie.

## Lancer

```sh
npm install
npm run dev
```

Ouvrez l'URL affichée, puis cliquez sur « Charger l'exemple » ou chargez votre propre fichier (bouton ou glisser-déposer).

Navigation : boutons Début / Précédent / Suivant / Fin, curseur, ou clavier (← → Home End).

Version statique : `npm run build` produit `dist/`, à servir avec n'importe quel serveur statique (`npm run preview` par exemple).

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
- `example.json` : la grille remplie dans l'ordre de lecture ;
- `norvig-classique.json` : la même grille, dans l'ordre de déduction du solveur de [Peter Norvig](https://norvig.com/sudoku.html) ;
- `norvig-difficile.json` : une grille plus difficile, avec les essais ratés et les retours arrière du solveur.

Les deux fichiers `norvig-*` sont produits par `tools/norvig_trace.py` (Python 3, sans dépendance), qui ne fait pas partie de l'application :

```sh
python3 tools/norvig_trace.py '<grille sur 81 caractères>' sortie.json
```

## Tests

```sh
npm test
```
