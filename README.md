# Sondages en direct

```sh
docker compose up --build -d
```

- Participants sur http://localhost:3000
- Animateur sur http://localhost:3000/animator.html
- Token de test `animateur-test`, configurable avec `ANIMATOR_TOKEN` dans `.env`
- [Dépôt Git](https://github.com/inessben/tp2-web-temps-reel)

F1 à F10 sont implémentées. B3 a été réalisés

## Événements Socket.IO

| Événement | Sens | Données |
|---|---|---|
| `rooms:list` | Serveur → client connecté | Noms des salles |
| `room:join` | Participant → serveur | Nom de salle |
| `room:members` | Serveur → participants de la salle | Pseudos présents |
| `room:error` | Serveur → participant demandeur | Motif du refus |
| `poll:open` | Animateur → serveur | Salle, question, tableau des choix |
| `poll:close` | Animateur → serveur | Salle |
| `poll:opened` | Serveur → animateur demandeur | Sondage créé |
| `poll:error` | Serveur → animateur demandeur | Motif du refus |
| `poll:state` | Serveur → salle et animateurs à l’ouverture et après un vote, ou au participant qui rejoint la salle | Sondage et résultats actuels |
| `poll:closed` | Serveur → salle et animateurs | Sondage et résultats finaux |
| `poll:vote` | Participant → serveur | Identifiant du sondage et choix |
| `vote:accepted` | Serveur → participant demandeur | Aucune donnée |
| `vote:error` | Serveur → participant demandeur | Motif du refus |

Un sondage contient `id`, `room`, `question`, `choices` et `open`. Les événements d’état et de clôture contiennent `{ poll, results }`, où chaque résultat contient `choice` et `count`.
