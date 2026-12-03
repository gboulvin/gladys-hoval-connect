# Hoval Connect

Pilotez vos chaudières et pompes à chaleur Hoval via le cloud Hoval Connect.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Hoval Connect** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte Hoval Connect (celui de l'application mobile). **Tester la connexion** les vérifie. L'intervalle de rafraîchissement est de 15 minutes par défaut et ne peut pas être plus court : Hoval le demande.

L'intégration n'utilise que le cloud Hoval (pas de connexion locale). Elle parle au même service que l'application mobile, qui n'est pas une API publique officielle : Hoval peut la modifier.

## Utilisation

Lancez une recherche dans l'onglet Découverte : chaque circuit de vos installations devient un appareil.

- **Circuit de chauffage (HK)** : températures de pièce et de départ (mesurées et consignes).
- **Eau chaude (WW)** : température et consigne.
- **Chaudière / PAC (BL)** : températures de chaudière, de consigne et de retour.
- **Ballon tampon (PS)** : température.
- **Ventilation HomeVent (HV)** : températures extérieure et d'extraction, humidité.

Les circuits de chauffage, d'eau chaude et de ventilation ont aussi un interrupteur **Fonctionnement** : activé = marche (programme horaire `week1`), désactivé = veille.

## Scènes et tableaux de bord

**Déclencheurs**

- _Défaut Hoval signalé_ : un nouveau défaut apparaît sur une installation (variables : installation, description, code, type).
- _Programme d'un circuit changé_ : un circuit a changé de programme (variables : circuit, nouveau et ancien programme).

**Actions**

- _Mettre un circuit en marche ou en veille_, _Définir une température temporaire_ (°C, de 0,5 à 24 heures ou jusqu'à la fin de la phase), _Annuler la température temporaire_, _Actualiser les données Hoval_.

**Widget** _Installation Hoval_ : températures en direct, connexion au cloud, défauts actifs et bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-hoval-connect/issues).
