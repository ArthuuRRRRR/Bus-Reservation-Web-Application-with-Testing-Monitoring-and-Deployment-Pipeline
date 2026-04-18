# Reservation de bus Rimouski - Montreal

Mini projet Web pour le cours 8INF847.

## 2.1 Lancer le projet

```powershell
npm.cmd install
npm.cmd start
```

Ouvrir:

```text
http://localhost:3000
```

## 2.2 Tests

```powershell
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run test:functional
```

Note: le test Selenium demande Chrome et ChromeDriver.

## 2.5 Qualite et SonarQube

1. Demarrer SonarQube en local.

Dans le dossier `bin/windows-x86-64` de SonarQube:

```powershell
StartSonar.bat
```

2. Ouvrir:

```text
http://localhost:9000
```

3. Se connecter a SonarQube.

```text
admin / Rimouski2026!
```

4. Creer un token dans `My Account > Security`.

5. Dans le terminal du projet, definir:

```powershell
$env:SONAR_HOST_URL="http://localhost:9000"
$env:SONAR_TOKEN="votre_token_sonarqube"
```

6. Lancer:

```powershell
npm.cmd run quality
npm.cmd run sonar
```

La commande `npm.cmd run quality` regenere la couverture dans `reports/coverage/lcov.info`, utilisee par SonarQube.
L'audit npm reste affiche, mais il ne bloque pas le pipeline avant l'etape SonarQube.

Si `npm.cmd run sonar` ne marche pas, verifier que `http://localhost:9000` repond dans le navigateur.

## 2.6 Pipeline CI/CD et deploiement

Le pipeline Jenkins orchestre les etapes suivantes:

- build
- tests unitaires
- tests d integration
- analyse statique et couverture
- tests fonctionnels
- deploiement automatise

Le deploiement automatise est realise avec Puppet en local sur la machine Jenkins.
Le manifeste `deploy.pp` deploie l application dans un environnement simulant la production dans `C:\deploy\reservation-bus`.

### Installation de Puppet

Installer `puppet-agent-x64-latest.msi`, puis verifier:

```powershell
puppet --version
```

### Test manuel du deploiement

Depuis le dossier du projet:

```powershell
puppet apply .\deploy.pp
```

Le manifeste:

- cree `C:\deploy\reservation-bus`
- copie `src`, `public`, `db`, `package.json` et `package-lock.json`
- installe les dependances Node.js de production
- cree les dossiers `data` et `logs`
- demarre l application deployee sur `http://localhost:3100`

### Etape Jenkins

Le stage de deploiement execute:

```groovy
stage('Deploiement') {
  steps {
    dir(env.PROJECT_DIR) {
      bat 'puppet apply deploy.pp'
    }
  }
}
```

& "C:\Program Files\Java\jdk-21.0.10\bin\java.exe" -version
& "C:\Program Files\Java\jdk-21.0.10\bin\java.exe" -jar "C:\Program Files\Jenkins\jenkins.war"


cd "C:\chemin\vers\jenkins"
java -jar .\jenkins.war

http://localhost:8080

## 2.7 Integration de la surveillance (APM)

La surveillance de l'application est realisee avec Prometheus en local, sans abonnement.
L'application expose ses metriques sur `http://localhost:3000/metrics` a l'aide du package `prom-client`.

### Installation cote application

Dans le dossier du projet:

```powershell
npm.cmd install
npm.cmd install prom-client
```

La route `/metrics` est integree dans le serveur Node.js et expose:

- le nombre total de requetes HTTP
- la duree des requetes HTTP
- les metriques par defaut du processus Node.js (memoire, CPU, event loop, etc.)

### Demarrage de l'application

```powershell
npm.cmd start
```

Ouvrir:

```text
http://localhost:3000
http://localhost:3000/health
http://localhost:3000/metrics
```

### Installation et lancement de Prometheus

1. Telecharger Prometheus pour Windows.
2. Decompresser l'archive dans un dossier local, par exemple `outils\prometheus-3.11.2.windows-amd64`.
3. Modifier le fichier `prometheus.yml`.

Exemple de configuration utilisee:

```yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

alerting:
  alertmanagers:
    - static_configs:
        - targets: []

rule_files: []

scrape_configs:
  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']

  - job_name: 'reservation-bus-app'
    static_configs:
      - targets: ['localhost:3000']
```

Dans le dossier de Prometheus:

```powershell
.\prometheus.exe --config.file=prometheus.yml
```

Ouvrir:

```text
http://localhost:9090
```

### Verification de la supervision

Dans Prometheus:

1. Aller dans `Status > Target health`.
2. Verifier que les cibles `prometheus` et `reservation-bus-app` sont en etat `UP`.
3. Verifier que `http://localhost:3000/metrics` retourne bien les metriques.

### Requetes utiles dans Prometheus

Dans l'onglet `Query`, lancer les requetes suivantes puis passer en vue `Graph`:

Nombre total de requetes HTTP:

```promql
reservation_bus_http_requests_total
```

Taux de requetes:

```promql
rate(reservation_bus_http_requests_total[1m])
```

Temps de reponse moyen:

```promql
rate(reservation_bus_http_request_duration_seconds_sum[1m]) / rate(reservation_bus_http_request_duration_seconds_count[1m])
```

Memoire du processus Node.js:

```promql
process_resident_memory_bytes
```

CPU du processus Node.js:

```promql
process_cpu_seconds_total
```

### Captures d'ecran a inclure dans le rapport

- la page `Status > Target health` avec les deux cibles en `UP`
- l'endpoint `http://localhost:3000/metrics`
- un ou plusieurs graphes Prometheus montrant les requetes, le temps de reponse et la memoire

### Analyse breve possible pour le rapport

La surveillance en temps reel a ete integree avec Prometheus. L'application expose un endpoint `/metrics` collecte par Prometheus toutes les 15 secondes. Les captures montrent que les cibles `prometheus` et `reservation-bus-app` sont disponibles (`UP`). Les metriques observees permettent de suivre le volume de requetes, le temps de reponse moyen ainsi que la consommation memoire du processus Node.js. Pendant les tests manuels, le trafic augmente normalement et le temps de reponse reste globalement stable, ce qui indique un comportement sain de l'application.
