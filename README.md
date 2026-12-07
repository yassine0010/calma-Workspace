# Calma WorkSpace

Application universitaire de réservation de salles de coworking. Le client choisit une salle, obtient un devis, confirme sa réservation et retrouve son reçu après le passage en caisse. Le gérant, l’agent de paiement et l’agent de suivi disposent chacun d’un espace dédié.

## Démarrer sous Windows

Avec Node.js 24 installé, ouvrez PowerShell dans `calma-workspace`, puis lancez

```powershell
npm.cmd ci
npm.cmd start
```

Ouvrez [le site local](http://127.0.0.1:3001). Cette commande compile l’interface et démarre le site et son API sur le même port. Gardez le terminal ouvert pendant l’utilisation.

### Mode développement

1. Installez Node.js 24 avec l’installateur Windows de [Node.js](https://nodejs.org/fr/download). Gardez npm dans les options d’installation. Le projet a été vérifié avec Node.js 24.11.1.
2. Ouvrez le dossier `calma-workspace` dans VS Code, puis ouvrez un nouveau terminal. Vérifiez que `node -v` affiche la version attendue.
3. Dans ce dossier, exécutez les commandes suivantes.

```powershell
npm install
npm run dev
```

Ouvrez [Calma WorkSpace](http://127.0.0.1:5173). Vite écoute sur le port 5173 et transmet les appels `/api` à Express sur le port 3001. Gardez le terminal ouvert pendant la présentation. Pour arrêter les deux serveurs, utilisez Ctrl+C. Si PowerShell bloque le script npm.ps1, utilisez `npm.cmd install` et `npm.cmd run dev`.

La première installation télécharge les dépendances. Ensuite, l’application, les photos, les reçus et la base fonctionnent localement. SQLite est intégré à Node.js 24. Le message signalant que le module SQLite est expérimental sur certaines versions de Node 24 permet de poursuivre normalement.

## Comptes de démonstration locale

Mot de passe commun aux cinq comptes de démonstration : **Calma2026!**. Les inscriptions publiques créent exclusivement des comptes clients.

| Espace | Adresse email | Fonction à montrer |
| --- | --- | --- |
| Gérante | gerant@calma.local | Salles, tarifs, réservations, autorisations et statistiques |
| Agent de paiement | paiement@calma.local | Règlements, reçus et avoirs |
| Agente de suivi | suivi@calma.local | Planning, pointage et historique |
| Cliente A, Lina | lina@calma.local | Réservation, profil, abonnements et décision de cession |
| Client B, Sami | sami@calma.local | Demande et récupération du créneau |

Utilisez le bouton de déconnexion en haut de page pour changer de rôle. Deux fenêtres privées indépendantes ou deux navigateurs permettent de conserver des sessions distinctes.

## Démonstration en classe

1. **Catalogue.** Depuis l’accueil, consultez les cinq salles. Ouvrez **Rechercher un créneau** et recherchez un créneau futur en précisant la date, les heures et le nombre de personnes. Ouvrez les détails pour consulter les équipements, les activités compatibles et les tarifs.
2. **Réservation et paiement.** Avec Lina, réservez Le Jardin dans au moins deux jours de 09 h à 10 h, pour une personne en révision personnelle. Calculez le prix et confirmez depuis le récapitulatif. La fiche **Détails du paiement** affiche la référence, le tarif convenu, le solde en TND et les instructions de règlement. Le client retrouve cette fiche depuis **Mes paiements** ou le détail de sa réservation. Avec l’agent de paiement, ouvrez **Paiements en attente**, recherchez la référence, ouvrez la ligne correspondante, puis le mode de paiement. Téléchargez le PDF depuis **Consulter les reçus**.
3. **Cession.** Avec Sami, ouvrez **Demandes de cession** et demandez le créneau de Lina. Avec Lina, lisez la notification puis acceptez la demande. Avant le paiement, le créneau appartient encore à Lina. Avec l’agent de paiement, sélectionnez la ligne **Cession** au nom de Sami et enregistrez le règlement. Sami voit désormais la réservation et son propre reçu. Lina retrouve son paiement initial et l’avoir à traiter. L’expiration est également vérifiée par le test automatisé sans attendre une journée.
4. **Suivi.** Avec l’agente de suivi, choisissez la date du créneau pour voir les périodes libres, occupées et de préparation. Dans **Gestion des présences**, pointez une réservation qui a déjà commencé. La réservation de démonstration de La Verrière commence à 15 h le jour du premier lancement. Chaque correction ajoute une ligne dans **Historique des présences**.
5. **Gestion.** Avec la gérante, ajoutez une salle ou modifiez ses tarifs. Le catalogue reflète la modification et les nouveaux devis utilisent les nouveaux tarifs. Dans **Statistiques**, choisissez la date de la réservation pour visualiser son effet sur l’occupation.
6. **Mineur.** Créez un compte avec une date de naissance correspondant à moins de 18 ans. Une réservation nécessite une déclaration parentale. Dans **Mon profil**, renseignez le responsable et sa déclaration. La gérante peut lire puis valider la déclaration dans **Autorisations parentales**. Le client peut alors réserver.
7. **Abonnement.** Définissez une formule avec la gérante. Souscrivez-la avec un client, puis comparez le devis d’un créneau pendant sa période de validité avec celui d’un créneau ultérieur.
8. **Annulation.** Avec le titulaire, annulez une réservation au moins 24 heures avant son début. Relancez la recherche publique pour constater que le créneau est libéré.

## Règles de gestion

- **Disponibilité.** Ouverture de 08 h à 20 h, heures locales du serveur. Les réservations se font dans le futur et sur une seule journée. Le battement de chaque salle est exprimé en minutes. Avec 15 minutes de battement, un créneau finissant à 14 h permet un début à 14 h 15. Capacité, activité, durée maximale et nature sont contrôlées à la confirmation.
- **Concurrence.** `BEGIN IMMEDIATE` prend le verrou d’écriture SQLite avant la vérification des horaires. La vérification, la réservation et la notification sont validées ensemble. En cas d’erreur, la transaction est annulée.
- **Tarif en dinars tunisiens.** Le prix de base est le minimum entre le tarif horaire multiplié par la durée en minutes divisée par 60 et le forfait journalier. La remise d’abonnement s’applique ensuite. Le total est arrondi à deux décimales. À 12 DT/h avec un forfait de 70 DT, deux heures coûtent 24 DT et huit heures coûtent 70 DT. Une remise de 10 % ramène ces montants à 21,60 DT et 63 DT. Le prix confirmé et le tarif appliqué sont conservés. Pour les réservations antérieures à cette mise à jour, seul le total enregistré est disponible.
- **Abonnements.** Une seule formule active par client. La souscription démarre le jour même et expire à la même date du mois suivant, ou au dernier jour du mois suivant si nécessaire. La date de fin est exclue. La remise dépend de la date du créneau. Les conditions sont copiées à la souscription.
- **Mineurs.** La date de naissance est enregistrée à l’inscription et demeure fixe. Les trois états sont « En attente », « Fournie » et « Validée ». La restriction s’applique aussi au bénéficiaire d’une cession.
- **Statuts.** Une réservation « Confirmée » bloque le créneau dès sa création. Son paiement reste « En attente de paiement » jusqu’au règlement par l’agent. Les avoirs restent à traiter en caisse.
- **Désactivation.** Une salle désactivée sort du catalogue et de la recherche. Les réservations existantes restent accessibles au titulaire et au personnel. Le gérant peut réactiver la salle.
- **Paiement et cession.** Le montant correspond au prix confirmé. Une contrainte unique autorise un règlement par réservation et par titulaire. Une seule demande peut être ouverte pour le créneau. Après acceptation, le demandeur dispose de 24 heures au maximum, dans la limite du début du créneau. Le serveur contrôle l’échéance aux appels API et à l’encaissement. Paiement, changement de titulaire, reçu et éventuel avoir sont enregistrés dans une seule transaction. Une réservation déjà cédée ne peut plus être transférée. Si le titulaire initial avait payé, son avoir est égal à son paiement. Une réservation initialement impayée ne crée aucune somme à rembourser.
- **Annulation.** Possible jusqu’à 24 heures avant le début. Elle libère le créneau, clôt les cessions ouvertes et enregistre un avoir pour un règlement déjà reçu. L’agent enregistre uniquement les opérations locales.
- **Notifications.** Un rappel unique est produit lors de la consultation du tableau de bord ou des notifications dans les 24 heures précédant une réservation.
- **Statistiques.** Le total des réservations inclut les annulations. L’occupation du jour correspond aux minutes confirmées divisées par le nombre de salles multiplié par les 720 minutes d’ouverture. Les revenus sont les encaissements bruts enregistrés. Les avoirs à traiter sont consultables séparément.

## Lire le code

| Fichier | Contenu |
| --- | --- |
| `backend/base.js` | Tables, relations, données initiales, transactions et écritures communes |
| `backend/regles.js` | Validation, disponibilité, prix, minorité et échéances |
| `backend/serveur.js` | Express, sessions, accès, profil, salles et réservations |
| `backend/gestion.js` | Cessions, caisse, PDF, planning, abonnements et statistiques |
| `frontend/src/main.jsx` | Navigation publique et menus des quatre rôles |
| `frontend/src/public.jsx` | Accueil, catalogue, détails, inscription et connexion |
| `frontend/src/client.jsx` | Réservation, paiements, profil et services du client |
| `frontend/src/reglements.jsx` | Soldes, instructions de paiement, détail et accès au reçu personnel |
| `frontend/src/equipe.jsx` | Formulaires de gestion, pointage et caisse |
| `frontend/src/commun.jsx` | Appels API et composants partagés |
| `frontend/src/style.css` | Présentation sur ordinateur et mobile |

La base `backend/calma.sqlite` se crée au premier démarrage. Les données de démonstration sont ajoutées uniquement si la table des utilisateurs est vide. Pour sauvegarder la base, arrêtez d’abord le serveur puis copiez le fichier SQLite. Les sessions durent huit heures au maximum et se terminent au redémarrage du backend. Les comptes et les opérations restent dans SQLite.

## Vérifications

```powershell
npm test
npm run build
```

Le test utilise une base temporaire et un port libre. Il exerce les routes HTTP avec de vraies sessions, notamment le conflit simultané, le battement à la minute près, le double paiement, la cession payée et expirée, l’accès au reçu, l’annulation, la remise et l’autorisation parentale. La compilation du frontend produit `frontend/dist`.

## Correspondance Jira

| Sprint | Stories | Fonctionnalités |
| --- | --- | --- |
| 1 · 30 SP | CALMA-8 à CALMA-14 | Inscription, connexion, accès, profil, gestion, recherche et catalogue des salles |
| 2 · 19 SP | CALMA-15 à CALMA-19 | Réservation, conflits, capacité et durée, battement, nature et activité |
| 3 · 16 SP | CALMA-21 à CALMA-24 | Tarif, règlement, reçu PDF et planning quotidien |
| 4 · 42 SP | CALMA-20 et CALMA-25 à CALMA-30 | Annulation, présences, statistiques, abonnements, autorisations, notifications et cession |

## Photographies

Les cinq photographies de démonstration sont conservées dans `frontend/public/images`. Sources Unsplash : [Le Jardin](https://images.unsplash.com/photo-1497215728101-856f4ea42174), [La Verrière](https://images.unsplash.com/photo-1497366811353-6870744d04b2), [Le Studio](https://images.unsplash.com/photo-1524758631624-e2822e304c36), [L’Atelier](https://images.unsplash.com/photo-1497366858526-0766cadbe8fa), [Le Salon](https://images.unsplash.com/photo-1497215842964-222b430dc094).

