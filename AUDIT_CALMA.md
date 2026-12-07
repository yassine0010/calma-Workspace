# Audit initial de Calma WorkSpace

## Périmètre et vérification initiale

Le projet utilise React avec Vite, une navigation par fragment d’URL, Express 5, des sessions par cookie, bcrypt, SQLite intégré à Node 24 et PDFKit. Le test HTTP initial passe avec Node 24.11.1 sur une base temporaire.

| Domaine | Fonctionnement observé | Lacune ou correction nécessaire |
| --- | --- | --- |
| Comptes et rôles (8–11) | Inscription client, connexion, profil, contrôle serveur par rôle et vérification du titulaire | Le retour après connexion est perdu à l’actualisation. Le profil est accessible uniquement depuis la barre latérale. |
| Salles et recherche (12–14) | Catalogue, détail, recherche date/heures/capacité et édition des salles via l’API | Désactivation absente. Les critères du créneau recherché sont perdus avant réservation. |
| Réservations (15–19, 21) | Devis serveur, contrôle de capacité, activité, durée et battement. Le verrou SQLite précède le contrôle final. | Le récapitulatif ne montre que le prix. La confirmation mène à une impasse pour le règlement. Aucun détail de réservation accessible par URL. |
| Annulation (20) | Le titulaire peut annuler au moins 24 h avant le début. Le serveur libère le créneau et crée un avoir si nécessaire. | La confirmation du bouton ne précise pas le sort du règlement. |
| Caisse et reçus (22–23) | Agent habilité, règlement manuel, unicité par réservation et payeur, PDF réservé au payeur ou à la caisse | La liste client affiche seulement les encaissements. Aucun écran de détail, aucune recherche par référence en caisse. Le tarif appliqué n’est pas historisé, seul le total l’est. |
| Planning, présences et statistiques (24–26) | Planning journalier hors annulations, pointage horodaté, occupation et encaissements calculés en SQL | Historique mêlé au pointage. Conserver les réservations existantes au planning après désactivation d’une salle. |
| Abonnements, mineurs et notifications (27–29) | Conditions d’abonnement copiées en base, contrôle parental serveur, validation gérant, notifications persistantes | Rendre les notifications accessibles depuis l’en-tête et préciser la suite après une confirmation. |
| Cession (30) | Décision du titulaire, échéance, paiement du demandeur, transfert en place et avoir initial transactionnels | Le demandeur accepté manque d’instructions de règlement et de lien vers la caisse côté client. |

## Modèle à conserver

Les utilisateurs, profils et autorisations sont liés par identifiant. Chaque réservation référence une salle et un titulaire. Les paiements et reçus conservent l’identité du payeur même après cession. Les présences, cessions et notifications possèdent leur propre historique. Les formules et souscriptions distinguent conditions actuelles et conditions souscrites.

Une réservation confirmée immobilise déjà le créneau. Son statut financier se déduit du paiement du titulaire. La correction doit présenter « En attente de paiement », « Payée » ou l’état d’annulation sans modifier rétroactivement les réservations. Les anciennes lignes conservent leur total convenu. Le détail tarifaire des nouvelles réservations doit être mémorisé à la confirmation.

## Résultat après correction

La recherche conserve les critères jusqu’au formulaire, y compris après connexion. Le récapitulatif recharge le devis serveur et la confirmation ouvre la fiche de paiement. La caisse recherche le dossier par référence. Le demandeur d’une cession acceptée dispose de sa propre fiche jusqu’à l’échéance. Les anciens payeurs conservent leur reçu et leur avoir. Le gérant peut désactiver puis réactiver une salle. Le planning conserve les créneaux confirmés des salles désactivées.

| Vérification | Résultat observé |
| --- | --- |
| Tests HTTP avec SQLite temporaire | Suite réussie. Contrôles de rôle et de titulaire, conflit simultané, battement, double règlement, consultation du solde, PDF, cession payée et expirée, avoir, annulation et libération du créneau. |
| Gestion et suivi | Création et modification de salle, désactivation, réactivation, profil, formule, remise d’abonnement, validation parentale, trois statuts de présence, historique et lecture de notification exercés via HTTP. |
| Parcours navigateur | Dans Edge, recherche puis connexion avec retour après actualisation, récapitulatif et confirmation. Dans une deuxième session, recherche en caisse et encaissement. Après actualisation du client, statut payé et téléchargement d’un fichier avec signature PDF. |
| Navigation privée | Les 24 entrées des menus des quatre rôles ont été ouvertes dans une fenêtre de largeur mobile. Les assertions applicatives ont abouti. Le pilote Playwright a signalé une déconnexion lors de la fermeture finale d’Edge. |
| Lancement | Compilation Vite réussie. Sur la base existante, la page d’accueil et le catalogue API répondent HTTP 200. Le catalogue renvoie cinq salles actives. |
