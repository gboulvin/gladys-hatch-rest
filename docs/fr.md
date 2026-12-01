# Hatch Rest

Pilotez vos veilleuses et machines à bruit blanc Hatch Rest depuis Gladys : lumière, couleur, sons, volume et batterie.

## Appareils pris en charge

Rest 2e génération et Rest+ 2e génération. Les autres produits Hatch (Rest Mini, Rest+ 1re génération, Restore, Rest Baby) ne sont pas encore pris en charge. La batterie n'existe que sur le Rest+.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Hatch Rest** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte Hatch (celui de l'application Hatch Baby). Enregistrez : l'intégration se connecte, trouve tous les Rest pris en charge du compte et affiche son état. Le bouton **Reconnecter et actualiser les appareils** relance la connexion (par exemple après l'ajout d'un Rest dans l'application Hatch).

Les Rest sont joints via le **cloud Hatch** : il n'y a pas de pilotage local, et Gladys comme le Rest ont besoin d'Internet. Un mot de passe erroné ou une limitation de débit côté Hatch s'affichent dans l'état de l'intégration, qui réessaie seule avec des délais croissants.

## Utilisation

Allez dans l'onglet **Découverte** et ajoutez vos Rest. Chacun fournit :

- **Lumière**, **Luminosité** et **Couleur** : la veilleuse ;
- **Son** (lecture ou arrêt) et **Volume** : la machine à bruit ;
- **Batterie** et **Charge** (Rest+ uniquement).

Les changements faits avec l'application Hatch ou sur le Rest apparaissent dans Gladys en quelques secondes.

## Scènes et tableaux de bord

Déclencheurs de scène :

- **Batterie faible** : un Rest+ est tombé à 20 % ou moins (variables : nom de l'appareil, niveau de batterie) ;
- **Connexion modifiée** : un Rest s'est connecté ou déconnecté (variables : nom de l'appareil, nouvel état).

Actions de scène :

- **Jouer un son** : choix du son (bruit blanc, océan, pluie, berceuses...) et volume facultatif ;
- **Régler la lumière** : une couleur en hexadécimal (par exemple `#FF8800`) et une luminosité, 0 éteint la lumière ;
- **Éteindre le son et la lumière**.

Widget de tableau de bord **Hatch Rest** : la connexion et le son en cours de chaque Rest, son volume et sa batterie, et un bouton pour l'éteindre.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-hatch-rest/issues). Cette intégration s'appuie sur le protocole Hatch non officiel documenté par le projet [ha_hatch](https://github.com/dahlb/ha_hatch) et n'est pas affiliée à Hatch.
