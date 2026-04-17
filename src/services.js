const VILLES_AUTORISEES = ['Rimouski', 'Montreal'];

function validerClient(client) {
  if (!client.nom || client.nom.trim().length < 2) {
    throw new Error('Le nom doit contenir au moins 2 caracteres.');
  }
  if (!client.email || !client.email.includes('@')) {
    throw new Error('Le courriel doit etre valide.');
  }
  return {
    nom: client.nom.trim(),
    email: client.email.trim().toLowerCase()
  };
}

function validerTrajet(trajet) {
  if (!VILLES_AUTORISEES.includes(trajet.depart) || !VILLES_AUTORISEES.includes(trajet.arrivee)) {
    throw new Error('Le trajet doit etre entre Rimouski et Montreal.');
  }
  if (trajet.depart === trajet.arrivee) {
    throw new Error('La ville de depart doit etre differente de la ville arrivee.');
  }
  const places = Number(trajet.places);
  const prix = Number(trajet.prix);
  if (!trajet.date_depart || places <= 0 || prix <= 0) {
    throw new Error('La date, les places et le prix doivent etre valides.');
  }
  return {
    depart: trajet.depart,
    arrivee: trajet.arrivee,
    date_depart: trajet.date_depart.trim(),
    places,
    prix
  };
}

function validerAchatBillet(achat) {
  const clientId = Number(achat.client_id);
  const trajetId = Number(achat.trajet_id);
  if (!Number.isInteger(clientId) || clientId <= 0) {
    throw new Error('Le client choisi est invalide.');
  }
  if (!Number.isInteger(trajetId) || trajetId <= 0) {
    throw new Error('Le trajet choisi est invalide.');
  }
  return { client_id: clientId, trajet_id: trajetId };
}

module.exports = {
  validerClient,
  validerTrajet,
  validerAchatBillet
};
