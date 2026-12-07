import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'

test('Réservation, droits, paiement, cession et expiration sur une base temporaire', async () => {
  const dossier = await mkdtemp(join(tmpdir(), 'calma-test-')),
    fichier = join(dossier, 'test.sqlite')
  const sonde = createServer()
  sonde.listen(0, '127.0.0.1')
  await once(sonde, 'listening')
  const port = sonde.address().port
  await new Promise((resolve) => sonde.close(resolve))
  const serveur = spawn(process.execPath, ['backend/serveur.js'], {
    env: { ...process.env, PORT: String(port), CALMA_BASE: fichier },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  let base
  try {
    await Promise.race([
      once(serveur.stdout, 'data'),
      once(serveur, 'exit').then(() => {
        throw Error('Démarrage impossible')
      }),
    ])
    const url = 'http://127.0.0.1:' + port + '/api/'
    async function appel(route, cookie = '', body, methode) {
      const r = await fetch(url + route, {
        method: methode || (body ? 'POST' : 'GET'),
        headers: { cookie, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      })
      return {
        code: r.status,
        data: r.headers.get('Content-Type')?.includes('json')
          ? await r.json()
          : await r.text(),
        cookie: r.headers.get('set-cookie')?.split(';')[0],
      }
    }
    async function connexion(nom) {
      const r = await appel('connexion', '', {
        email: nom + '@calma.local',
        motPasse: 'Calma2026!',
      })
      assert.equal(r.code, 200)
      return r.cookie
    }
    const [a, b, caisse, gerant, suivi] = await Promise.all(
      ['lina', 'sami', 'paiement', 'gerant', 'suivi'].map(connexion),
    )
    const demain = new Date()
    demain.setDate(demain.getDate() + 8)
    const jour = [
      demain.getFullYear(),
      String(demain.getMonth() + 1).padStart(2, '0'),
      String(demain.getDate()).padStart(2, '0'),
    ].join('-')
    const demande = {
      salle: 1,
      jour,
      debut: '09:00',
      fin: '10:00',
      personnes: 1,
      nature: 'Individuelle',
      activite: 'Révision personnelle',
      prix: 12,
    }
    assert.equal((await appel('statistiques', a)).code, 403)
    assert.equal((await appel('reservations')).code, 401)
    assert.equal(
      (await appel('devis', a, { ...demande, fin: '19:00' })).data.prix,
      70,
    )
    assert.equal(
      (await appel('devis', a, { ...demande, personnes: 13 })).code,
      409,
    )
    assert.equal(
      (await appel('devis', a, { ...demande, fin: '08:30' })).code,
      400,
    )
    assert.equal(
      (await appel('devis', a, { ...demande, fin: '20:00' })).code,
      409,
    )
    const essais = await Promise.all([
      appel('reservations', a, demande),
      appel('reservations', b, demande),
    ])
    assert.deepEqual(essais.map((r) => r.code).sort(), [201, 409])
    const gagnant = essais[0].code === 201 ? a : b,
      autre = gagnant === a ? b : a
    const numero = essais.find((r) => r.code === 201).data.id
    assert.equal(
      (await appel('devis', a, { ...demande, debut: '10:14', fin: '11:00' }))
        .code,
      409,
    )
    assert.equal(
      (await appel('devis', a, { ...demande, debut: '10:15', fin: '11:00' }))
        .code,
      200,
    )
    const paiement = { reservation: numero, montant: 12, mode: 'Espèces' }
    async function reglement(cookie) {
      return (await appel('mes-reglements', cookie)).data.find(r => r.id === numero)
    }
    assert.equal((await reglement(gagnant)).tarif, '12 TND par heure')
    assert.equal((await reglement(gagnant)).paiement, null)
    assert.equal(await reglement(autre), undefined)
    assert.equal((await appel('paiements', gagnant, paiement)).code, 403)
    assert.equal((await appel('reservations/' + numero + '/annuler', autre, {})).code, 404)
    const recherche = 'salles?' + new URLSearchParams(demande)
    assert.ok(!(await appel(recherche)).data.some(s => s.id === 1))
    const doubles = await Promise.all([
      appel('paiements', caisse, paiement),
      appel('paiements', caisse, paiement),
    ])
    assert.deepEqual(doubles.map((r) => r.code).sort(), [200, 409])
    async function demander() {
      assert.equal(
        (await appel('cessions', autre, { reservation: numero })).code,
        200,
      )
      const c = (await appel('cessions', autre)).data.find(
        (c) => c.reservation === numero && c.statut === 'Demandée',
      )
      assert.equal(
        (
          await appel('cessions/' + c.id + '/decision', gagnant, {
            decision: 'accepter',
          })
        ).code,
        200,
      )
      return c.id
    }
    base = new DatabaseSync(fichier)
    const expiree = await demander()
    base.prepare('UPDATE cessions SET echeance=0 WHERE id=?').run(expiree)
    assert.equal(
      (await appel('paiements', caisse, { ...paiement, cession: expiree }))
        .code,
      409,
    )
    assert.ok(
      (await appel('reservations', gagnant)).data.some((r) => r.id === numero),
    )
    assert.equal(await reglement(autre), undefined)
    const cession = await demander()
    assert.ok((await reglement(autre)).echeance > Date.now())
    assert.equal((await reglement(autre)).montant, null)
    assert.equal(
      (await appel('paiements', caisse, { ...paiement, cession })).code,
      200,
    )
    assert.equal(
      (await appel('paiements', caisse, { ...paiement, cession })).code,
      409,
    )
    assert.ok(
      (await appel('reservations', autre)).data.some(
        (r) => r.id === numero && r.cedee,
      ),
    )
    assert.ok(
      (await appel('avoirs', gagnant)).data.some(
        (r) => r.reservation === numero && r.montant === 12,
      ),
    )
    const recu = (await appel('paiements', autre)).data.find(
      (p) => p.reservation === numero,
    ).recu
    assert.match((await appel('recus/' + recu, autre)).data, /^%PDF/)
    assert.equal((await appel('recus/' + recu, gagnant)).code, 404)
    assert.equal(
      (await appel('reservations/' + numero + '/annuler', autre, {})).code,
      200,
    )
    assert.equal((await appel('devis', gagnant, demande)).code, 200)
    assert.equal((await appel('abonnements', a, { formule: 1 })).code, 200)
    assert.equal((await appel('devis', a, demande)).data.prix, 10.8)
    assert.equal((await appel('planning?jour=' + jour, suivi)).code, 200)
    assert.equal((await appel('statistiques', gerant)).data.salles, 5)
    assert.equal((await reglement(autre)).avoir, 'À traiter')
    assert.equal((await reglement(gagnant)).avoir, 'À traiter')
    assert.ok((await appel(recherche)).data.some(s => s.id === 1))
    assert.ok(!(await appel('planning?jour=' + jour, suivi)).data.some(r => r.id === numero))
    assert.equal((await appel('salles/1/activation', gerant, { active: false }, 'PUT')).code, 200)
    assert.equal((await appel('salles/1')).code, 404)
    assert.equal((await appel('devis', a, demande)).code, 404)
    assert.equal((await appel('gestion/salles', gerant)).data.find(s => s.id === 1).active, 0)
    assert.equal((await appel('salles/1/activation', gerant, { active: true }, 'PUT')).code, 200)
    const salleTest = {
      nom: 'Salle test', description: 'Salle de vérification', type: 'Bureau',
      capacite: 3, equipements: 'Écran', horaire: 15, journalier: 80,
      duree: 240, battement: 10, activites: ['Révision personnelle'],
    }
    assert.equal((await appel('salles', gerant, salleTest)).code, 200)
    const ajout = (await appel('salles')).data.find(s => s.nom === salleTest.nom)
    assert.equal((await appel('salles/' + ajout.id, gerant, { ...salleTest, horaire: 16 }, 'PUT')).code, 200)
    assert.equal((await appel('salles/' + ajout.id)).data.horaire, 16)
    assert.equal((await appel('formules', gerant, { nom: 'Essai', prix: 40, avantages: 'Remise', remise: 5 })).code, 200)
    assert.ok((await appel('formules', a)).data.some(f => f.nom === 'Essai'))
    const profilA = (await appel('profil', a)).data
    assert.equal((await appel('profil', a, { ...profilA, prenom: 'Lina test' }, 'PUT')).code, 200)
    assert.equal((await appel('profil', a)).data.prenom, 'Lina test')
    const note = (await appel('notifications', autre)).data.find(n => n.message.includes('annulée'))
    assert.equal((await appel('notifications/' + note.id, autre, {}, 'PUT')).code, 200)
    assert.ok((await appel('notifications', autre)).data.find(n => n.id === note.id).lue)
    base.prepare("UPDATE reservations SET jour='2020-01-15' WHERE id=2").run()
    assert.ok((await appel('planning?jour=2020-01-15', suivi)).data.some(r => r.id === 2))
    for (const statut of ['Absent', 'En retard', 'Présent'])
      assert.equal((await appel('presences', suivi, { reservation: 2, statut })).code, 200)
    assert.equal((await appel('presences', suivi)).data[0].statut, 'Présent')
    const inscrit = {
      nom: 'Test',
      prenom: 'Mineur',
      email: 'mineur@calma.local',
      naissance: jour.slice(0, 4) - 12 + '-01-01',
      categorie: 'Étudiant',
      motPasse: 'Calma2026!',
      confirmation: 'Calma2026!',
      role: 'gerant',
    }
    assert.equal((await appel('inscription', '', inscrit)).code, 201)
    assert.equal((await appel('inscription', '', inscrit)).code, 409)
    const enfant = await connexion('mineur'),
      profil = (await appel('profil', enfant)).data
    assert.equal(profil.role, 'client')
    assert.equal((await appel('devis', enfant, demande)).code, 403)
    assert.equal(
      (
        await appel('autorisation', enfant, {
          responsable: 'Parent Test',
          declaration: 'J’autorise cette réservation.',
        })
      ).code,
      200,
    )
    assert.equal(
      (await appel('autorisations/' + profil.id, gerant, {}, 'PUT')).code,
      200,
    )
    assert.equal((await appel('devis', enfant, demande)).code, 200)
    assert.equal((await appel('deconnexion', enfant, {})).code, 200)
    assert.equal((await appel('profil', enfant)).code, 401)
  } finally {
    base?.close()
    if (serveur.exitCode === null) {
      const fin = once(serveur, 'exit')
      serveur.kill()
      await fin
    }
    await rm(dossier, { recursive: true, force: true })
  }
})
