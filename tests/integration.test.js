const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ouvrirBase } = require('../src/database');

function test(nom, fonction) {
  try {
    fonction();
    console.log(`OK - ${nom}`);
  } catch (erreur) {
    console.error(`ECHEC - ${nom}`);
    throw erreur;
  }
}

function baseTest() {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'bus-test-'));
  return ouvrirBase(path.join(dossier, 'test.sqlite'));
}

test('ajouterClient ecrit dans la base et listerDonnees le retrouve', () => {
  const depot = baseTest();
  const client = depot.ajouterClient({ nom: 'Bob', email: 'bob@example.com' });
  const donnees = depot.listerDonnees();
  assert.ok(donnees.clients.some(c => c.id === client.id));
  depot.fermer();
});

test('ajouterTrajet ecrit dans la base et conserve les places', () => {
  const depot = baseTest();
  const trajet = depot.ajouterTrajet({ depart: 'Rimouski', arrivee: 'Montreal', date_depart: '2026-05-01 08:00', places: 5, prix: 60 });
  assert.equal(trajet.places, 5);
  depot.fermer();
});

test('acheterBillet cree un billet et diminue les places', () => {
  const depot = baseTest();
  const client = depot.ajouterClient({ nom: 'Carla', email: 'carla@example.com' });
  const trajet = depot.ajouterTrajet({ depart: 'Rimouski', arrivee: 'Montreal', date_depart: '2026-05-01 08:00', places: 2, prix: 60 });
  const billet = depot.acheterBillet({ client_id: client.id, trajet_id: trajet.id });
  const donnees = depot.listerDonnees();
  assert.equal(billet.statut, 'ACHETE');
  assert.equal(donnees.trajets.find(t => t.id === trajet.id).places, 1);
  depot.fermer();
});

console.log('Tests integration termines.');
