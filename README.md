# Site du BDE

Vie du lycée et tournois du midi. Cette version est une **démo** : toutes les données sont inventées et restent dans le navigateur.

## Lancer le site sur un ordinateur

    npm install
    npm run dev

## Vérifier avant de publier

    npm run lint
    npm test
    npm run build
    npm run preview   # sert le site comme GitHub Pages

Chaque envoi sur `main` publie le site automatiquement.

## Où se trouve quoi

- `src/pages` : les pages. `src/pages/bde` : l'espace BDE.
- `src/composants` : les morceaux communs (menu, cartes, motifs).
- `src/domaine` : les règles, sans affichage ni stockage.
- `src/stockage/contrat.ts` : ce que les pages peuvent demander.
- `src/stockage/demo` : le stockage de la démo et ses exemples fictifs. Le vrai site aura le sien, sans toucher aux pages.

Ne jamais mettre dans ce dépôt une clé secrète ou une donnée d'élève : il est public.
