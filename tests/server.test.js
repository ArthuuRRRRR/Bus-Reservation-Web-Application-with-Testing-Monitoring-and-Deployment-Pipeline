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
  } finally {
    await fermerServeur(serveur);
  }

  console.log('Tests serveur termines.');
}

main().catch((erreur) => {
  console.error(erreur);
  process.exitCode = 1;
});
