# 🌿 Clôture & Cadastre — Saint-Rémy-de-Provence

Application web qui aide à **dimensionner et chiffrer un projet de clôture** à partir du plan cadastral officiel, en respectant le PLU de Saint-Rémy-de-Provence (13100).

## ✨ Fonctionnalités

- 🗺️ Recherche de parcelles par référence cadastrale (section + numéro), une ou plusieurs parcelles contiguës
- 🧩 Détection automatique des limites mitoyennes entre parcelles (exclues du métré)
- 📏 Calcul du périmètre, du linéaire à clôturer (ml) et de la surface (m²), côtés excluables d'un clic
- ⚖️ Vérification des règles du PLU (hauteur 1,80 m max, mur bahut, reculs canaux, pans coupés…)
- 🧱 Catalogue de 7 types de clôtures avec fourchettes de prix fourniture + pose
- 🔨 Guide de pose pas à pas et liste de matériel calculée au piquet près
- 🖨️ Export PDF de la feuille de métré + liste de courses (via impression navigateur)

## 🚀 Installation

Prérequis : [Node.js LTS](https://nodejs.org)

```bash
git clone https://github.com/VOTRE-PSEUDO/cloture-paca.git
cd cloture-paca
npm install
npm run dev
```

Puis ouvrir l'adresse affichée (généralement `http://localhost:5173`) dans le navigateur.

Pour produire la version publiable : `npm run build` (résultat dans le dossier `dist/`).

## 🗂️ Sources des données

- **Contours parcellaires** : Plan Cadastral Informatisé (DGFiP), diffusé via l'[API Carto](https://apicarto.ign.fr) de l'IGN — Licence Ouverte Etalab 2.0
- **Règles d'urbanisme** : règlement du PLU de Saint-Rémy-de-Provence en vigueur (déc. 2025), [mairie-saintremydeprovence.com](https://www.mairie-saintremydeprovence.com)

Ce projet n'est affilié ni à l'IGN, ni à la DGFiP, ni à la commune de Saint-Rémy-de-Provence.

## ⚠️ Avertissement

Les métrés, vérifications réglementaires, guides de pose, quantités et prix sont fournis **à titre strictement indicatif**. Ils ne constituent ni document d'arpentage, ni autorisation d'urbanisme, ni devis, ni notice technique. Les limites cadastrales ne valent pas bornage (seul un géomètre-expert fait foi). Avant tous travaux : déclaration préalable en mairie (Cerfa 13703) et DT-DICT sur reseaux-et-canalisations.gouv.fr.

## 📄 Licence

Distribué sous licence [MIT](LICENSE) — libre d'utilisation, de modification et de redistribution, avec conservation de la mention de copyright.
