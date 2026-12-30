# Tactiqle, partie navigateur

Tactiqle est un coach d'échecs : il trouve l'erreur que tu refais, et te la fait retravailler. Ce dépôt contient tout ce qui tourne dans le navigateur. Le serveur (import des parties, comptes, axe de travail) n'en fait pas partie.

Tactiqle n'est pas affilié à Chess.com.

## Construire

Il faut Node 20 ou plus récent.

```
npm ci
npm run build
```

Le résultat est dans `dist/`. `npm run dev` ouvre l'app sur http://localhost:3000 ; elle attend un serveur Tactiqle sur `/api`, dont l'adresse se règle avec `TACTIQLE_API`.

## Licence

Copyright (C) 2026 Pixle Solutions

Ce programme est un logiciel libre : tu peux le redistribuer et le modifier selon les termes de la licence publique générale GNU, version 3, publiée par la Free Software Foundation. Il est distribué sans aucune garantie. Le texte complet est dans `LICENSE`.

`src/assets/maia3.onnx` est le réseau Maia-3 de [CSSLab](https://github.com/CSSLab/maia3), université de Toronto. Il est sous AGPL-3.0, poids compris, et repris sans changement de [maia-platform-frontend](https://github.com/CSSLab/maia-platform-frontend). La GPL-3.0 et l'AGPL-3.0 permettent de les réunir (article 13 de chacune).

Les licences des briques utilisées sont dans `public/licences.txt`. Le code source de Stockfish.js est sur [github.com/nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js).
