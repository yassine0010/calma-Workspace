import React from 'react'
import { useDonnees, Charge, Ligne, Vide, dateFr, argent, heure } from './commun'

function statut(r) {
  if (r.avoir) return 'Avoir à traiter'
  if (r.paiement) return 'Payée'
  return r.statut === 'Annulée' ? 'Annulée' : 'En attente de paiement'
}

function du(r) {
  return r.paiement || r.statut === 'Annulée' ? 0 : r.prix
}

function Recu({ r }) {
  return r.recu && <a className="bouton secondaire" href={'/api/recus/' + r.recu}>Télécharger le reçu PDF</a>
}

export function Reglements({ id, reservation = false }) {
  const etat = useDonnees('mes-reglements')
  return <Charge etat={etat}>{lignes => {
    if (id === undefined) return lignes.length ? lignes.map(r =>
      <Ligne key={r.id} titre={'N° ' + r.id + ' · ' + r.nom_salle}
        detail={dateFr(r.jour) + ' · Dû ' + argent(du(r)) + ' · Payé ' + argent(r.montant || 0)}>
        <span className="badge">{statut(r)}</span>
        <a href={'#/espace/paiement/' + r.id}>Détails du paiement</a>
        <Recu r={r} />
      </Ligne>) : <Vide>Aucun règlement pour le moment. <a href="#/catalogue">Consulter les salles</a></Vide>
    const r = lignes.find(x => x.id === Number(id))
    if (!r || (reservation && !r.titulaire)) return <Vide>Référence indisponible. <a href="#/espace">Retour à mon espace</a></Vide>
    return <>
      <a href={reservation ? '#/espace/reservations' : '#/espace/paiements'}>← {reservation ? 'Mes réservations' : 'Mes paiements'}</a>
      <article className="panneau facture">
        <span className="surtitre">Réservation n° {r.id}</span>
        <h2>{r.nom_salle}</h2>
        <p>{dateFr(r.jour)} · {heure(r.debut)} – {heure(r.fin)} · {r.fin-r.debut} min</p>
        <p>{r.nature} · {r.personnes} pers. · {r.activite}</p>
        <p>Réservation {r.statut.toLowerCase()} · <strong>{statut(r)}</strong></p>
        <dl>
          <dt>Tarif appliqué</dt><dd>{r.tarif || 'Prix convenu à la réservation (barème ancien non archivé)'}</dd>
          <dt>Total convenu</dt><dd>{argent(r.prix)}</dd>
          <dt>Montant payé</dt><dd>{argent(r.montant || 0)}</dd>
          <dt>Reste à payer</dt><dd>{argent(du(r))}</dd>
        </dl>
        {r.date_paiement && <p>Règlement enregistré le {new Date(r.date_paiement).toLocaleString('fr-FR')}.</p>}
        {r.avoir && <p>Un avoir de {argent(r.montant)} est à traiter auprès de la caisse.</p>}
        {!r.paiement && r.statut !== 'Annulée' && <p>Présentez la référence n° {r.id} à l’agent de paiement. Réglez en espèces, par carte sur place ou demandez à l’agent les coordonnées de virement. Votre reçu sera disponible après enregistrement.</p>}
        {r.echeance && <p>Pour obtenir cette cession, réglez avant le {new Date(r.echeance).toLocaleString('fr-FR')}.</p>}
        {reservation && <a className="bouton" href={'#/espace/paiement/' + r.id}>Consulter le paiement</a>}
        <Recu r={r} />
      </article>
    </>
  }}</Charge>
}
