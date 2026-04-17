const assert = require('node:assert/strict');
const { validerClient, validerTrajet, validerAchatBillet } = require('../src/services');

function test(nom, fonction) {
  try {
    fonction();
    console.log(`OK - ${nom}`);
  } catch (erreur) {
    console.error(`ECHEC - ${nom}`);
    throw erreur;
  }
}

test('validerClient accepte un client correct', () => {
  assert.deepEqual(validerClient({ nom: ' Alice ', email: 'ALICE@EXAMPLE.COM ' }), {
    nom: 'Alice',
    email: 'alice@example.com'
  });
});

test('validerClient refuse un courriel invalide', () => {
  assert.throws(() => validerClient({ nom: 'A', email: 'pas-email' }), /nom/);
});

test('validerTrajet accepte Rimouski vers Montreal', () => {
  const trajet = validerTrajet({ depart: 'Rimouski', arrivee: 'Montreal', date_depart: '2026-04-22 09:00', places: 10, prix: 65 });
  assert.equal(trajet.places, 10);
});

test('validerTrajet refuse deux villes identiques', () => {
  assert.throws(() => validerTrajet({ depart: 'Rimouski', arrivee: 'Rimouski', date_depart: '2026-04-22', places: 10, prix: 65 }), /differente/);
});

test('validerAchatBillet accepte des identifiants valides', () => {
  assert.deepEqual(validerAchatBillet({ client_id: '1', trajet_id: '2' }), { client_id: 1, trajet_id: 2 });
});

test('validerAchatBillet refuse un client invalide', () => {
  assert.throws(() => validerAchatBillet({ client_id: 'abc', trajet_id: 2 }), /client/);
});

console.log('Tests unitaires termines.');
