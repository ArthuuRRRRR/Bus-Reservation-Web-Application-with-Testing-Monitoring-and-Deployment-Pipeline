CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS trajets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  depart TEXT NOT NULL,
  arrivee TEXT NOT NULL,
  date_depart TEXT NOT NULL,
  places INTEGER NOT NULL,
  prix REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS billets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL,
  trajet_id INTEGER NOT NULL,
  statut TEXT NOT NULL DEFAULT 'ACHETE',
  date_achat TEXT NOT NULL,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (trajet_id) REFERENCES trajets(id)
);

INSERT OR IGNORE INTO clients (id, nom, email)
VALUES (1, 'Arthur Delhaye', 'arthur@example.com');

INSERT OR IGNORE INTO trajets (id, depart, arrivee, date_depart, places, prix)
VALUES
  (1, 'Rimouski', 'Montreal', '2026-04-20 08:00', 20, 65.00),
  (2, 'Montreal', 'Rimouski', '2026-04-21 14:00', 18, 65.00);
