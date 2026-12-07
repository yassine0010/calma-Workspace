import { un, liste, ecrire, notifier, jourLocal } from './base.js'
export function exiger(condition, message, statut = 400) {
  if (!condition) throw Object.assign(new Error(message), { statut })
}
export function texte(valeur, label, max = 500) {
  exiger(
    typeof valeur === 'string' &&
      valeur.trim().length > 0 &&
      valeur.trim().length <= max,
    'Vérifiez le champ « ' + label + ' ».',
  )
  return valeur.trim()
}
export function nombre(valeur, label, min, max, entier = true) {
  const n = Number(valeur)
  exiger(
    (typeof valeur === 'number' ||
      (typeof valeur === 'string' && valeur.trim() !== '')) &&
      Number.isFinite(n) &&
      n >= min &&
      n <= max &&
      (!entier || Number.isInteger(n)),
    'Valeur incorrecte pour « ' + label + ' ».',
  )
  return n
}
export function dateValide(jour) {
  exiger(
    typeof jour === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(jour) &&
      jourLocal(new Date(jour + 'T12:00:00')) === jour,
    'La date est incorrecte.',
  )
  return jour
}
export function minutes(heure) {
  exiger(
    typeof heure === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(heure),
    'Horaire incorrect.',
  )
  return Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3))
}
export function instant(jour, minute) {
  const date = new Date(jour + 'T00:00:00')
  date.setMinutes(minute)
  return date.getTime()
}
export function plage(b) {
  const jour = dateValide(b.jour),
    debut = minutes(b.debut),
    fin = minutes(b.fin)
  exiger(
    debut >= 480 && fin <= 1200 && debut < fin,
    'Choisissez un créneau entre 08 h et 20 h, avec une fin après le début.',
  )
  exiger(instant(jour, debut) > Date.now(), 'Ce créneau est déjà passé.')
  return {
    jour,
    debut,
    fin,
    personnes: nombre(b.personnes, 'Nombre de personnes', 1, 1000),
  }
}
export function obstacle(s, p) {
  if (p.personnes > s.capacite) return 'La capacité de la salle est dépassée.'
  if (p.fin - p.debut > s.duree) return 'La durée maximale est dépassée.'
  if (
    un(
      "SELECT id FROM reservations WHERE salle=? AND jour=? AND statut='Confirmée' AND debut < ? AND fin > ?",
      s.id,
      p.jour,
      p.fin + s.battement,
      p.debut - s.battement,
    )
  )
    return 'Créneau indisponible, temps de battement compris.'
}
export function prix(s, p, client) {
  const abonnement = un(
    'SELECT remise FROM abonnements WHERE client=? AND debut<=? AND fin>?',
    client,
    p.jour,
    p.jour,
  )
  const horaire = ((p.fin - p.debut) * s.horaire) / 60
  const remise = abonnement?.remise || 0
  const tarif = horaire <= s.journalier
    ? s.horaire + ' TND par heure'
    : 'Forfait journée de ' + s.journalier + ' TND'
  return {
    prix: Math.round(Math.min(s.journalier, horaire) * (100 - remise)) / 100,
    tarif: remise ? tarif + ' · remise de ' + remise + ' %' : tarif,
  }
}
export function mineur(client) {
  const profil = un('SELECT naissance FROM profils WHERE client=?', client)
  const limite = new Date()
  limite.setFullYear(limite.getFullYear() - 18)
  return profil.naissance > jourLocal(limite)
}
export function autorise(client) {
  exiger(
    !mineur(client) ||
      un('SELECT statut FROM autorisations WHERE client=?', client)?.statut ===
        'Validée',
    'Une autorisation parentale validée est nécessaire.',
    403,
  )
}
export function expirer() {
  for (const c of liste(
    "SELECT * FROM cessions WHERE statut='À régler' AND echeance<=?",
    Date.now(),
  )) {
    ecrire("UPDATE cessions SET statut='Expirée' WHERE id=?", c.id)
    for (const id of [c.cedant, c.demandeur])
      notifier(
        id,
        'La cession de la réservation n° ' + c.reservation + ' a expiré.',
      )
  }
}
export const vueReservations = `SELECT r.*,s.nom AS nom_salle,u.prenom||' '||u.nom AS nom_client,
 EXISTS(SELECT 1 FROM paiements p WHERE p.reservation=r.id AND p.client=r.client) AS payee,
 (SELECT statut FROM presences WHERE reservation=r.id ORDER BY id DESC LIMIT 1) AS presence
 FROM reservations r JOIN salles s ON s.id=r.salle JOIN utilisateurs u ON u.id=r.client`
