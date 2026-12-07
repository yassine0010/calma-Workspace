import PDFDocument from 'pdfkit'
import {
  un,
  liste,
  ecrire,
  transaction,
  notifier,
  payer,
  jourLocal,
} from './base.js'
import {
  exiger,
  nombre,
  texte,
  dateValide,
  autorise,
  mineur,
  instant,
  vueReservations,
} from './regles.js'

export function installerGestion(api, acces) {
  const client = acces('client'),
    gerant = acces('gerant'),
    caisse = acces('paiement'),
    suivi = acces('suivi')
  const id = (req) => req.utilisateur.id
  api.get('/cessions', acces('client', 'paiement'), (req, res) => {
    const sql = `SELECT c.*,r.prix,r.jour,r.debut,r.fin,s.nom AS nom_salle,u.prenom||' '||u.nom AS nom_demandeur FROM cessions c JOIN reservations r ON r.id=c.reservation JOIN salles s ON s.id=r.salle JOIN utilisateurs u ON u.id=c.demandeur`
    res.json(
      req.utilisateur.role === 'paiement'
        ? liste(sql + " WHERE c.statut='À régler'")
        : liste(
            sql + ' WHERE c.demandeur=? OR c.cedant=? ORDER BY c.id DESC',
            id(req),
            id(req),
          ),
    )
  })
  api.get('/creneaux-cessibles', client, (req, res) =>
    res.json(
      liste(
        `SELECT r.id,r.jour,r.debut,r.fin,r.prix,r.activite,s.nom AS nom_salle FROM reservations r JOIN salles s ON s.id=r.salle WHERE r.client<>? AND statut='Confirmée' AND cedee=0 AND jour>=? AND NOT EXISTS(SELECT 1 FROM cessions WHERE reservation=r.id AND statut IN ('Demandée','À régler')) ORDER BY jour,debut`,
        id(req),
        jourLocal(),
      ).filter((r) => instant(r.jour, r.debut) > Date.now()),
    ),
  )
  api.post('/cessions', client, (req, res) =>
    res.json(
      transaction(() => {
        const r = un(
          'SELECT * FROM reservations WHERE id=?',
          nombre(req.body.reservation, 'Réservation', 1, 1e9),
        )
        autorise(id(req))
        exiger(
          r &&
            r.client !== id(req) &&
            r.statut === 'Confirmée' &&
            !r.cedee &&
            instant(r.jour, r.debut) > Date.now(),
          'Ce créneau ne peut pas être cédé.',
        )
        exiger(
          !un(
            "SELECT id FROM cessions WHERE reservation=? AND statut IN ('Demandée','À régler')",
            r.id,
          ),
          'Une demande est déjà en cours.',
          409,
        )
        ecrire(
          "INSERT INTO cessions(reservation,cedant,demandeur,statut) VALUES(?,?,?,'Demandée')",
          r.id,
          r.client,
          id(req),
        )
        notifier(
          r.client,
          'Une demande de cession vous attend pour la réservation n° ' +
            r.id +
            '.',
        )
        notifier(
          id(req),
          'Demande de cession envoyée pour la réservation n° ' + r.id + '.',
        )
        return { message: 'Demande envoyée.' }
      }),
    ),
  )
  api.post('/cessions/:id/decision', client, (req, res) =>
    res.json(
      transaction(() => {
        const c = un(
          "SELECT * FROM cessions WHERE id=? AND cedant=? AND statut='Demandée'",
          req.params.id,
          id(req),
        )
        exiger(c, 'Cette demande ne peut plus être traitée.', 409)
        const r = un('SELECT * FROM reservations WHERE id=?', c.reservation)
        const limite = Math.min(
          Date.now() + 24 * 3600000,
          instant(r.jour, r.debut),
        )
        exiger(
          ['accepter', 'refuser'].includes(req.body.decision) &&
            limite > Date.now(),
          'Décision impossible.',
        )
        const statut = req.body.decision === 'accepter' ? 'À régler' : 'Refusée'
        ecrire(
          'UPDATE cessions SET statut=?,echeance=? WHERE id=?',
          statut,
          statut === 'À régler' ? limite : null,
          c.id,
        )
        notifier(
          c.demandeur,
          'Cession de la réservation n° ' + r.id + ' : ' + statut + '.',
        )
        return { message: 'Décision enregistrée.' }
      }),
    ),
  )
  api.post('/paiements', caisse, (req, res) =>
    res.json(
      transaction(() => {
        const b = req.body,
          r = un(
            'SELECT * FROM reservations WHERE id=?',
            nombre(b.reservation, 'Réservation', 1, 1e9),
          )
        exiger(r && r.statut === 'Confirmée', 'Réservation indisponible.')
        exiger(
          nombre(b.montant, 'Montant', 0, 100000, false) === r.prix,
          'Le montant doit correspondre au prix de la réservation.',
        )
        exiger(
          ['Espèces', 'Carte', 'Virement'].includes(b.mode),
          'Mode de paiement incorrect.',
        )
        let clientPayeur = r.client
        if (b.cession) {
          const c = un(
            "SELECT * FROM cessions WHERE id=? AND reservation=? AND statut='À régler'",
            b.cession,
            r.id,
          )
          exiger(
            c && !r.cedee && c.cedant === r.client && c.echeance > Date.now(),
            'Cession expirée ou déjà traitée.',
            409,
          )
          autorise(c.demandeur)
          clientPayeur = c.demandeur
          ecrire(
            'UPDATE reservations SET client=?,cedee=1 WHERE id=?',
            clientPayeur,
            r.id,
          )
          ecrire("UPDATE cessions SET statut='Transférée' WHERE id=?", c.id)
          ecrire(
            'INSERT INTO avoirs(paiement,montant) SELECT id,montant FROM paiements WHERE reservation=? AND client=?',
            r.id,
            r.client,
          )
          notifier(
            r.client,
            'La réservation n° ' +
              r.id +
              ' a été transférée. Tout paiement initial donne lieu à un avoir à traiter.',
          )
          notifier(
            clientPayeur,
            'Vous êtes désormais titulaire de la réservation n° ' + r.id + '.',
          )
        }
        exiger(
          !un(
            'SELECT id FROM paiements WHERE reservation=? AND client=?',
            r.id,
            clientPayeur,
          ),
          'Ce règlement est déjà enregistré.',
          409,
        )
        const numero = payer(r.id, clientPayeur, r.prix, b.mode)
        notifier(
          clientPayeur,
          'Votre reçu pour la réservation n° ' + r.id + ' est disponible.',
        )
        return {
          message: 'Paiement enregistré. Votre reçu est disponible.',
          paiement: numero,
        }
      }),
    ),
  )
  const paiementsSQL = `SELECT p.*,rec.id AS recu,rec.nom AS nom_client,rec.salle AS nom_salle,rec.jour FROM paiements p JOIN recus rec ON rec.paiement=p.id`
  api.get('/paiements', acces('client', 'paiement'), (req, res) =>
    res.json(
      req.utilisateur.role === 'client'
        ? liste(paiementsSQL + ' WHERE p.client=? ORDER BY p.id DESC', id(req))
        : liste(paiementsSQL + ' ORDER BY p.id DESC'),
    ),
  )
  api.get('/mes-reglements', client, (req, res) => {
    const clientId = id(req)
    res.json(liste(`SELECT r.id,r.jour,r.debut,r.fin,r.prix,r.tarif,r.nature,r.activite,r.personnes,
      r.statut,s.nom AS nom_salle,p.id AS paiement,p.date AS date_paiement,p.montant,
      rec.id AS recu,a.statut AS avoir,c.echeance,
      CASE WHEN r.client=? THEN 1 ELSE 0 END AS titulaire
      FROM reservations r JOIN salles s ON s.id=r.salle
      LEFT JOIN paiements p ON p.reservation=r.id AND p.client=?
      LEFT JOIN recus rec ON rec.paiement=p.id
      LEFT JOIN avoirs a ON a.paiement=p.id
      LEFT JOIN cessions c ON c.reservation=r.id AND c.demandeur=? AND c.statut='À régler'
      WHERE r.client=? OR p.id IS NOT NULL OR c.id IS NOT NULL
      ORDER BY r.jour DESC,r.debut`, clientId, clientId, clientId, clientId))
  })
  api.get('/avoirs', acces('client', 'paiement'), (req, res) => {
    const sql =
      'SELECT a.*,p.client,p.reservation,rec.nom AS nom_client FROM avoirs a JOIN paiements p ON p.id=a.paiement JOIN recus rec ON rec.paiement=p.id'
    res.json(
      req.utilisateur.role === 'client'
        ? liste(sql + ' WHERE p.client=?', id(req))
        : liste(sql),
    )
  })
  api.get('/recus/:id', acces('client', 'paiement'), (req, res) => {
    const p = un(paiementsSQL + ' WHERE rec.id=?', req.params.id)
    exiger(
      p && (req.utilisateur.role === 'paiement' || p.client === id(req)),
      'Reçu introuvable.',
      404,
    )
    const numero = 'CAL-' + String(p.recu).padStart(5, '0')
    res.type('application/pdf').attachment(numero + '.pdf')
    const doc = new PDFDocument({ size: 'A4', margin: 54 })
    doc.pipe(res)
    doc.fillColor('#11644c').fontSize(20).text('Calma WorkSpace').moveDown(2)
    doc
      .fillColor('#172c24')
      .fontSize(30)
      .text('Reçu de paiement')
      .fontSize(13)
      .text(numero)
      .moveDown(2)
    for (const [label, valeur] of [
      ['Réservation', 'N° ' + p.reservation],
      ['Client', p.nom_client],
      ['Salle', p.nom_salle],
      ['Date de réservation', p.jour],
      ['Date du paiement', new Date(p.date).toLocaleDateString('fr-FR')],
      ['Mode de paiement', p.mode],
    ]) {
      doc
        .fillColor('#496457')
        .fontSize(11)
        .text(label)
        .fillColor('#172c24')
        .fontSize(15)
        .text(valeur)
        .moveDown()
    }
    doc
      .fillColor('#11644c')
      .fontSize(20)
      .text('Montant payé : ' + p.montant.toFixed(2) + ' DT')
    doc.end()
  })
  api.get('/notifications', client, (req, res) => {
    const maintenant = Date.now()
    for (const r of liste(
      "SELECT * FROM reservations WHERE client=? AND statut='Confirmée' AND jour>=?",
      id(req),
      jourLocal(),
    )) {
      const delai = instant(r.jour, r.debut) - maintenant
      if (delai > 0 && delai <= 86400000)
        notifier(
          id(req),
          'Rappel : votre réservation n° ' +
            r.id +
            ' commence dans moins de 24 h.',
          'rappel-' + r.id + '-' + id(req),
        )
    }
    res.json(
      liste(
        'SELECT * FROM notifications WHERE client=? ORDER BY id DESC',
        id(req),
      ),
    )
  })
  api.put('/notifications/:id', client, (req, res) => {
    exiger(
      ecrire(
        'UPDATE notifications SET lue=1 WHERE id=? AND client=?',
        req.params.id,
        id(req),
      ).changes,
      'Notification introuvable.',
      404,
    )
    res.json({ message: 'Notification marquée comme lue.' })
  })
  api.get('/formules', acces('client', 'gerant'), (req, res) =>
    res.json(liste('SELECT * FROM formules')),
  )
  function formule(req, res) {
    const b = req.body,
      params = [
        texte(b.nom, 'Nom', 80),
        nombre(b.prix, 'Prix', 0.01, 100000, false),
        texte(b.avantages, 'Avantages'),
        nombre(b.remise, 'Réduction', 0, 99),
      ]
    if (req.params.id)
      exiger(
        ecrire(
          'UPDATE formules SET nom=?,prix=?,avantages=?,remise=? WHERE id=?',
          ...params,
          req.params.id,
        ).changes,
        'Formule introuvable.',
        404,
      )
    else
      ecrire(
        'INSERT INTO formules(nom,prix,avantages,remise) VALUES(?,?,?,?)',
        ...params,
      )
    res.json({ message: 'Formule enregistrée.' })
  }
  api.post('/formules', gerant, formule)
  api.put('/formules/:id', gerant, formule)
  api.get('/abonnements', client, (req, res) =>
    res.json(
      liste(
        'SELECT *, CASE WHEN fin>? THEN 1 ELSE 0 END AS actif FROM abonnements WHERE client=? ORDER BY id DESC',
        jourLocal(),
        id(req),
      ),
    ),
  )
  api.post('/abonnements', client, (req, res) =>
    res.json(
      transaction(() => {
        const f = un(
          'SELECT * FROM formules WHERE id=?',
          nombre(req.body.formule, 'Formule', 1, 1e9),
        )
        exiger(f, 'Formule introuvable.')
        const debut = jourLocal(),
          date = new Date(),
          dernier = new Date(
            date.getFullYear(),
            date.getMonth() + 2,
            0,
          ).getDate()
        date.setMonth(date.getMonth() + 1, Math.min(date.getDate(), dernier))
        exiger(
          !un(
            'SELECT id FROM abonnements WHERE client=? AND fin>?',
            id(req),
            debut,
          ),
          'Vous avez déjà un abonnement actif.',
          409,
        )
        ecrire(
          'INSERT INTO abonnements(client,formule,nom,prix,avantages,remise,debut,fin) VALUES(?,?,?,?,?,?,?,?)',
          id(req),
          f.id,
          f.nom,
          f.prix,
          f.avantages,
          f.remise,
          debut,
          jourLocal(date),
        )
        return { message: 'Abonnement activé.' }
      }),
    ),
  )
  api.post('/autorisation', client, (req, res) => {
    exiger(mineur(id(req)), 'Autorisation réservée aux mineurs.')
    const nom = texte(req.body.responsable, 'Responsable légal', 100),
      declaration = texte(req.body.declaration, 'Déclaration parentale', 1200)
    ecrire(
      "INSERT INTO autorisations(client,responsable,declaration,statut) VALUES(?,?,?,'Fournie') ON CONFLICT(client) DO UPDATE SET responsable=excluded.responsable,declaration=excluded.declaration,statut='Fournie'",
      id(req),
      nom,
      declaration,
    )
    res.json({ message: 'Autorisation transmise au gérant.' })
  })
  api.get('/autorisations', gerant, (req, res) =>
    res.json(
      liste(
        "SELECT a.*,u.prenom||' '||u.nom AS nom_client FROM autorisations a JOIN utilisateurs u ON u.id=a.client ORDER BY a.client DESC",
      ),
    ),
  )
  api.put('/autorisations/:id', gerant, (req, res) => {
    transaction(() => {
      exiger(
      ecrire(
        "UPDATE autorisations SET statut='Validée' WHERE client=? AND statut='Fournie'",
        req.params.id,
      ).changes,
      'Une déclaration fournie est nécessaire.',
    )
    notifier(
      Number(req.params.id),
      'Votre autorisation parentale a été validée.',
    )
    })
    res.json({ message: 'Autorisation validée.' })
  })
  api.get('/planning', suivi, (req, res) =>
    res.json(
      liste(
        vueReservations +
          " WHERE jour=? AND r.statut='Confirmée' ORDER BY debut",
        dateValide(req.query.jour),
      ),
    ),
  )
  api.post('/presences', suivi, (req, res) => {
    const r = un(
      "SELECT * FROM reservations WHERE id=? AND statut='Confirmée'",
      nombre(req.body.reservation, 'Réservation', 1, 1e9),
    )
    exiger(
      r && instant(r.jour, r.debut) <= Date.now(),
      'Le créneau doit avoir commencé.',
    )
    exiger(
      ['Présent', 'Absent', 'En retard'].includes(req.body.statut),
      'Statut de présence incorrect.',
    )
    ecrire(
      'INSERT INTO presences(reservation,statut,date,agent) VALUES(?,?,?,?)',
      r.id,
      req.body.statut,
      new Date().toISOString(),
      id(req),
    )
    res.json({ message: 'Présence enregistrée.' })
  })
  api.get('/presences', suivi, (req, res) =>
    res.json(
      liste(
        `SELECT p.*,s.nom AS nom_salle,u.prenom||' '||u.nom AS nom_client,r.jour FROM presences p JOIN reservations r ON r.id=p.reservation JOIN salles s ON s.id=r.salle JOIN utilisateurs u ON u.id=r.client ORDER BY p.id DESC`,
      ),
    ),
  )
  api.get('/statistiques', gerant, (req, res) => {
    const jour = dateValide(req.query.jour || jourLocal())
    const salles = liste(
      "SELECT s.nom,COALESCE(SUM(r.fin-r.debut),0) AS minutes FROM salles s LEFT JOIN reservations r ON r.salle=s.id AND r.jour=? AND r.statut='Confirmée' GROUP BY s.id",
      jour,
    )
    res.json({
      reservations: un('SELECT COUNT(*) AS n FROM reservations').n,
      salles: salles.length,
      revenus: un('SELECT COALESCE(SUM(montant),0) AS n FROM paiements').n,
      occupation: salles.length
        ? Math.round(
            (salles.reduce((n, s) => n + s.minutes, 0) * 100) /
              (720 * salles.length),
          )
        : 0,
      detail: salles,
    })
  })
}
