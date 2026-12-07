import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LogIn,
  LogOut,
  Leaf,
  Menu,
  X,
  CalendarDays,
  LayoutDashboard,
} from 'lucide-react'
import {
  api,
  Charge,
  useDonnees,
  Marque,
  roles,
  Ligne,
  Vide,
  dateFr,
  argent,
  heure,
} from './commun'
import { Accueil, Catalogue, Detail, Auth } from './public'
import {
  Reserver,
  Recapitulatif,
  Reservations,
  Profil,
  Notifications,
  Abonnements,
  Cessions,
  Paiements,
} from './client'
import {
  GestionSalles,
  Formules,
  Autorisations,
  Statistiques,
  Caisse,
  Planning,
} from './equipe'
import { Reglements } from './reglements'
import './style.css'

const menus = {
  client: [
    ['accueil', 'Tableau de bord'],
    ['reserver', 'Réserver une salle'],
    ['reservations', 'Mes réservations'],
    ['paiements', 'Mes paiements'],
    ['recus', 'Mes reçus'],
    ['cessions', 'Demandes de cession'],
    ['abonnements', 'Mes abonnements'],
    ['notifications', 'Notifications'],
    ['profil', 'Mon profil'],
  ],
  gerant: [
    ['accueil', 'Tableau de bord'],
    ['salles', 'Gestion des salles'],
    ['reservations', 'Gestion des réservations'],
    ['tarifs', 'Gestion des tarifs'],
    ['formules', 'Gestion des abonnements'],
    ['autorisations', 'Autorisations parentales'],
    ['statistiques', 'Statistiques'],
  ],
  paiement: [
    ['accueil', 'Tableau de bord des paiements'],
    ['attente', 'Paiements en attente'],
    ['historique', 'Historique des paiements'],
    ['caisse', 'Enregistrer un paiement'],
    ['recus', 'Consulter les reçus'],
  ],
  suivi: [
    ['accueil', 'Planning journalier'],
    ['presences', 'Gestion des présences'],
    ['historique-presences', 'Historique des présences'],
  ],
}
function TableauClient({ u }) {
  const reservations = useDonnees('reservations'),
    notifications = useDonnees('notifications')
  return (
    <>
      <h2>Bienvenue, {u.prenom}.</h2>
      <Charge etat={reservations}>
        {(data) => {
          const aVenir = data
            .filter(
              (r) =>
                r.statut === 'Confirmée' &&
                new Date(r.jour + 'T' + heure(r.debut)) > new Date(),
            )
            .sort((a, b) => a.jour.localeCompare(b.jour) || a.debut - b.debut)
          return (
            <>
              <div className="indicateurs">
                <article>
                  <small>Mes réservations</small>
                  <h2>{data.length}</h2>
                </article>
                <article>
                  <small>À venir</small>
                  <h2>{aVenir.length}</h2>
                </article>
              </div>
              <h3>Prochaine réservation</h3>
              {aVenir.length ? (
                <Ligne
                  titre={aVenir[0].nom_salle}
                  detail={
                    dateFr(aVenir[0].jour) + ' · ' + heure(aVenir[0].debut)
                  }
                />
              ) : (
                <Vide>Aucune réservation à venir.</Vide>
              )}
            </>
          )
        }}
      </Charge>
      <Charge etat={notifications}>
        {(ns) => (
          <a href="#/espace/notifications">
            Notifications non lues ({ns.filter((n) => !n.lue).length})
          </a>
        )}
      </Charge>
    </>
  )
}
function TableauCaisse() {
  const paiements = useDonnees('paiements')
  return <Charge etat={paiements}>{lignes => <>
    <div className="indicateurs">
      <article><small>Paiements enregistrés</small><h2>{lignes.length}</h2></article>
      <article><small>Total encaissé</small><h2>{argent(lignes.reduce((total, p) => total + p.montant, 0))}</h2></article>
    </div>
    <div className="actions">
      <a className="bouton" href="#/espace/attente">Voir les paiements en attente</a>
      <a href="#/espace/historique">Consulter les encaissements</a>
    </div>
  </>}</Charge>
}
function Espace({ u, page = 'accueil', salle, reference, criteres }) {
  const [version, changer] = useState(0),
    props = { u, version, maj: () => changer((v) => v + 1) }
  const menu = menus[u.role],
    titre = menu.find(([p]) => p === page)?.[1] || (u.role === 'client' && ({ recapitulatif: 'Récapitulatif de réservation', paiement: 'Détails du paiement', reservation: 'Détails de la réservation' })[page])
  let contenu
  if (!titre) return <section><h1>Accès indisponible pour votre rôle</h1><a href="#/espace">Retour à mon espace</a></section>
  if (page === 'accueil')
    contenu = {
      client: <TableauClient u={u} />,
      gerant: <Statistiques />,
      paiement: <TableauCaisse />,
      suivi: <Planning {...props} />,
    }[u.role]
  else
    contenu = {
      recapitulatif: <Recapitulatif criteres={criteres} />,
      reserver: <Reserver id={salle} criteres={criteres} />,
      reservations: <Reservations {...props} />,
      profil: <Profil {...props} />,
      notifications: <Notifications {...props} />,
      abonnements: <Abonnements {...props} />,
      cessions: <Cessions {...props} />,
      paiements: <Reglements />,
      paiement: <Reglements id={reference || ''} />,
      reservation: <Reglements id={reference || ''} reservation />,
      historique: <Paiements {...props} />,
      attente: <Caisse liste {...props} />,
      salles: <GestionSalles {...props} />,
      tarifs: <GestionSalles tarifs {...props} />,
      formules: <Formules {...props} />,
      autorisations: <Autorisations {...props} />,
      statistiques: <Statistiques />,
      caisse: <Caisse key={reference} reference={reference} numero={criteres.get('reservation')} {...props} />,
      recus: <Paiements recusSeuls {...props} />,
      presences: <Planning pointage {...props} />,
      'historique-presences': <Planning historique {...props} />,
    }[page]
  return (
    <div className="espace">
      <aside>
        <span className="surtitre">ESPACE {roles[u.role].toUpperCase()}</span>
        <nav>
          {menu.map(([p, t]) => (
            <a
              key={p}
              className={p === page ? 'actif' : ''}
              href={'#/espace/' + p}
            >
              {t}
            </a>
          ))}
        </nav>
      </aside>
      <section key={page + '/' + (reference || salle || '')}>
        {page !== 'reserver' && <h1>{titre}</h1>}
        {contenu}
      </section>
    </div>
  )
}
function App() {
  const [route, changer] = useState(location.hash),
    [u, set] = useState(undefined),
    [erreur, setErreur] = useState(''),
    [retour, revenir] = useState(sessionStorage.getItem('retourCalma') || ''),
    [ouvert, ouvrir] = useState(false)
  async function session() {
    const user = await api('session')
    set(user)
    return user
  }
  useEffect(() => {
    session().catch((e) => setErreur(e.message))
    const f = () => {
      changer(location.hash)
      ouvrir(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  const [chemin, recherche = ''] = route.split('?'),
    [page = '', id, reference] = chemin.replace(/^#\/?/, '').split('/'),
    prive = ['reserver', 'espace'].includes(page)
  useEffect(() => {
    if (prive && u === null) {
      sessionStorage.setItem('retourCalma', route.slice(1))
      revenir(route.slice(1))
      location.hash = '/connexion'
    }
    if (page === 'services')
      document.getElementById('services')?.scrollIntoView()
  }, [route, u])
  const accueil = page === '' || page === 'services'
  let contenu
  if (accueil) contenu = <Accueil />
  else if (page === 'catalogue' || page === 'disponibilites') contenu = <Catalogue key={page} disponibilites={page === 'disponibilites'} />
  else if (page === 'salle') contenu = <Detail id={id} recherche={recherche} />
  else if (['connexion', 'inscription'].includes(page))
    contenu = (
      <Auth
        inscription={page === 'inscription'}
        retour={retour}
        apres={async () => { const user = await session(); sessionStorage.removeItem('retourCalma'); revenir(''); return user }}
      />
    )
  else if (prive && u)
    contenu = (
      <Espace
        u={u}
        page={page === 'reserver' ? 'reserver' : id || 'accueil'}
        reference={reference}
        criteres={new URLSearchParams(recherche)}
        salle={page === 'reserver' ? id : undefined}
      />
    )
  else if (prive) contenu = <p>Chargement de votre espace…</p>
  else contenu = <h1>Page introuvable</h1>
  return (
    <>
      <header>
        <div className="entete">
          <Marque />
          <button
            className="mobile secondaire"
            aria-label="Menu de navigation"
            aria-expanded={ouvert}
            onClick={() => ouvrir(!ouvert)}
          >
            {ouvert ? <X /> : <Menu />}
          </button>
          <nav className={ouvert ? 'ouvert' : ''}>
            <a href="#/" className={!page ? 'actif' : ''}>
              Accueil
            </a>
            <a
              href="#/catalogue"
              className={['catalogue', 'salle'].includes(page) ? 'actif' : ''}
            >
              Nos salles
            </a>
            <a href="#services" className={page === 'services' ? 'actif' : ''}>
              Nos services
            </a>
            {u ? (
              <>
                {u.role === 'client' && <>
                  <a href="#/espace/profil">Mon profil</a>
                  <a href="#/espace/notifications">Notifications</a>
                </>}
                <a className="bouton" href="#/espace">
                  <LayoutDashboard size={16} />
                  Mon espace
                </a>
                <button
                  className="icone"
                  aria-label="Se déconnecter"
                  onClick={async () => {
                    try {
                      await api('deconnexion', 'POST')
                      set(null)
                      revenir('')
                      location.hash = '/'
                    } catch (e) {
                      setErreur(e.message)
                    }
                  }}
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <a className="bouton" href="#/connexion">
                <LogIn size={16} />
                Connexion
              </a>
            )}
          </nav>
        </div>
      </header>
      <main className={accueil ? 'accueil' : 'interieur'}>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        {contenu}
      </main>
      <footer>
        <Marque />
        <span>Votre espace, votre rythme.</span>
        <a href="#/catalogue">Nos salles</a>
      </footer>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
