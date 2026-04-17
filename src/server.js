const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const client = require('prom-client');
const { ouvrirBase } = require('./database');
const { validerClient, validerTrajet, validerAchatBillet } = require('./services');

const PORT = Number(process.env.PORT || 3000);
const depot = ouvrirBase(process.env.DB_PATH);
const dossierLogs = path.join(__dirname, '..', 'logs');
const registre = new client.Registry();

client.collectDefaultMetrics({ register: registre });

const compteurRequetes = new client.Counter({
  name: 'reservation_bus_http_requests_total',
  help: 'Nombre total de requetes HTTP traitees par l application',
  labelNames: ['method', 'route', 'status_code'],
  registers: [registre]
});

const histogrammeDuree = new client.Histogram({
  name: 'reservation_bus_http_request_duration_seconds',
  help: 'Duree des requetes HTTP en secondes',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  registers: [registre]
});

function journaliserPerformance(req, statut, debut) {
  fs.mkdirSync(dossierLogs, { recursive: true });
  const duree = Date.now() - debut;
  const ligne = `${new Date().toISOString()} ${req.method} ${req.url} ${statut} ${duree}ms\n`;
  fs.appendFileSync(path.join(dossierLogs, 'apm.log'), ligne);
}

function envoyerJson(res, statut, donnees) {
  res.writeHead(statut, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(donnees));
}

function lireBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', morceau => { body += morceau; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('JSON invalide.'));
      }
    });
  });
}

function servirFichier(res, fichier) {
  const contenu = fs.readFileSync(fichier);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(contenu);
}

function normaliserRoute(url) {
  if (/^\/api\/billets\/\d+\/vendre$/.test(url)) {
    return '/api/billets/:id/vendre';
  }
  return url;
}

async function router(req, res) {
  const debut = Date.now();
  const finOriginale = res.end;
  res.end = function terminerAvecLog(...args) {
    const statut = String(res.statusCode || 200);
    const route = normaliserRoute(req.url);
    const dureeSecondes = (Date.now() - debut) / 1000;

    compteurRequetes.inc({
      method: req.method,
      route,
      status_code: statut
    });
    histogrammeDuree.observe({
      method: req.method,
      route,
      status_code: statut
    }, dureeSecondes);
    journaliserPerformance(req, statut, debut);
    return finOriginale.apply(res, args);
  };

  try {
    if (req.method === 'GET' && req.url === '/') {
      return servirFichier(res, path.join(__dirname, '..', 'public', 'index.html'));
    }

    if (req.method === 'GET' && req.url === '/metrics') {
      res.writeHead(200, { 'Content-Type': registre.contentType });
      res.end(await registre.metrics());
      return;
    }

    if (req.method === 'GET' && req.url === '/health') {
      return envoyerJson(res, 200, { statut: 'OK', application: 'Reservation bus' });
    }

    if (req.method === 'GET' && req.url === '/api/donnees') {
      return envoyerJson(res, 200, depot.listerDonnees());
    }

    if (req.method === 'POST' && req.url === '/api/clients') {
      const client = depot.ajouterClient(validerClient(await lireBody(req)));
      return envoyerJson(res, 201, client);
    }

    if (req.method === 'POST' && req.url === '/api/trajets') {
      const trajet = depot.ajouterTrajet(validerTrajet(await lireBody(req)));
      return envoyerJson(res, 201, trajet);
    }

    if (req.method === 'POST' && req.url === '/api/billets') {
      const billet = depot.acheterBillet(validerAchatBillet(await lireBody(req)));
      return envoyerJson(res, 201, billet);
    }

    const vendre = req.url.match(/^\/api\/billets\/(\d+)\/vendre$/);
    if (req.method === 'POST' && vendre) {
      const billet = depot.vendreBillet(vendre[1]);
      return envoyerJson(res, 200, billet);
    }

    envoyerJson(res, 404, { erreur: 'Page introuvable.' });
  } catch (erreur) {
    envoyerJson(res, 400, { erreur: erreur.message });
  }
}

const serveur = http.createServer(router);

if (require.main === module) {
  serveur.listen(PORT, () => {
    console.log(`Application disponible sur http://localhost:${PORT}`);
  });
}

module.exports = { serveur };
