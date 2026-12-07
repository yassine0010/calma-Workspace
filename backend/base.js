import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcrypt'

export const db = new DatabaseSync(
  process.env.CALMA_BASE ||
    fileURLToPath(new URL('./calma.sqlite', import.meta.url)),
)
db.exec(`
PRAGMA foreign_keys=ON;
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS utilisateurs (
 id INTEGER PRIMARY KEY, nom TEXT NOT NULL, prenom TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 empreinte TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('client','gerant','paiement','suivi'))
);
CREATE TABLE IF NOT EXISTS profils (client INTEGER PRIMARY KEY REFERENCES utilisateurs, categorie TEXT NOT NULL, naissance TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS autorisations (client INTEGER PRIMARY KEY REFERENCES utilisateurs, responsable TEXT DEFAULT '', declaration TEXT DEFAULT '', statut TEXT DEFAULT 'En attente');
CREATE TABLE IF NOT EXISTS salles (
 id INTEGER PRIMARY KEY, nom TEXT NOT NULL, description TEXT NOT NULL, capacite INTEGER CHECK(capacite>0),
 type TEXT NOT NULL, equipements TEXT NOT NULL, horaire REAL CHECK(horaire>0), journalier REAL CHECK(journalier>0),
 duree INTEGER CHECK(duree>0), battement INTEGER CHECK(battement>=0), activites TEXT NOT NULL, photo TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reservations (
 id INTEGER PRIMARY KEY, client INTEGER REFERENCES utilisateurs, salle INTEGER REFERENCES salles, jour TEXT NOT NULL,
 debut INTEGER NOT NULL, fin INTEGER NOT NULL CHECK(fin>debut), personnes INTEGER CHECK(personnes>0),
 nature TEXT NOT NULL, activite TEXT NOT NULL, prix REAL NOT NULL, statut TEXT DEFAULT 'Confirmée', cedee INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS par_creneau ON reservations(salle,jour,statut);
CREATE TABLE IF NOT EXISTS cessions (id INTEGER PRIMARY KEY, reservation INTEGER REFERENCES reservations, cedant INTEGER REFERENCES utilisateurs,
 demandeur INTEGER REFERENCES utilisateurs, statut TEXT NOT NULL, echeance INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS cession_en_cours ON cessions(reservation) WHERE statut IN ('Demandée','À régler');
CREATE TABLE IF NOT EXISTS paiements (id INTEGER PRIMARY KEY, reservation INTEGER REFERENCES reservations, client INTEGER REFERENCES utilisateurs,
 montant REAL NOT NULL, date TEXT NOT NULL, mode TEXT NOT NULL, statut TEXT DEFAULT 'Enregistré', UNIQUE(reservation,client));
CREATE TABLE IF NOT EXISTS recus (id INTEGER PRIMARY KEY, paiement INTEGER UNIQUE REFERENCES paiements, nom TEXT NOT NULL, salle TEXT NOT NULL, jour TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS avoirs (id INTEGER PRIMARY KEY, paiement INTEGER UNIQUE REFERENCES paiements, montant REAL NOT NULL, statut TEXT DEFAULT 'À traiter');
CREATE TABLE IF NOT EXISTS presences (id INTEGER PRIMARY KEY, reservation INTEGER REFERENCES reservations, statut TEXT NOT NULL, date TEXT NOT NULL, agent INTEGER REFERENCES utilisateurs);
CREATE TABLE IF NOT EXISTS formules (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, prix REAL NOT NULL, avantages TEXT NOT NULL, remise INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS abonnements (id INTEGER PRIMARY KEY, client INTEGER REFERENCES utilisateurs, formule INTEGER REFERENCES formules,
 nom TEXT NOT NULL, prix REAL NOT NULL, avantages TEXT NOT NULL, remise INTEGER NOT NULL, debut TEXT NOT NULL, fin TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY, client INTEGER REFERENCES utilisateurs, message TEXT NOT NULL, date TEXT NOT NULL, lue INTEGER DEFAULT 0, cle TEXT UNIQUE);
`)

export const liste = (sql, ...params) => db.prepare(sql).all(...params)
export const un = (sql, ...params) => db.prepare(sql).get(...params)
export const ecrire = (sql, ...params) => db.prepare(sql).run(...params)
export function transaction(action) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const resultat = action()
    db.exec('COMMIT')
    return resultat
  } catch (erreur) {
    db.exec('ROLLBACK')
    throw erreur
  }
}
export function jourLocal(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function notifier(client, message, cle = null) {
  ecrire(
    'INSERT OR IGNORE INTO notifications(client,message,date,cle) VALUES (?,?,?,?)',
    client,
    message,
    new Date().toISOString(),
    cle,
  )
}
export function payer(reservation, client, montant, mode) {
  const paiement = ecrire(
    'INSERT INTO paiements(reservation,client,montant,date,mode) VALUES (?,?,?,?,?)',
    reservation,
    client,
    montant,
    new Date().toISOString(),
    mode,
  ).lastInsertRowid
  ecrire(
    `INSERT INTO recus(paiement,nom,salle,jour) SELECT ?,u.prenom||' '||u.nom,s.nom,r.jour FROM reservations r JOIN salles s ON s.id=r.salle JOIN utilisateurs u ON u.id=? WHERE r.id=?`,
    paiement,
    client,
    reservation,
  )
  return paiement
}
export const activites = [
  'Révision personnelle',
  'Tâche personnelle',
  'Réunion',
  'Formation de groupe',
]
export const categories = [
  'Étudiant',
  'Élève du secondaire',
  'Développeur',
  'Entrepreneur',
]
transaction(() => {
  if (!liste('PRAGMA table_info(salles)').some(c => c.name === 'active'))
    db.exec('ALTER TABLE salles ADD COLUMN active INTEGER NOT NULL DEFAULT 1')
  if (!liste('PRAGMA table_info(reservations)').some(c => c.name === 'tarif'))
    db.exec('ALTER TABLE reservations ADD COLUMN tarif TEXT')
  if (un('SELECT id FROM utilisateurs LIMIT 1')) return
  const empreinte = bcrypt.hashSync('Calma2026!', 10)
  for (const [prenom, nom, adresse, role] of [
    ['Yasmine', 'Ben Ali', 'gerant', 'gerant'],
    ['Amine', 'Mansour', 'paiement', 'paiement'],
    ['Inès', 'Saïdi', 'suivi', 'suivi'],
    ['Lina', 'Ben Amor', 'lina', 'client'],
    ['Sami', 'Trabelsi', 'sami', 'client'],
  ]) {
    const id = ecrire(
      'INSERT INTO utilisateurs(prenom,nom,email,empreinte,role) VALUES (?,?,?,?,?)',
      prenom,
      nom,
      adresse + '@calma.local',
      empreinte,
      role,
    ).lastInsertRowid
    if (role === 'client') {
      ecrire('INSERT INTO profils VALUES (?,?,?)', id, 'Étudiant', '2002-05-10')
      notifier(id, 'Bienvenue dans votre espace Calma WorkSpace.')
    }
  }
  const salles = [
    [
      'Le Jardin',
      'Un espace lumineux pour avancer ensemble, entouré de plantes.',
      12,
      'Coworking',
      'Wi-Fi, prises, tableau blanc',
      12,
      70,
      activites,
    ],
    [
      'La Verrière',
      'Une salle de réunion ouverte sur la lumière du jour.',
      8,
      'Réunion',
      'Wi-Fi, écran, visioconférence',
      18,
      100,
      activites.slice(2),
    ],
    [
      'Le Studio',
      'Un bureau calme pour lire, réviser ou travailler en solo.',
      2,
      'Bureau privé',
      'Wi-Fi, prises, lampe de lecture',
      8,
      45,
      activites.slice(0, 2),
    ],
    [
      'L’Atelier',
      'De grandes tables pour les formations et les projets collectifs.',
      20,
      'Formation',
      'Wi-Fi, projecteur, tableau blanc',
      25,
      140,
      activites.slice(2),
    ],
    [
      'Le Salon',
      'Un coin confortable pour travailler seul ou en petit groupe.',
      4,
      'Coworking',
      'Wi-Fi, prises, fauteuils',
      10,
      60,
      activites.slice(0, 3),
    ],
  ]
  salles.forEach(
    (
      [
        nom,
        description,
        capacite,
        type,
        equipements,
        horaire,
        journalier,
        choix,
      ],
      i,
    ) =>
      ecrire(
        'INSERT INTO salles(nom,description,capacite,type,equipements,horaire,journalier,duree,battement,activites,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        nom,
        description,
        capacite,
        type,
        equipements,
        horaire,
        journalier,
        600,
        15,
        choix.join('|'),
        '/images/salle-' + (i + 1) + '.jpg',
      ),
  )
  ecrire(
    'INSERT INTO formules VALUES(NULL,?,?,?,?)',
    'Pass Calma',
    35,
    '10 % de réduction sur les réservations pendant un mois.',
    10,
  )
  for (const [jours, client, salle, debut, fin, personnes, prix] of [
    [2, 4, 1, 600, 720, 3, 24],
    [0, 5, 2, 900, 960, 2, 18],
    [1, 4, 3, 540, 600, 1, 8],
  ]) {
    const date = new Date()
    date.setDate(date.getDate() + jours)
    const id = ecrire(
      'INSERT INTO reservations(client,salle,jour,debut,fin,personnes,nature,activite,prix) VALUES(?,?,?,?,?,?,?,?,?)',
      client,
      salle,
      jourLocal(date),
      debut,
      fin,
      personnes,
      personnes === 1 ? 'Individuelle' : 'Plusieurs personnes',
      personnes === 1 ? activites[0] : activites[2],
      prix,
    ).lastInsertRowid
    if (salle !== 3) payer(id, client, prix, 'Espèces')
    notifier(client, 'Votre réservation n° ' + id + ' est confirmée.')
  }
})
