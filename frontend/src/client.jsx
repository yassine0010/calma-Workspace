import React, { useEffect, useState } from 'react'
import {
  api,
  useDonnees,
  Charge,
  Champ,
  Formulaire,
  Ligne,
  BoutonAction,
  Vide,
  heure,
  dateFr,
  argent,
  jour,
  categories,
} from './commun'

function Resume({ r }) {
  return (
    <span>
      {dateFr(r.jour)} · {heure(r.debut)} – {heure(r.fin)} · {argent(r.prix)}
    </span>
  )
}
export function Reserver({ id, criteres }) {
  const salles = useDonnees('salles'),
    [choix, setChoix] = useState(id || '')
  return (
    <>
      <h1>Réserver une salle</h1>
        <Charge etat={salles}>
          {(data) => {
            const s = choix ? data.find((x) => x.id === Number(choix)) : data[0]
            if (!s) return <Vide>Salle indisponible. <a href="#/catalogue">Retour au catalogue</a></Vide>
            return (
              <div className="reservation">
                <div>
                  <Formulaire
                    nom="Calculer le prix"
                    action={async (b) => {
                      await api('devis', 'POST', b)
                      location.hash = '/espace/recapitulatif?' + new URLSearchParams(b)
                    }}
                  >
                    <label>
                      Salle
                      <select
                        name="salle"
                        value={s.id}
                        onChange={(e) => setChoix(e.target.value)}
                      >
                        {data.map((s) => (
                          <option value={s.id} key={s.id}>
                            {s.nom}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Champ
                      label="Date"
                      type="date"
                      name="jour"
                      min={jour()}
                      defaultValue={criteres.get('jour') || jour(1)}
                    />
                    <div className="duo">
                      <Champ
                        label="Début"
                        type="time"
                        name="debut"
                        defaultValue={criteres.get('debut') || '09:00'}
                      />
                      <Champ
                        label="Fin"
                        type="time"
                        name="fin"
                        defaultValue={criteres.get('fin') || '10:00'}
                      />
                    </div>
                    <Champ
                      label="Nombre de personnes"
                      type="number"
                      name="personnes"
                      defaultValue={criteres.get('personnes') || 1}
                      min="1"
                      max={s.capacite}
                    />
                    <Champ
                      label="Nature de réservation"
                      choix={['Individuelle', 'Plusieurs personnes']}
                      name="nature" defaultValue={Number(criteres.get('personnes')) > 1 ? 'Plusieurs personnes' : 'Individuelle'}
                    />
                    <Champ
                      key={s.id}
                      label="Activité"
                      choix={s.activites.split('|')} defaultValue={criteres.get('activite') || undefined}
                      name="activite"
                    />
                  </Formulaire>
                </div>
                <aside className="panneau">
                  <img src={s.photo} alt={s.nom} />
                  <h2>{s.nom}</h2>
                  <p>
                    {argent(s.horaire)} / heure · {argent(s.journalier)} / jour
                  </p>

                </aside>
              </div>
            )
          }}
        </Charge>
    </>
  )
}
export function Recapitulatif({ criteres }) {
  const recherche = criteres.toString()
  const [etat, changer] = useState({})
  useEffect(() => {
    let actif = true
    changer({})
    api('devis', 'POST', Object.fromEntries(new URLSearchParams(recherche)))
      .then(data => actif && changer({ data }))
      .catch(e => actif && changer({ erreur: e.message }))
    return () => { actif = false }
  }, [recherche])
  const b = Object.fromEntries(criteres)
  return <article className="panneau facture">
    <a href={b.salle ? '#/reserver/' + b.salle + '?' + recherche : '#/catalogue'}>← Modifier le créneau</a>
    <Charge etat={etat}>{d => <>
      <h2>{d.nom_salle}</h2>
      <p>{dateFr(d.jour)} · {heure(d.debut)} – {heure(d.fin)} · {d.fin - d.debut} min</p>
      <p>{d.personnes} pers. · {b.nature} · {b.activite}</p>
      <p>{d.tarif}</p>
      <h3>Total à régler en caisse · {argent(d.prix)}</h3>
      <Formulaire nom="Confirmer la réservation"
        action={() => api('reservations', 'POST', { ...b, prix: d.prix })}
        apres={r => { location.hash = '/espace/paiement/' + r.id }}
      />
    </>}</Charge>
  </article>
}
export function Reservations({ u, version, maj }) {
  const reservations = useDonnees('reservations', version)
  return (
    <Charge etat={reservations}>
      {(data) =>
        data.length ? (
          data.map((r) => (
            <Ligne
              key={r.id}
              titre={'N° ' + r.id + ' · ' + r.nom_salle}
              detail={
                <>
                  <Resume r={r} /> · {r.nom_client} · {r.personnes} pers. ·{' '}
                  {r.activite}
                </>
              }
            >
              <span className="badge">{r.statut}</span>
              <span>{r.payee ? 'Payée' : r.statut === 'Annulée' ? 'Sans règlement' : 'En attente de paiement'}</span>
              {u.role === 'client' && <a href={'#/espace/reservation/' + r.id}>Voir le détail</a>}
              {u.role === 'client' && r.statut === 'Confirmée' && (
                <BoutonAction
                  faire={() => {
                    if (!confirm(r.payee ? 'Annuler cette réservation et créer un avoir à traiter pour le montant payé ?' : 'Confirmer l’annulation et libérer le créneau ?')) return
                    return api('reservations/' + r.id + '/annuler', 'POST')
                  }}
                  actualiser={maj}
                >
                  Annuler
                </BoutonAction>
              )}
            </Ligne>
          ))
        ) : (
          <Vide />
        )
      }
    </Charge>
  )
}
export function Profil({ version, maj }) {
  const profil = useDonnees('profil', version)
  return (
    <Charge etat={profil}>
      {(p) => (
        <>
          <Formulaire action={(b) => api('profil', 'PUT', b)}>
            <div className="duo">
              <Champ label="Prénom" name="prenom" defaultValue={p.prenom} />
              <Champ label="Nom" name="nom" defaultValue={p.nom} />
            </div>
            <Champ
              label="Email"
              name="email"
              type="email"
              defaultValue={p.email}
            />
            <Champ
              label="Catégorie"
              name="categorie"
              choix={categories}
              defaultValue={p.categorie}
            />
            <p>Né(e) le {dateFr(p.naissance)}</p>
          </Formulaire>
          {p.mineur && (
            <>
              <h2>Autorisation parentale</h2>
              <p>Statut · {p.autorisation?.statut || 'En attente'}</p>
              <Formulaire
                action={(b) => api('autorisation', 'POST', b)}
                apres={maj}
                nom="Transmettre l’autorisation"
              >
                <Champ label="Nom du responsable légal" name="responsable" />
                <label>
                  Déclaration du responsable légal
                  <textarea
                    required
                    name="declaration"
                    placeholder="Je soussigné(e)… autorise… à réserver une salle chez Calma."
                  />
                </label>
              </Formulaire>
            </>
          )}
        </>
      )}
    </Charge>
  )
}
export function Notifications({ version, maj }) {
  const etat = useDonnees('notifications', version)
  return (
    <Charge etat={etat}>
      {(data) =>
        data.length ? (
          data.map((n) => (
            <Ligne
              titre={n.message}
              detail={new Date(n.date).toLocaleString('fr-FR')}
              key={n.id}
            >
              {n.lue ? (
                'Lue'
              ) : (
                <BoutonAction
                  faire={() => api('notifications/' + n.id, 'PUT')}
                  actualiser={maj}
                >
                  Marquer comme lue
                </BoutonAction>
              )}
            </Ligne>
          ))
        ) : (
          <Vide />
        )
      }
    </Charge>
  )
}
export function Abonnements({ version, maj }) {
  const formules = useDonnees('formules', version),
    abonnements = useDonnees('abonnements', version)
  return (
    <>
      <h2>Formules mensuelles</h2>
      <Charge etat={formules}>
        {(data) =>
          data.map((f) => (
            <Ligne
              key={f.id}
              titre={f.nom + ' · ' + argent(f.prix)}
              detail={f.avantages + ' · Réduction de ' + f.remise + ' %'}
            >
              <BoutonAction
                faire={() => api('abonnements', 'POST', { formule: f.id })}
                actualiser={maj}
              >
                Souscrire
              </BoutonAction>
            </Ligne>
          ))
        }
      </Charge>
      <h2>Mes souscriptions</h2>
      <Charge etat={abonnements}>
        {(data) =>
          data.length ? (
            data.map((a) => (
              <Ligne
                key={a.id}
                titre={a.nom + ' · ' + argent(a.prix)}
                detail={
                  'Du ' +
                  dateFr(a.debut) +
                  ' au ' +
                  dateFr(a.fin) +
                  ' (fin exclue) · ' +
                  a.avantages
                }
              >
                {a.actif ? 'Actif' : 'Expiré'}
              </Ligne>
            ))
          ) : (
            <Vide />
          )
        }
      </Charge>
    </>
  )
}
export function Cessions({ u, version, maj }) {
  const cessions = useDonnees('cessions', version),
    creneaux = useDonnees('creneaux-cessibles', version)
  return (
    <>
      <h2>Demandes en cours et historique</h2>
      <Charge etat={cessions}>
        {(data) =>
          data.length ? (
            data.map((c) => (
              <Ligne
                key={c.id}
                titre={c.nom_salle + ' · ' + c.statut}
                detail={
                  <>
                    <Resume r={c} /> · Demande de {c.nom_demandeur}
                    {c.statut === 'À régler' &&
                      ' · Échéance : ' +
                        new Date(c.echeance).toLocaleString('fr-FR')}
                  </>
                }
              >
                {c.demandeur === u.id && c.statut === 'À régler' &&
                  <a href={'#/espace/paiement/' + c.reservation}>Instructions de paiement</a>}
                {c.cedant === u.id &&
                  c.statut === 'Demandée' &&
                  ['accepter', 'refuser'].map((decision) => (
                    <BoutonAction
                      key={decision}
                      faire={() =>
                        api('cessions/' + c.id + '/decision', 'POST', {
                          decision,
                        })
                      }
                      actualiser={maj}
                    >
                      {decision === 'accepter' ? 'Accepter' : 'Refuser'}
                    </BoutonAction>
                  ))}
              </Ligne>
            ))
          ) : (
            <Vide />
          )
        }
      </Charge>
      <h2>Créneaux à demander</h2>
      <Charge etat={creneaux}>
        {(data) =>
          data.length ? (
            data.map((r) => (
              <Ligne key={r.id} titre={r.nom_salle} detail={<Resume r={r} />}>
                <BoutonAction
                  faire={() => api('cessions', 'POST', { reservation: r.id })}
                  actualiser={maj}
                >
                  Demander la cession
                </BoutonAction>
              </Ligne>
            ))
          ) : (
            <Vide>Aucun créneau cessible.</Vide>
          )
        }
      </Charge>
    </>
  )
}
export function Paiements({ version, recusSeuls }) {
  const paiements = useDonnees('paiements', version),
    avoirs = useDonnees('avoirs', version)
  return (
    <>
      <Charge etat={paiements}>
        {(data) =>
          data.length ? (
            data.map((p) => (
              <Ligne
                key={p.id}
                titre={p.nom_salle + ' · ' + argent(p.montant)}
                detail={
                  p.nom_client +
                  ' · Réservation n° ' +
                  p.reservation +
                  ' · ' +
                  p.mode +
                  ' · ' +
                  new Date(p.date).toLocaleDateString('fr-FR') +
                  ' · ' +
                  p.statut
                }
              >
                <a className="bouton secondaire" href={'/api/recus/' + p.recu}>
                  Télécharger le reçu PDF
                </a>
              </Ligne>
            ))
          ) : (
            <Vide />
          )
        }
      </Charge>
      {!recusSeuls && <>
      <h2>Avoirs à traiter</h2>
      <Charge etat={avoirs}>
        {(data) =>
          data.length ? (
            data.map((a) => (
              <Ligne
                key={a.id}
                titre={a.nom_client + ' · ' + argent(a.montant)}
                detail={'Réservation n° ' + a.reservation}
              >
                {a.statut}
              </Ligne>
            ))
          ) : (
            <Vide>Aucun avoir à traiter.</Vide>
          )
        }
      </Charge></>}
    </>
  )
}
