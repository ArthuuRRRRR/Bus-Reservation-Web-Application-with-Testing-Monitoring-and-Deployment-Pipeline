const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const schemaPath = path.join(__dirname, '..', 'db', 'init.sql');

function ouvrirBase(dbPath = path.join(__dirname, '..', 'data', 'bus.sqlite')) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(fs.readFileSync(schemaPath, 'utf8'));
  return creerDepot(db);
}

function creerDepot(db) {
  return {
    fermer() {
      db.close();
    },

    listerDonnees() {
      return {
        clients: db.prepare('SELECT * FROM clients ORDER BY id DESC').all(),
        trajets: db.prepare('SELECT * FROM trajets ORDER BY date_depart ASC').all(),
        billets: db.prepare(`
          SELECT billets.id, clients.nom AS client, trajets.depart, trajets.arrivee,
                 trajets.date_depart, billets.statut, billets.date_achat
          FROM billets
          JOIN clients ON clients.id = billets.client_id
          JOIN trajets ON trajets.id = billets.trajet_id
          ORDER BY billets.id DESC
        `).all()
      };
    },

    ajouterClient(client) {
      const stmt = db.prepare('INSERT INTO clients (nom, email) VALUES (?, ?)');
      const resultat = stmt.run(client.nom, client.email);
      return db.prepare('SELECT * FROM clients WHERE id = ?').get(resultat.lastInsertRowid);
    },

    ajouterTrajet(trajet) {
      const stmt = db.prepare(`
        INSERT INTO trajets (depart, arrivee, date_depart, places, prix)
        VALUES (?, ?, ?, ?, ?)
      `);
      const resultat = stmt.run(trajet.depart, trajet.arrivee, trajet.date_depart, trajet.places, trajet.prix);
      return db.prepare('SELECT * FROM trajets WHERE id = ?').get(resultat.lastInsertRowid);
    },

    acheterBillet(achat) {
      const trajet = db.prepare('SELECT * FROM trajets WHERE id = ?').get(achat.trajet_id);
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(achat.client_id);
      if (!client) throw new Error('Client introuvable.');
      if (!trajet) throw new Error('Trajet introuvable.');
      if (trajet.places <= 0) throw new Error('Il ne reste plus de place.');

      db.exec('BEGIN');
      try {
        db.prepare('UPDATE trajets SET places = places - 1 WHERE id = ?').run(achat.trajet_id);
        const resultat = db.prepare(`
          INSERT INTO billets (client_id, trajet_id, statut, date_achat)
          VALUES (?, ?, 'ACHETE', datetime('now'))
        `).run(achat.client_id, achat.trajet_id);
        db.exec('COMMIT');
        return db.prepare('SELECT * FROM billets WHERE id = ?').get(resultat.lastInsertRowid);
      } catch (erreur) {
        db.exec('ROLLBACK');
        throw erreur;
      }
    },

    vendreBillet(id) {
      const billetId = Number(id);
      const billet = db.prepare('SELECT * FROM billets WHERE id = ?').get(billetId);
      if (!billet) throw new Error('Billet introuvable.');
      db.prepare("UPDATE billets SET statut = 'VENDU' WHERE id = ?").run(billetId);
      return db.prepare('SELECT * FROM billets WHERE id = ?').get(billetId);
    }
  };
}

module.exports = {
  ouvrirBase,
  creerDepot
};
