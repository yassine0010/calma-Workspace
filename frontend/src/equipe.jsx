import React, { useState } from 'react'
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
  activites,
} from './commun'

export function GestionSalles({ version, maj, tarifs }) {
  const salles = useDonnees('gestion/salles', version),
    [selection, set] = useState(null)
  return (
    <Charge etat={salles}>
      {(data) => {
        const s = data.find((s) => s.id === selection) || {}
        return (
          <>
            {!tarifs && (
              <button onClick={() => set(0)}>Ajouter une salle</button>
            )}
            {data.map((s) => (
              <Ligne
                key={s.id}
                titre={s.nom}
                detail={
                  s.type +
                  ' · ' +
                  s.capacite +
                  ' personnes · ' +
                  argent(s.horaire) +
                  '/h · ' +
                  argent(s.journalier) +
                  '/jour'
                }
              >
                {!tarifs && <BoutonAction actualiser={maj} faire={() => api('salles/' + s.id + '/activation', 'PUT', { active: !s.active })}>
                  {s.active ? 'Désactiver' : 'Réactiver'}
                </BoutonAction>}
                <button className="secondaire" onClick={() => set(s.id)}>
                  Modifier
                </button>
              </Ligne>
            ))}
            {selection !== null && (
              <section key={selection}>
                <h2>{s.id ? s.nom : 'Nouvelle salle'}</h2>
                <Formulaire
                  action={(b, f) =>
                    api(
                      'salles' + (s.id ? '/' + s.id : ''),
                      s.id ? 'PUT' : 'POST',
                      {
                        ...s,
                        ...b,
                        activites: tarifs
                          ? s.activites.split('|')
                          : new FormData(f).getAll('activite'),
                      },
                    )
                  }
                  apres={() => {
                    set(null)
                    maj()
                  }}
                >
                  {!tarifs && (
                    <>
                      <Champ label="Nom" name="nom" defaultValue={s.nom} />
                      <Champ
                        label="Description"
                        name="description"
                        defaultValue={s.description}
                      />
                      <Champ
                        label="Type de salle"
                        name="type"
                        defaultValue={s.type}
                      />
                      <Champ
                        label="Capacité"
                        type="number"
                        min="1"
                        name="capacite"
                        defaultValue={s.capacite}
                      />
                      <Champ
                        label="Équipements"
                        name="equipements"
                        defaultValue={s.equipements}
                      />
                      <Champ
                        label="Durée maximale (min)"
                        type="number"
                        name="duree"
                        min="1"
                        max="720"
                        defaultValue={s.duree || 480}
                      />
                      <Champ
                        label="Battement (min)"
                        type="number"
                        min="0"
                        name="battement"
                        defaultValue={s.battement ?? 15}
                      />
                      <fieldset>
                        <legend>Activités compatibles</legend>
                        {activites.map((a) => (
                          <label className="coche" key={a}>
                            <input
                              type="checkbox"
                              name="activite"
                              value={a}
                              defaultChecked={s.activites
                                ?.split('|')
                                .includes(a)}
                            />
                            {a}
                          </label>
                        ))}
                      </fieldset>
                    </>
                  )}
                  <div className="duo">
                    <Champ
                      label="Tarif horaire (DT)"
                      type="number"
                      step="0.01"
                      min="0.01"
                      name="horaire"
                      defaultValue={s.horaire}
                    />
                    <Champ
                      label="Forfait journalier (DT)"
                      type="number"
                      step="0.01"
                      min="0.01"
                      name="journalier"
                      defaultValue={s.journalier}
                    />
                  </div>
                </Formulaire>
              </section>
            )}
          </>
        )
      }}
    </Charge>
  )
}
export function Formules({ version, maj }) {
  const formules = useDonnees('formules', version),
    [edition, set] = useState({})
  return (
    <>
      <Charge etat={formules}>
        {(data) =>
          data.map((f) => (
            <Ligne
              titre={f.nom + ' · ' + argent(f.prix)}
              detail={f.avantages}
              key={f.id}
            >
              <button onClick={() => set(f)}>Modifier</button>
            </Ligne>
          ))
        }
      </Charge>
      <h2>{edition.id ? 'Modifier la formule' : 'Nouvelle formule'}</h2>
      <Formulaire
        key={edition.id || 0}
        action={(b) =>
          api(
            'formules' + (edition.id ? '/' + edition.id : ''),
            edition.id ? 'PUT' : 'POST',
            b,
          )
        }
        apres={() => {
          set({})
          maj()
        }}
      >
        <Champ label="Nom" name="nom" defaultValue={edition.nom} />
        <Champ
          label="Prix mensuel (DT)"
          name="prix"
          type="number"
          min="0.01"
          step="0.01"
          defaultValue={edition.prix}
        />
        <Champ
          label="Avantages"
          name="avantages"
          defaultValue={edition.avantages}
        />
        <Champ
          label="Réduction sur les réservations (%)"
          name="remise"
          type="number"
          min="0"
          max="99"
          defaultValue={edition.remise ?? 0}
        />
      </Formulaire>
    </>
  )
}
export function Autorisations({ version, maj }) {
  const etat = useDonnees('autorisations', version)
  return (
    <Charge etat={etat}>
      {(data) =>
        data.length ? (
          data.map((a) => (
            <Ligne
              titre={a.nom_client + ' · ' + a.statut}
              detail={a.responsable + ' ' + a.declaration}
              key={a.client}
            >
              {a.statut === 'Fournie' && (
                <BoutonAction
                  faire={() => api('autorisations/' + a.client, 'PUT')}
                  actualiser={maj}
                >
                  Valider
                </BoutonAction>
              )}
            </Ligne>
          ))
        ) : (
          <Vide>Aucune autorisation enregistrée.</Vide>
        )
      }
    </Charge>
  )
}
export function Statistiques() {
  const [date, set] = useState(jour()),
    etat = useDonnees('statistiques?jour=' + date)
  return (
    <>
      <Champ
        label="Journée d’occupation"
        type="date"
        value={date}
        onChange={(e) => set(e.target.value)}
      />
      <Charge etat={etat}>
        {(s) => (
          <>
            <div className="indicateurs">
              {[
                ['Réservations totales', s.reservations],
                ['Salles', s.salles],
                ['Occupation du jour', s.occupation + ' %'],
                ['Revenus enregistrés', argent(s.revenus)],
              ].map(([k, v]) => (
                <article key={k}>
                  <small>{k}</small>
                  <h2>{v}</h2>
                </article>
              ))}
            </div>
            <h2>Occupation par salle</h2>
            {s.detail.map((d) => (
              <div className="barre" key={d.nom}>
                <strong>{d.nom}</strong>
                <progress value={d.minutes} max={720} />
                <span>{d.minutes} min</span>
              </div>
            ))}
          </>
        )}
      </Charge>
    </>
  )
}
export function Caisse({ version, maj, liste = false, reference = '', numero }) {
  const reservations = useDonnees('reservations', version),
    cessions = useDonnees('cessions', version),
    [choix, set] = useState(reference),
    [recherche, chercher] = useState(numero || '')
  return (
    <Charge etat={reservations}>
      {(rs) => (
        <Charge etat={cessions}>
          {(cs) => {
            const lignes = [
              ...rs
                .filter((r) => !r.payee && r.statut === 'Confirmée')
                .map((r) => ({
                  cle: 'r' + r.id,
                  reservation: r.id,
                  prix: r.prix,
                  nom: r.nom_client,
                  salle: r.nom_salle,
                })),
              ...cs.map((c) => ({
                cle: 'c' + c.id,
                cession: c.id,
                reservation: c.reservation,
                prix: c.prix,
                nom: c.nom_demandeur,
                salle: c.nom_salle,
              })),
            ]
            const options = lignes.filter(x => String(x.reservation).includes(recherche.trim()))
            const o = options.find((x) => x.cle === choix) || options[0]
            return <>
              <Champ label="Rechercher par référence de réservation" type="search" required={false} value={recherche} onChange={e => chercher(e.target.value)} />
              {liste ? (options.length ? options.map(x => <Ligne key={x.cle} titre={'N° ' + x.reservation + ' · ' + x.nom}
                detail={x.salle + ' · ' + argent(x.prix) + (x.cession ? ' · Cession' : '')}>
                <a href={'#/espace/caisse/' + x.cle + '?' + new URLSearchParams({ reservation: x.reservation })}>Enregistrer un paiement</a>
              </Ligne>) : <Vide>Aucun règlement en attente pour cette recherche.</Vide>) : o ? (
              <Formulaire
                nom="Enregistrer le paiement"
                action={(b) =>
                  api('paiements', 'POST', {
                    ...b,
                    reservation: o.reservation,
                    cession: o.cession,
                  })
                }
                apres={() => { location.hash = '/espace/historique' }}
              >
                <label>
                  Règlement
                  <select value={o.cle} onChange={(e) => set(e.target.value)}>
                    {options.map((x) => (
                      <option key={x.cle} value={x.cle}>
                        {x.cession ? 'Cession' : 'Réservation'} n°{' '}
                        {x.reservation} · {x.nom} · {x.salle}
                      </option>
                    ))}
                  </select>
                </label>
                <Champ
                  label="Montant à encaisser (DT)"
                  name="montant"
                  value={o.prix}
                  readOnly
                />
                <Champ
                  label="Mode de paiement"
                  name="mode"
                  choix={['Espèces', 'Carte', 'Virement']}
                />
              </Formulaire>
            ) : (
              <Vide>Aucun règlement en attente pour cette recherche.</Vide>
            )}</>
          }}
        </Charge>
      )}
    </Charge>
  )
}
export function Planning({ version, maj, pointage, historique }) {
  const [date, set] = useState(jour()),
    planning = useDonnees('planning?jour=' + date, version),
    salles = useDonnees('gestion/salles'),
    presences = useDonnees(historique ? 'presences' : null, version)
  return (
    <>
      {!historique && <>
      <Champ
        label="Date du planning"
        type="date"
        value={date}
        onChange={(e) => set(e.target.value)}
      />
      <Charge etat={planning}>
        {(rs) => (
          <Charge etat={salles}>
            {(data) =>
              data.map((s) => {
                let curseur = 480
                const lignes = []
                for (const r of rs.filter((x) => x.salle === s.id)) {
                  const libreFin = Math.max(curseur, r.debut - s.battement)
                  if (s.active && curseur < libreFin)
                    lignes.push(
                      <p key={'l' + r.id} className="libre">
                        Libre · {heure(curseur)} – {heure(libreFin)}
                      </p>,
                    )
                  if (libreFin < r.debut)
                    lignes.push(
                      <small key={'a' + r.id}>
                        Préparation · {heure(libreFin)} – {heure(r.debut)}
                      </small>,
                    )
                  lignes.push(
                    <Ligne
                      key={r.id}
                      titre={
                        heure(r.debut) +
                        ' – ' +
                        heure(r.fin) +
                        ' · ' +
                        r.nom_client
                      }
                      detail={
                        'Occupé · ' +
                        r.personnes +
                        ' pers. · ' +
                        (r.presence || 'Présence à renseigner')
                      }
                    >
                      {pointage && (
                        <Formulaire
                          nom="Pointer"
                          action={(b) =>
                            api('presences', 'POST', {
                              ...b,
                              reservation: r.id,
                            })
                          }
                          apres={maj}
                        >
                          <Champ
                            label="Présence"
                            choix={['Présent', 'Absent', 'En retard']}
                            name="statut"
                          />
                        </Formulaire>
                      )}
                    </Ligne>,
                  )
                  curseur = Math.min(1200, r.fin + s.battement)
                  if (curseur > r.fin)
                    lignes.push(
                      <small key={'b' + r.id}>
                        Battement · {heure(r.fin)} – {heure(curseur)}
                      </small>,
                    )
                }
                if (!s.active && !lignes.length) return null
                if (s.active && curseur < 1200)
                  lignes.push(
                    <p key="fin" className="libre">
                      Libre · {heure(curseur)} – 20:00
                    </p>,
                  )
                return (
                  <section className="panneau" key={s.id}>
                    <h3>{s.nom}</h3>
                    {lignes}
                  </section>
                )
              })
            }
          </Charge>
        )}
      </Charge>
      </>}
      {historique && (
        <>
          <h2>Historique des présences</h2>
          <Charge etat={presences}>
            {(data) =>
              data.length ? (
                data.map((p) => (
                  <Ligne
                    key={p.id}
                    titre={p.nom_client + ' · ' + p.statut}
                    detail={
                      p.nom_salle +
                      ' · ' +
                      dateFr(p.jour) +
                      ' · Saisie le ' +
                      new Date(p.date).toLocaleString('fr-FR')
                    }
                  />
                ))
              ) : (
                <Vide />
              )
            }
          </Charge>
        </>
      )}
    </>
  )
}
