import React, { useEffect, useState } from 'react'
import { Leaf, AlertCircle } from 'lucide-react'

export const categories = [
  'Étudiant',
  'Élève du secondaire',
  'Développeur',
  'Entrepreneur',
]
export const activites = [
  'Révision personnelle',
  'Tâche personnelle',
  'Réunion',
  'Formation de groupe',
]
export const roles = {
  client: 'Client',
  gerant: 'Gérant',
  paiement: 'Agent de paiement',
  suivi: 'Agent de suivi',
}
export const argent = (n) =>
  Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' TND'
export const heure = (n) =>
  String(Math.floor(n / 60)).padStart(2, '0') +
  ':' +
  String(n % 60).padStart(2, '0')
export const dateFr = (j) =>
  new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
export function jour(decalage = 0) {
  const d = new Date()
  d.setDate(d.getDate() + decalage)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export async function api(route, methode = 'GET', donnees = {}) {
  const options =
    methode === 'GET'
      ? {}
      : {
          method: methode,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(donnees),
        }
  const r = await fetch('/api/' + route, options)
  const data = await r
    .json()
    .catch(() => ({ message: 'Le serveur est indisponible.' }))
  if (!r.ok) throw new Error(data.message)
  return data
}
export function useDonnees(route, version = 0) {
  const [etat, set] = useState({})
  useEffect(() => {
    let actif = true
    set({})
    if (route)
      api(route)
        .then((data) => actif && set({ data }))
        .catch((e) => actif && set({ erreur: e.message }))
    return () => {
      actif = false
    }
  }, [route, version])
  return etat
}
export function Charge({ etat, children }) {
  if (etat.erreur)
    return (
      <p className="erreur" role="alert">
        {etat.erreur}
      </p>
    )
  if (etat.data === undefined) return <p>Chargement…</p>
  return children(etat.data)
}
export function Champ({ label, choix, ...props }) {
  return (
    <label>
      {label}
      {choix ? (
        <select {...props}>
          {choix.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      ) : (
        <input required {...props} />
      )}
    </label>
  )
}
export function Formulaire({ action, children, nom = 'Enregistrer', apres }) {
  const [message, set] = useState(''),
    [erreur, setErreur] = useState(false),
    [attente, patienter] = useState(false)
  return (
    <form
      className="formulaire"
      onSubmit={async (e) => {
        e.preventDefault()
        if (attente) return
        const f = e.currentTarget
        patienter(true)
        set('')
        try {
          const resultat = await action(Object.fromEntries(new FormData(f)), f)
          setErreur(false)
          set(resultat?.message || '')
          await apres?.(resultat)
        } catch (err) {
          setErreur(true)
          set(err.message)
        } finally {
          patienter(false)
        }
      }}
    >
      {children}
      <div className="actions">
        <button disabled={attente}>
          {attente ? 'Veuillez patienter…' : nom}
        </button>
      </div>
      {message && (
        <p role="status" className={erreur ? 'erreur' : 'succes'}>
          {erreur && <AlertCircle size={16} />} {message}
        </p>
      )}
    </form>
  )
}
export function Marque() {
  return (
    <a className="marque" href="#/">
      <span className="sigle">
        <Leaf size={24} />
      </span>
      <span>
        Calma <small>WorkSpace</small>
      </span>
    </a>
  )
}
export function Vide({ children }) {
  return <p className="vide">{children || 'Aucun élément pour le moment.'}</p>
}
export function Ligne({ titre, detail, children }) {
  return (
    <article className="ligne">
      <div>
        <strong>{titre}</strong>
        {detail && <p>{detail}</p>}
      </div>
      <div className="actions">{children}</div>
    </article>
  )
}
export function BoutonAction({ children, faire, actualiser }) {
  const [erreur, set] = useState(''),
    [occupe, bloquer] = useState(false)
  return (
    <span>
      <button
        className="secondaire"
        disabled={occupe}
        onClick={async () => {
          bloquer(true)
          set('')
          try {
            await faire()
            actualiser()
          } catch (e) {
            set(e.message)
          } finally {
            bloquer(false)
          }
        }}
      >
        {children}
      </button>
      {erreur && (
        <small role="alert" className="erreur">
          {erreur}
        </small>
      )}
    </span>
  )
}
