import React, { useState } from 'react'
import {
  Armchair,
  Users,
  CalendarDays,
  Clock3,
  Wifi,
  Coffee,
  Monitor,
  MapPin,
  SlidersHorizontal,
  Search,
  Leaf,
} from 'lucide-react'
import {
  api,
  useDonnees,
  Charge,
  Champ,
  Formulaire,
  categories,
  argent,
  jour,
  Vide,
} from './commun'

export function Cartes({ salles, compact = false, recherche = '' }) {
  return (
    <div className="cartes">
      {salles.map((s) => (
        <article key={s.id} className="carte">
          <a className="vignette" href={'#/salle/' + s.id + recherche}>
            <img loading="lazy" src={s.photo} alt={s.nom} />
            <span>{s.type}</span>
          </a>
          <div className="carte-corps">
            <div className="titre-carte">
              <h3>{s.nom}</h3>
              <span>
                <Users size={15} /> {s.capacite} pers.
              </span>
            </div>
            <p>{s.description}</p>
            {!compact && (
              <small>
                {s.equipements} · Journée {argent(s.journalier)}
              </small>
            )}
            <div className="bas-carte">
              <span>
                <b>{argent(s.horaire)}</b> / h
              </span>
              <a href={'#/salle/' + s.id + recherche}>Voir les détails</a>
            </div>
            {!compact && (
              <a className="bouton secondaire" href={'#/reserver/' + s.id + recherche}>
                Réserver
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
export function Accueil() {
  const salles = useDonnees('salles')
  return (
    <>
      <section className="hero">
        <div className="hero-texte">
          <span className="surtitre">
            <span className="trait" /> ESPACE DE COWORKING
          </span>
          <h1>
            Votre espace,
            <br />
            <em>votre rythme.</em>
          </h1>
          <p>
            Bienvenue chez Calma WorkSpace. Des espaces lumineux pour se
            concentrer, se rencontrer et travailler ensemble.
          </p>
          <div className="actions">
            <a className="bouton" href="#/catalogue">
              <CalendarDays size={18} /> Réserver une salle
            </a>
            <a className="lien" href="#services">
              Nos services
            </a>
          </div>
        </div>
        <div className="hero-photo">
          <img
            src="/images/salle-1.jpg"
            alt="Espace de travail lumineux avec de grandes plantes et des bureaux en bois"
          />

        </div>
      </section>
      <section className="selection">
        <div className="section-titre">
          <div>
            <span className="surtitre">LES SALLES</span>
            <h2>Trouvez votre espace.</h2>
          </div>
          <a className="bouton secondaire" href="#/catalogue">
            Tout le catalogue
          </a>
        </div>
        <Charge etat={salles}>
          {(data) => <Cartes salles={data.slice(0, 3)} compact />}
        </Charge>
      </section>
      <section id="services">
        <span className="surtitre">LES SERVICES</span>
        <h2>Travailler chez Calma.</h2>
        <div className="services">
          {[
            [Wifi, 'Rester connecté', 'Une connexion Wi-Fi dans chaque salle.'],
            [
              Monitor,
              'Se réunir',
              'Des espaces équipés pour vos réunions et formations.',
            ],
            [
              Clock3,
              'Choisir sa durée',
              'Réservez à l’heure ou profitez du forfait journée.',
            ],
          ].map(([Icon, t, d]) => (
            <article key={t}>
              <Icon />
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}
export function Catalogue({ disponibilites }) {
  const [recherche, set] = useState(''),
    [cle, reset] = useState(0)
  const salles = useDonnees('salles' + recherche)
  return (
    <>
      <span className="surtitre">NOS ESPACES</span>
      <h1>{disponibilites ? 'Recherche de disponibilités' : 'Catalogue des salles'}</h1>
      <a href={disponibilites ? '#/catalogue' : '#/disponibilites'}>{disponibilites ? 'Retour au catalogue' : 'Rechercher un créneau'}</a>
      {disponibilites && <form
        key={cle}
        className="filtres"
        onSubmit={(e) => {
          e.preventDefault()
          set('?' + new URLSearchParams(new FormData(e.currentTarget)))
        }}
      >
        <Champ
          label="Date"
          name="jour"
          type="date"
          min={jour()}
          defaultValue={jour(1)}
        />
        <Champ label="Début" name="debut" type="time" defaultValue="09:00" />
        <Champ label="Fin" name="fin" type="time" defaultValue="10:00" />
        <Champ
          label="Personnes"
          name="personnes"
          type="number"
          defaultValue="1"
          min="1"
        />
        <button>
          <Search size={17} />
          Rechercher
        </button>
        {recherche && (
          <button
            type="button"
            className="secondaire"
            onClick={() => {
              set('')
              reset(cle + 1)
            }}
          >
            Effacer
          </button>
        )}
      </form>}
      {(!disponibilites || recherche) && <Charge etat={salles}>
        {(data) =>
          data.length ? (
            <Cartes salles={data} recherche={recherche} />
          ) : (
            <Vide>Aucune salle disponible pour ces critères. <a href="#/espace/cessions">Consulter les créneaux cessibles</a></Vide>
          )
        }
      </Charge>}
    </>
  )
}
export function Detail({ id, recherche }) {
  const salle = useDonnees('salles/' + id)
  return (
    <Charge etat={salle}>
      {(s) => (
        <>
          <a href="#/catalogue">Catalogue des salles</a>
          <div className="detail">
            <img src={s.photo} alt={s.nom} />
            <div>
              <span className="surtitre">{s.type}</span>
              <h1>{s.nom}</h1>
              <p>{s.description}</p>
              <p>
                <Users size={18} /> {s.capacite} personnes
              </p>
              <p>{s.equipements}</p>
              <p>{s.activites.split('|').join(' · ')}</p>
              <p>
                Durée maximale de {s.duree} min · Battement de {s.battement} min
              </p>
              <h3>{argent(s.horaire)} / heure</h3>
              <p>Forfait journée de {argent(s.journalier)}</p>
              <a className="bouton" href={'#/reserver/' + id + (recherche ? '?' + recherche : '')}>
                Réserver
              </a>
            </div>
          </div>
        </>
      )}
    </Charge>
  )
}
export function Auth({ inscription, apres, retour }) {
  const [cree, set] = useState(false)
  return (
    <div className="auth">
      <span className="surtitre">CALMA WORKSPACE</span>
      <h1>{inscription ? 'Créer un compte' : 'Connexion'}</h1>
      {cree && (
        <p className="succes">
          Compte créé. Connectez-vous avec vos identifiants.
        </p>
      )}
      <Formulaire
        key={String(inscription)}
        nom={inscription ? 'Créer mon compte' : 'Se connecter'}
        action={(b) =>
          api(inscription ? 'inscription' : 'connexion', 'POST', b)
        }
        apres={async () => {
          if (inscription) {
            set(true)
            location.hash = '/connexion'
          } else {
            const user = await apres()
            location.hash = user.role === 'client' && retour ? retour : '/espace'
          }
        }}
      >
        {inscription && (
          <>
            <Champ label="Prénom" name="prenom" />
            <Champ label="Nom" name="nom" />
            <Champ label="Catégorie" name="categorie" choix={categories} />
            <Champ
              label="Date de naissance"
              type="date"
              name="naissance"
              max={jour()}
            />
          </>
        )}
        <Champ
          label="Adresse email"
          type="email"
          name="email"
          autoComplete="email"
        />
        <Champ
          label="Mot de passe"
          type="password"
          name="motPasse"
          minLength={inscription ? 8 : 1}
          autoComplete={inscription ? 'new-password' : 'current-password'}
        />
        {inscription && (
          <Champ
            label="Confirmer le mot de passe"
            type="password"
            name="confirmation"
          />
        )}
      </Formulaire>
      <p>
        <a href={inscription ? '#/connexion' : '#/inscription'}>
          {inscription
            ? 'Déjà inscrit ? Se connecter'
            : 'Créer un compte client'}
        </a>
      </p>
    </div>
  )
}
