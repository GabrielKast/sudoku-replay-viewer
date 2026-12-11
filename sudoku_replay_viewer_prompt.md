# Projet 2 — Sudoku Replay Viewer

## Objectif

Développer une petite application web autonome permettant de visualiser graphiquement la résolution d'un Sudoku à partir d'un fichier JSON.

Cette application constitue un projet parallèle au projet de solveur CSP. Elle ne doit contenir aucune logique de résolution : son rôle est uniquement de lire une trace de résolution préexistante et de la restituer visuellement.

L'objectif est de pouvoir partager un fichier JSON lors d'une conférence, afin que le public puisse charger une résolution et en parcourir les étapes.

## 1. Modèle de données

Définir un modèle de données JSON simple et explicite.

Le JSON doit contenir :
- La grille initiale de Sudoku.
- Une liste ordonnée d'étapes de résolution.

Pour la première version, chaque étape correspond à l'affectation d'une valeur à une cellule.

Exemple conceptuel :

```json
{
  "version": "1.0",
  "puzzle": [
    [5, 3, 0, 0, 7, 0, 0, 0, 0],
    [6, 0, 0, 1, 9, 5, 0, 0, 0],
    [0, 9, 8, 0, 0, 0, 0, 6, 0],
    [8, 0, 0, 0, 6, 0, 0, 0, 3],
    [4, 0, 0, 8, 0, 3, 0, 0, 1],
    [7, 0, 0, 0, 2, 0, 0, 0, 6],
    [0, 6, 0, 0, 0, 0, 2, 8, 0],
    [0, 0, 0, 4, 1, 9, 0, 0, 5],
    [0, 0, 0, 0, 8, 0, 0, 7, 9]
  ],
  "steps": [
    {
      "row": 0,
      "col": 2,
      "value": 4
    },
    {
      "row": 0,
      "col": 3,
      "value": 6
    }
  ]
}
```

Les indices des lignes et colonnes sont compris entre 0 et 8. La valeur 0 représente une cellule vide dans la grille initiale.

Ce modèle pourra être étendu ultérieurement pour représenter d'autres types d'événements, notamment les éliminations de candidats, les contradictions et le backtracking. Ces extensions ne font pas partie du périmètre initial.

## 2. Application web

Développer une application web simple, autonome et légère.

React, TypeScript ou toute autre technologie adaptée peut être utilisée. Le choix technologique doit privilégier la simplicité et la facilité de maintenance.

L'application doit proposer :
- Un affichage graphique d'une grille de Sudoku 9×9.
- Un moyen de charger un fichier JSON.
- L'affichage de la grille initiale.
- L'application progressive des étapes contenues dans le JSON.
- Une navigation dans l'historique de résolution.

## 3. Contrôles de navigation

L'interface doit proposer les contrôles suivants :

- **Début** : revenir à la grille initiale.
- **Précédent** : revenir à l'étape précédente.
- **Suivant** : appliquer l'étape suivante.
- **Fin** : afficher la grille finale.
- Un indicateur de progression, par exemple « Étape 12 / 45 ».
- Éventuellement, un curseur permettant de naviguer directement vers une étape donnée.

La navigation doit être réversible. Revenir en arrière doit restaurer exactement l'état précédent de la grille.

## 4. Règles d'architecture

Séparer clairement :
- Le modèle de données JSON.
- Le mécanisme de lecture et de validation du JSON.
- Le moteur de replay, qui applique les événements à la grille.
- L'interface graphique.

Le replay doit être déterministe : pour une même grille et une même séquence d'étapes, l'état affiché à une position donnée doit toujours être identique.

L'application ne doit jamais essayer de résoudre le Sudoku elle-même.

## 5. Hors périmètre de la première version

Ne pas implémenter :
- Un solveur de Sudoku.
- La recherche de solutions.
- La propagation de contraintes.
- Le calcul des candidats.
- La génération de puzzles.
- Des algorithmes de résolution avancés.
- Un système de compte utilisateur ou de backend.

## 6. Critères d'acceptation

La première version est considérée comme terminée si :

1. Un fichier JSON conforme peut être chargé.
2. La grille initiale est correctement affichée.
3. Chaque étape applique une affectation à la cellule concernée.
4. Le bouton **Suivant** permet de parcourir la résolution.
5. Le bouton **Précédent** restaure l'état antérieur.
6. Les boutons **Début** et **Fin** fonctionnent.
7. Le lecteur ne contient aucune logique de résolution.
8. Le projet peut être lancé localement simplement.

## 7. Approche de développement

Commencer par définir précisément le modèle JSON et les invariants du replay.

Puis :
1. Implémenter le modèle de données.
2. Implémenter le moteur de replay indépendamment de l'interface.
3. Tester la navigation avant/arrière.
4. Construire l'interface graphique.
5. Ajouter le chargement de fichier JSON.
6. Fournir un fichier JSON d'exemple.

Privilégier une architecture simple. Le projet doit rester suffisamment petit pour être développé rapidement et servir de support de démonstration lors d'une conférence.

**Ne pas chercher à adapter une application de résolution de Sudoku existante.** Concevoir le lecteur à partir du besoin originel, avec une architecture minimale. Les bibliothèques génériques utiles (par exemple pour l'interface web) peuvent être utilisées, mais ne pas reprendre un solveur ou une application complète dont il faudrait détourner l'architecture.
