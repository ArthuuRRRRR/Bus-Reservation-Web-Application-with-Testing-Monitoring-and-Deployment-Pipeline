const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

async function test(nom, fonction) {
  try {
    await fonction();
    console.log(`OK - ${nom}`);
  } catch (erreur) {
    console.error(`ECHEC - ${nom}`);
    throw erreur;
  }
}

function creerEnvironnementTest() {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'bus-server-test-'));
  process.env.DB_PATH = path.join(dossier, 'test.sqlite');
  process.env.PORT = '0';
}

function requete(port, method, url, body) {
  return new Promise((resolve, reject) => {
    const donnees = body === undefined ? undefined : body;
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: url,
      method,
      headers: donnees === undefined ? {} : {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(donnees)
      }
    }, (res) => {
      let contenu = '';
      res.on('data', (morceau) => { contenu += morceau; });
      res.on('end', () => resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        body: contenu
      }));
    });
    req.on('error', reject);
    if (donnees !== undefined) {
      req.write(donnees);
    }
    req.end();
  });
}

async function demarrerServeur() {
  creerEnvironnementTest();
  const { serveur } = require('../src/server');
  await new Promise((resolve) => serveur.listen(0, resolve));
  return serveur;
}

async function fermerServeur(serveur) {
  await new Promise((resolve, reject) => {
    serveur.close((erreur) => erreur ? reject(erreur) : resolve());
  });
}

async function main() {
  const serveur = await demarrerServeur();
  try {
    const port = serveur.address().port;

    await test('GET /health retourne un statut sain en JSON', async () => {
      const reponse = await requete(port, 'GET', '/health');
      assert.equal(reponse.statusCode, 200);
      assert.match(reponse.headers['content-type'], /application\/json/);
      assert.deepEqual(JSON.parse(reponse.body), {
        statut: 'OK',
        application: 'Reservation bus'
      });
    });

    await test('POST /api/clients refuse un JSON invalide', async () => {
      const reponse = await requete(port, 'POST', '/api/clients', '{invalide');
      assert.equal(reponse.statusCode, 400);
      assert.deepEqual(JSON.parse(reponse.body), { erreur: 'JSON invalide.' });
    });

    await test('GET / retourne la page HTML de l application', async () => {
      const reponse = await requete(port, 'GET', '/');
      assert.equal(reponse.statusCode, 200);
      assert.match(reponse.headers['content-type'], /text\/html/);
      assert.match(reponse.body, /Reservation de bus Rimouski - Montreal/);
    });

    await test('GET /api/donnees retourne les listes metier', async () => {
      const reponse = await requete(port, 'GET', '/api/donnees');
      assert.equal(reponse.statusCode, 200);
      assert.match(reponse.headers['content-type'], /application\/json/);
      const donnees = JSON.parse(reponse.body);
      assert.ok(Array.isArray(donnees.clients));
      assert.ok(Array.isArray(donnees.trajets));
      assert.ok(Array.isArray(donnees.billets));
      assert.ok(donnees.clients.some(client => client.email === 'arthur@example.com'));
      assert.ok(donnees.trajets.some(trajet => trajet.depart === 'Rimouski' && trajet.arrivee === 'Montreal'));
    });

    await test('GET /metrics expose les metriques Prometheus', async () => {
      const reponse = await requete(port, 'GET', '/metrics');
      assert.equal(reponse.statusCode, 200);
      assert.match(reponse.headers['content-type'], /text\/plain/);
      assert.match(reponse.body, /reservation_bus_http_requests_total/);
      assert.match(reponse.body, /process_cpu_seconds_total/);
    });

    await test('POST /api/trajets cree un trajet valide', async () => {
      const reponse = await requete(port, 'POST', '/api/trajets', JSON.stringify({
        depart: 'Rimouski',
        arrivee: 'Montreal',
        date_depart: '2026-05-01 08:00',
        places: 5,
        prix: 60
      }));
      assert.equal(reponse.statusCode, 201);
      const trajet = JSON.parse(reponse.body);
      assert.equal(trajet.depart, 'Rimouski');
      assert.equal(trajet.arrivee, 'Montreal');
      assert.equal(trajet.places, 5);
      assert.equal(trajet.prix, 60);
    });

    await test('POST /api/trajets refuse un trajet invalide', async () => {
      const reponse = await requete(port, 'POST', '/api/trajets', JSON.stringify({
        depart: 'Rimouski',
        arrivee: 'Rimouski',
        date_depart: '2026-05-01 08:00',
        places: 5,
        prix: 60
      }));
      assert.equal(reponse.statusCode, 400);
      assert.deepEqual(JSON.parse(reponse.body), {
        erreur: 'La ville de depart doit etre differente de la ville arrivee.'
      });
    });

    await test('POST /api/billets cree puis vend un billet', async () => {
      const clientReponse = await requete(port, 'POST', '/api/clients', JSON.stringify({
        nom: 'Bob',
        email: 'bob@example.com'
      }));
      assert.equal(clientReponse.statusCode, 201);
      const client = JSON.parse(clientReponse.body);

      const trajetReponse = await requete(port, 'POST', '/api/trajets', JSON.stringify({
        depart: 'Montreal',
        arrivee: 'Rimouski',
        date_depart: '2026-05-02 09:30',
        places: 2,
        prix: 75
      }));
      assert.equal(trajetReponse.statusCode, 201);
      const trajet = JSON.parse(trajetReponse.body);

      const achatReponse = await requete(port, 'POST', '/api/billets', JSON.stringify({
        client_id: client.id,
        trajet_id: trajet.id
      }));
      assert.equal(achatReponse.statusCode, 201);
      const billet = JSON.parse(achatReponse.body);
      assert.equal(billet.statut, 'ACHETE');

      const venteReponse = await requete(port, 'POST', `/api/billets/${billet.id}/vendre`);
      assert.equal(venteReponse.statusCode, 200);
      const billetVendu = JSON.parse(venteReponse.body);
      assert.equal(billetVendu.id, billet.id);
      assert.equal(billetVendu.statut, 'VENDU');
    });

    await test('POST /api/billets refuse un achat avec identifiants invalides', async () => {
      const reponse = await requete(port, 'POST', '/api/billets', JSON.stringify({
        client_id: 'abc',
        trajet_id: 1
      }));
      assert.equal(reponse.statusCode, 400);
      assert.deepEqual(JSON.parse(reponse.body), {
        erreur: 'Le client choisi est invalide.'
      });
    });

    await test('POST /api/billets refuse un trajet introuvable', async () => {
      const clientReponse = await requete(port, 'POST', '/api/clients', JSON.stringify({
        nom: 'Alice',
        email: 'alice@example.com'
      }));
      assert.equal(clientReponse.statusCode, 201);
      const client = JSON.parse(clientReponse.body);

      const reponse = await requete(port, 'POST', '/api/billets', JSON.stringify({
        client_id: client.id,
        trajet_id: 9999
      }));
      assert.equal(reponse.statusCode, 400);
      assert.deepEqual(JSON.parse(reponse.body), { erreur: 'Trajet introuvable.' });
    });

    await test('POST /api/billets/:id/vendre refuse un billet introuvable', async () => {
      const reponse = await requete(port, 'POST', '/api/billets/9999/vendre');
      assert.equal(reponse.statusCode, 400);
      assert.deepEqual(JSON.parse(reponse.body), { erreur: 'Billet introuvable.' });
    });

    await test('route inconnue retourne 404', async () => {
      const reponse = await requete(port, 'GET', '/inconnue');
      assert.equal(reponse.statusCode, 404);
      assert.deepEqual(JSON.parse(reponse.body), { erreur: 'Page introuvable.' });
    });
  } finally {
    await fermerServeur(serveur);
  }

  console.log('Tests serveur termines.');
}

main().catch((erreur) => {
  console.error(erreur);
  process.exitCode = 1;
});
