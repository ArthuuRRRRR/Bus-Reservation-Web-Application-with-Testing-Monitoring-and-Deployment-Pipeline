pipeline {
  agent any
  environment {
    PROJECT_DIR = 'C:\\Users\\delha\\OneDrive\\Desktop\\Cours_UQAR\\Gestion de projet info\\projet_test_2'
  }

  stages {
    stage('Build') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'npm.cmd install'
        }
      }
    }

    stage('Tests unitaires') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'npm.cmd run test:unit'
        }
      }
    }

    stage('Tests integration') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'npm.cmd run test:integration'
        }
      }
    }

    stage('Couverture et audit npm') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'npm.cmd run quality'
        }
      }
    }

    stage('Analyse statique SonarQube') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'npm.cmd run sonar'
        }
      }
    }

    stage('Tests fonctionnels Selenium') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'npm.cmd run test:functional'
        }
      }
    }

    stage('Deploiement') {
      steps {
        dir(env.PROJECT_DIR) {
          bat 'puppet apply deploy.pp'
        }
      }
    }
  }
}
