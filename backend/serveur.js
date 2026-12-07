import express from 'express'
import session from 'express-session'
import bcrypt from 'bcrypt'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  liste,
  un,
  ecrire,
  transaction,
  jourLocal,
  notifier,
  activites,
  categories,
} from './base.js'
import {
  exiger,
  texte,
  nombre,
  dateValide,
  plage,
  obstacle,
  prix,
  autorise,
  mineur,
  expirer,
  instant,
  vueReservations,
} from './regles.js'
import { installerGestion } from './gestion.js'

const app = express()
app.use(express.json({ limit: '64kb' }))
app.use(
  session({
    name: 'calma.sid',
    secret: randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict', maxAge: 8 * 3600000 },
  }),
)
const api = express.Router()
app.use('/api', api)
api.use((req, res, next) => {
  if (req.method !== 'GET')
    exiger(req.is('application/json'), 'Format JSON nécessaire.', 415)
  req.utilisateur =
    req.session.uid &&
    un(
      'SELECT id,nom,prenom,email,role FROM utilisateurs WHERE id=?',
      req.session.uid,
    )
  expirer()
  next()
})
function acces(...roles) {
  return (req, res, next) => {
    exiger(req.utilisateur, 'Connectez-vous pour accéder à votre espace.', 401)
    exiger(
      roles.includes(req.utilisateur.role),
      'Accès réservé à un autre rôle.',
      403,
    )
    next()
  }
}
const client = acces('client'),
  gerant = acces('gerant')
function identite(b) {
  const nom = texte(b.nom, 'Nom', 60),
    prenom = texte(b.prenom, 'Prénom', 60),
    email = texte(b.email, 'Email', 180).toLowerCase()
  exiger(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Adresse email incorrecte.')
  exiger(categories.includes(b.categorie), 'Choisissez votre catégorie.')
  const naissance = dateValide(b.naissance)
  exiger(
    naissance >= '1900-01-01' && naissance <= jourLocal(),
    'Date de naissance incorrecte.',
  )
  return { nom, prenom, email, naissance, categorie: b.categorie }
}
api.get('/session', (req, res) => res.json(req.utilisateur || null))
api.post('/inscription', async (req, res) => {
  const p = identite(req.body),
    mdp = req.body.motPasse
  exiger(
    typeof mdp === 'string' &&
      mdp.length >= 8 &&
      Buffer.byteLength(mdp) <= 72 &&
      mdp === req.body.confirmation,
    'Vérifiez le mot de passe (8 caractères minimum, 72 octets maximum) et sa confirmation.',
  )
  const empreinte = await bcrypt.hash(mdp, 10)
  transaction(() => {
    exiger(
      !un('SELECT id FROM utilisateurs WHERE email=?', p.email),
      'Cette adresse email est déjà utilisée.',
      409,
    )
    const id = ecrire(
      "INSERT INTO utilisateurs(nom,prenom,email,empreinte,role) VALUES(?,?,?,?,'client')",
      p.nom,
      p.prenom,
      p.email,
      empreinte,
    ).lastInsertRowid
    ecrire('INSERT INTO profils VALUES(?,?,?)', id, p.categorie, p.naissance)
    if (mineur(id)) ecrire('INSERT INTO autorisations(client) VALUES(?)', id)
  })
  res
    .status(201)
    .json({ message: 'Votre compte est créé. Vous pouvez vous connecter.' })
})
api.post('/connexion', async (req, res, next) => {
  const u = un(
    'SELECT * FROM utilisateurs WHERE email=?',
    String(req.body.email || '').trim(),
  )
  exiger(
    u &&
      typeof req.body.motPasse === 'string' &&
      (await bcrypt.compare(req.body.motPasse, u.empreinte)),
    'Email ou mot de passe incorrect.',
    401,
  )
  req.session.regenerate((err) => {
    if (err) return next(err)
    req.session.uid = u.id
    res.json({ message: 'Connexion réussie.' })
  })
})
api.post('/deconnexion', (req, res, next) =>
  req.session.destroy((err) =>
    err
      ? next(err)
      : res.clearCookie('calma.sid').json({ message: 'Déconnexion réussie.' }),
  ),
)
api.get('/profil', client, (req, res) =>
  res.json({
    ...req.utilisateur,
    ...un(
      'SELECT categorie,naissance FROM profils WHERE client=?',
      req.utilisateur.id,
    ),
    mineur: mineur(req.utilisateur.id),
    autorisation: un(
      'SELECT * FROM autorisations WHERE client=?',
      req.utilisateur.id,
    ),
  }),
)
api.put('/profil', client, (req, res) => {
  const id = req.utilisateur.id,
    ancien = un('SELECT naissance FROM profils WHERE client=?', id)
  const p = identite({ ...req.body, naissance: ancien.naissance })
  exiger(
    !un('SELECT id FROM utilisateurs WHERE email=? AND id<>?', p.email, id),
    'Cette adresse email est déjà utilisée.',
    409,
  )
  transaction(() => {
    ecrire(
      'UPDATE utilisateurs SET nom=?,prenom=?,email=? WHERE id=?',
      p.nom,
      p.prenom,
      p.email,
      id,
    )
    ecrire('UPDATE profils SET categorie=? WHERE client=?', p.categorie, id)
  })
  res.json({ message: 'Profil enregistré.' })
})
api.get('/salles', (req, res) => {
  const salles = liste('SELECT * FROM salles WHERE active=1 ORDER BY id')
  if (!Object.keys(req.query).length) return res.json(salles)
  const p = plage(req.query)
  res.json(salles.filter((s) => !obstacle(s, p)))
})
api.get('/gestion/salles', acces('gerant', 'suivi'), (req, res) =>
  res.json(liste('SELECT * FROM salles ORDER BY id')),
)
api.put('/salles/:id/activation', gerant, (req, res) => {
  exiger(typeof req.body.active === 'boolean', 'État de salle incorrect.')
  exiger(ecrire('UPDATE salles SET active=? WHERE id=?', Number(req.body.active), req.params.id).changes, 'Salle introuvable.', 404)
  res.json({ message: req.body.active ? 'Salle activée.' : 'Salle désactivée.' })
})
api.get('/salles/:id', (req, res) => {
  const s = un('SELECT * FROM salles WHERE active=1 AND id=?', req.params.id)
  exiger(s, 'Salle introuvable.', 404)
  res.json(s)
})
function enregistrerSalle(req, res) {
  const b = req.body
  const valeurs = [
    texte(b.nom, 'Nom', 80),
    texte(b.description, 'Description'),
    nombre(b.capacite, 'Capacité', 1, 1000),
    texte(b.type, 'Type', 80),
    texte(b.equipements, 'Équipements'),
    nombre(b.horaire, 'Tarif horaire', 0.01, 100000, false),
    nombre(b.journalier, 'Forfait journalier', 0.01, 100000, false),
    nombre(b.duree, 'Durée maximale', 1, 720),
    nombre(b.battement, 'Battement', 0, 180),
  ]
  exiger(
    Array.isArray(b.activites) &&
      b.activites.length &&
      b.activites.every((a) => activites.includes(a)),
    'Sélectionnez les activités compatibles.',
  )
  valeurs.push(b.activites.join('|'))
  if (req.params.id)
    exiger(
      ecrire(
        'UPDATE salles SET nom=?,description=?,capacite=?,type=?,equipements=?,horaire=?,journalier=?,duree=?,battement=?,activites=? WHERE id=?',
        ...valeurs,
        req.params.id,
      ).changes,
      'Salle introuvable.',
      404,
    )
  else
    ecrire(
      'INSERT INTO salles(nom,description,capacite,type,equipements,horaire,journalier,duree,battement,activites,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      ...valeurs,
      '/images/salle-1.jpg',
    )
  res.json({ message: 'Salle et tarifs enregistrés.' })
}
api.post('/salles', gerant, enregistrerSalle)
api.put('/salles/:id', gerant, enregistrerSalle)
function devis(b, id) {
  const p = plage(b),
    s = un('SELECT * FROM salles WHERE active=1 AND id=?', nombre(b.salle, 'Salle', 1, 1e9))
  exiger(s, 'Salle introuvable.', 404)
  autorise(id)
  const erreur = obstacle(s, p)
  exiger(!erreur, erreur, 409)
  exiger(
    b.nature === (p.personnes === 1 ? 'Individuelle' : 'Plusieurs personnes'),
    'La nature doit correspondre au nombre de personnes.',
  )
  exiger(
    s.activites.split('|').includes(b.activite),
    'Activité incompatible avec cette salle.',
  )
  return { ...p, salle: s.id, nom_salle: s.nom, ...prix(s, p, id) }
}
api.post('/devis', client, (req, res) =>
  res.json(devis(req.body, req.utilisateur.id)),
)
api.post('/reservations', client, (req, res) =>
  res.status(201).json(
    transaction(() => {
      const b = req.body,
        id = req.utilisateur.id,
        p = devis(b, id)
      exiger(b.prix === p.prix, 'Le prix a changé. Recalculez le devis.', 409)
      const numero = ecrire(
        'INSERT INTO reservations(client,salle,jour,debut,fin,personnes,nature,activite,prix,tarif) VALUES(?,?,?,?,?,?,?,?,?,?)',
        id,
        p.salle,
        p.jour,
        p.debut,
        p.fin,
        p.personnes,
        b.nature,
        b.activite,
        p.prix,
        p.tarif,
      ).lastInsertRowid
      notifier(
        id,
        'Réservation n° ' + numero + ' confirmée pour le ' + p.jour + '. Règlement attendu auprès de l’agent de paiement.',
      )
      return { id: numero, message: 'Réservation n° ' + numero + ' confirmée.' }
    }),
  ),
)
api.get(
  '/reservations',
  acces('client', 'gerant', 'paiement', 'suivi'),
  (req, res) => {
    const u = req.utilisateur
    res.json(
      u.role === 'client'
        ? liste(
            vueReservations + ' WHERE r.client=? ORDER BY jour DESC,debut',
            u.id,
          )
        : liste(vueReservations + ' ORDER BY jour DESC,debut'),
    )
  },
)
api.post('/reservations/:id/annuler', client, (req, res) =>
  res.json(
    transaction(() => {
      const r = un(
        'SELECT * FROM reservations WHERE id=? AND client=?',
        req.params.id,
        req.utilisateur.id,
      )
      exiger(r && r.statut === 'Confirmée', 'Réservation indisponible.', 404)
      exiger(
        instant(r.jour, r.debut) - Date.now() >= 86400000,
        'Annulation possible au moins 24 h avant le début.',
      )
      ecrire("UPDATE reservations SET statut='Annulée' WHERE id=?", r.id)
      for (const c of liste(
        "SELECT * FROM cessions WHERE reservation=? AND statut IN ('Demandée','À régler')",
        r.id,
      ))
        notifier(
          c.demandeur,
          'Cession annulée pour la réservation n° ' + r.id + '.',
        )
      ecrire(
        "UPDATE cessions SET statut='Annulée' WHERE reservation=? AND statut IN ('Demandée','À régler')",
        r.id,
      )
      ecrire(
        'INSERT OR IGNORE INTO avoirs(paiement,montant) SELECT id,montant FROM paiements WHERE reservation=? AND client=?',
        r.id,
        r.client,
      )
      notifier(r.client, 'Votre réservation n° ' + r.id + ' est annulée.')
      return { message: 'Réservation annulée.' }
    }),
  ),
)
installerGestion(api, acces)
api.use((req, res) =>
  res.status(404).json({ message: 'Ressource introuvable.' }),
)
app.use(express.static(fileURLToPath(new URL('../frontend/dist/', import.meta.url))))
app.use((err, req, res, next) => {
  if (!err.statut && !err.status) console.error(err)
  res
    .status(err.statut || err.status || 500)
    .json({
      message: err.statut
        ? err.message
        : err.status === 400
          ? 'Requête incorrecte.'
          : 'Impossible de terminer cette opération.',
    })
})
app.listen(Number(process.env.PORT || 3001), '127.0.0.1', () =>
  console.log('Serveur Calma prêt sur le port ' + (process.env.PORT || 3001)),
)
