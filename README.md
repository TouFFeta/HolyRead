# HolyRead

<div align="center">

**Lire · Noter · Apprendre**

Un espace personnel de lecture et de révision conçu autour de vos documents PDF.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Tauri](https://img.shields.io/badge/Desktop-Tauri%202-24c8db?logo=tauri&logoColor=white)](https://tauri.app/)

</div>

---

## Présentation

**HolyRead** rassemble la lecture de PDF, l'organisation des connaissances et la révision dans une seule application. Le projet privilégie une expérience *local-first* : la bibliothèque, les notes, les marque-pages, les annotations et les fiches sont stockés localement dans le navigateur grâce à IndexedDB et Dexie.

L'application est construite avec React et TypeScript. Elle peut être utilisée comme application web progressive (PWA) et possède également une configuration de bureau basée sur Tauri 2.

## Fonctionnalités

- **Lecture PDF** — import de documents, rendu avec PDF.js, zoom, rotation, recherche dans le document et navigation par onglets.
- **Bibliothèque personnelle** — classement, recherche, tri, favoris et organisation des documents.
- **Notes et annotations** — prise de notes liée aux documents et aux pages.
- **Fiches de révision** — création et révision de cartes mémoire, avec un service de répétition espacée.
- **Suivi de lecture et d'étude** — historique, progression et statistiques d'activité.
- **Organisation** — collections, étiquettes et dossiers locaux pris en charge selon l'environnement.
- **Sauvegarde** — export et import des données personnelles.
- **Expérience personnalisable** — thème, préférences de lecture et raccourcis clavier.
- **Mode hors ligne** — fonctionnalités PWA et stockage local.
- **Application de bureau** — configuration Tauri 2 et génération d'un installateur Windows.

> Les capacités liées à l'accès aux dossiers locaux et certaines intégrations dépendent de l'environnement d'exécution (navigateur ou application Tauri).

## Technologies

| Domaine | Technologies |
|---|---|
| Interface | React 19, TypeScript |
| Développement et build | Vite 8 |
| Styles | Tailwind CSS 4 |
| Lecture PDF | PDF.js, pdf-lib |
| Stockage local | IndexedDB, Dexie |
| Application web progressive | vite-plugin-pwa, Workbox |
| Application de bureau | Tauri 2 |
| Tests | Vitest, Testing Library |

## Démarrage rapide

### Prérequis

- Node.js (version compatible avec Vite 8)
- npm ou Bun

### Installation

```bash
git clone https://github.com/TouFFeta/HolyRead.git
cd HolyRead
npm install
```

### Lancer en développement

```bash
npm run dev
```

L'application est ensuite disponible à l'adresse indiquée par Vite (le projet configure le port **3000**).

### Vérifier le projet

```bash
npm run lint
npm test
npm run build
```

### Prévisualiser la version de production

```bash
npm run preview
```

## Application de bureau (Tauri)

Le dépôt contient une configuration Tauri 2. Après avoir installé les prérequis système de Tauri pour votre plateforme :

```bash
npm run tauri:dev
```

Pour construire l'application de bureau :

```bash
npm run tauri:build
```

La configuration actuelle du bundle cible notamment un installateur Windows (NSIS).

## Configuration

Un fichier `.env.example` documente les variables d'environnement utilisées par certaines intégrations. Si une fonctionnalité IA nécessitant Gemini est activée, configurez votre propre clé dans un fichier local `.env.local` :

```env
GEMINI_API_KEY=votre_cle_api
```

**Ne publiez jamais vos clés API, jetons ou fichiers `.env.local` dans Git.** Le fichier `.gitignore` du projet exclut les fichiers d'environnement tout en conservant `.env.example`.

## Structure du projet

```text
src/
├── components/     # Navigation, boutons, fenêtres et composants partagés
├── database/       # Schéma et initialisation du stockage local
├── features/       # Écrans : accueil, bibliothèque, lecteur, notes, fiches…
├── hooks/          # Hooks applicatifs et PWA
├── services/       # PDF, stockage, sauvegarde, progression et outils
├── tests/          # Tests automatisés
└── types/          # Types TypeScript
src-tauri/          # Application de bureau Tauri
public/             # Icônes, ressources PWA et worker PDF
```

## Données et confidentialité

HolyRead utilise le stockage local du navigateur pour conserver les données de travail. Les données locales ne sont pas automatiquement synchronisées entre appareils. Pensez à effectuer des sauvegardes régulières depuis les fonctions prévues dans l'application.

## État du projet

Ce dépôt contient le code source de HolyRead. Les fonctionnalités et la compatibilité peuvent évoluer ; consultez les commits et les tests du dépôt pour suivre les changements.

## Licence

Aucune licence open source n'est déclarée pour le moment. Tous droits réservés à leurs détenteurs respectifs tant qu'une licence n'est pas ajoutée.
