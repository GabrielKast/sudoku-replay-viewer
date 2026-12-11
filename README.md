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

## Format JSON (v1.0)

```json
{
  "version": "1.0",
  "puzzle": [[5, 3, 0, 0, 7, 0, 0, 0, 0], "... 9 lignes de 9 entiers ..."],
  "steps": [
    { "row": 0, "col": 2, "value": 4 },
    { "row": 0, "col": 3, "value": 6 }
  ]
}
```

- `puzzle` : 9 lignes de 9 entiers, `0` = case vide.
- `steps` : affectations dans l'ordre ; `row` et `col` vont de 0 à 8, `value` de 1 à 9. Le champ `"type": "assign"` est facultatif.
- Une étape ne peut pas modifier une case donnée dans la grille initiale.

Exemple complet : `public/examples/example.json`.

## Tests

```sh
npm test
```
