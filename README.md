# Kiosque IT Express (DeskIT Express)

> Application web SPA haute vélocité pour comptoir d'accueil informatique physique (*IT Walk-up Counter*) — création, suivi et clôture de tickets ITSM avec mise à jour CMDB automatisée **en moins de 15 secondes**.

![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)

---

## Table des matières

- [À propos & Règle des 15 secondes](#-à-propos--règle-des-15-secondes)
- [Fonctionnalités principales](#-fonctionnalités-principales)
- [Stack technique](#-stack-technique)
- [Architecture du projet](#-architecture-du-projet)
- [Installation et démarrage rapide](#-installation-et-démarrage-rapide)
- [Scripts disponibles](#-scripts-disponibles)
- [Variables d'environnement](#-variables-denvironnement)
- [Utilisation, raccourcis clavier & accès](#-utilisation-raccourcis-clavier--accès)
- [Sécurité & résilience hors-ligne](#-sécurité--résilience-hors-ligne)
- [Documentation complémentaire & traçabilité](#-documentation-complémentaire--traçabilité)

---

## 🎯 À propos & Règle des 15 secondes

Dans un outil ITSM classique, qualifier un incident au guichet physique (rechercher le collaborateur, associer l'équipement, remplir les catégories, saisir une note et clôturer) prend généralement **90 à 180 secondes**.

**Kiosque IT Express** est conçu autour d'une contrainte stricte : **passer sous la barre des 15 secondes par intervention** sans saisie manuelle superflue :

1. **Identification instantanée (`O(1)`)** : passage du badge RFID/NFC sur le lecteur (émulation clavier HID) ou recherche rapide par nom, email ou numéro de série.
2. **Exécution en 1 clic (`1..8`)** : sélection d'une tuile modèle pré-qualifiée (câble/chargeur, reset MFA, échange PC, restitution, prêt, panne atelier).
3. **Automatisation CMDB en arrière-plan** : scan douchette du code-barres/NFC matériel si requis, mise à jour automatique du statut et du propriétaire dans la CMDB à la clôture.
4. **Auto-réinitialisation** : retour automatique à l'écran d'attente après **2 secondes** (ou immédiatement via `Espace`).

---

## ✨ Fonctionnalités principales

### Guichet Express & Ergonomie comptoir
- **Recherche universelle & lecteur de badge** (`UniversalSearch`) avec indexation mémoire `O(1)` (`UserDirectoryIndex`), import/synchronisation CSV et focus automatique pour douchette.
- **Tuiles modèles configurables** (`ExpressTemplatesGrid`) avec raccourcis clavier `1..8`, filtrage par guichet physique / VIP et chronomètre d'intervention temps réel.
- **Mode clair / sombre** persistant (`localStorage` + `@custom-variant dark` Tailwind v4) et retours sonores Web Audio activables/désactivables.
- **Multi-kiosques** : bascule instantanée entre plusieurs comptoirs physiques ou guichets VIP (`src/data/kiosks.ts`).

### Automatisation CMDB (Parc Informatique)
- Bloc **Impact CMDB** configurable par tuile (`Aucune`, `Attribution`, `Restitution`, `Échange standard`) et statuts cibles paramétrables.
- Modale dédiée (`ExpressCmdbModal`) affichant uniquement les champs nécessaires avec focus automatique sur les champs de scan (`Ancien` / `Nouveau` Asset Tag).
- Mise à jour de l'inventaire local et appel API CMDB lors de la clôture, avec indicateur visuel (`CMDB à jour` / `Erreur CMDB`) et tag de régularisation non bloquant en cas d'échec réseau.

### Connecteur ITSM Universel & Supervision
- Client REST multi-éditeurs compatible **ServiceNow**, **GLPI**, **Jira Service Management**, **EasyVista** et **BMC Remedy**, incluant un mode simulation hors-réseau (`src/utils/itsmClient.ts`).
- Console d'administration (`ItsmAdminModule`, `AdminTemplateManager`) protégée par PIN : configuration des endpoints, en-têtes HTTP, mappage JSON dynamique (Tickets & CMDB), test de flux entrant GET et inspecteur de logs.
- Vue **Statistiques API & File hors-ligne** (`ApiStatsView`) et suivi des **Tickets en cours / Atelier / Prêts de PC** (`TicketManagementView`) avec signature tactile sur canvas (`LoanerLaptopModal`) et export CSV sécurisé (`RecentTicketsDrawer`).

---

## 🛠 Stack technique

| Couche | Technologies |
| :--- | :--- |
| **Interface & UI** | React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Motion |
| **Build & Tooling** | Vite 8, `tsc` |
| **Persistance locale** | IndexedDB (`StorageService`) avec fallback `localStorage` & `sessionStorage` |
| **Intégration API** | Fetch API avec `AbortController` (timeouts) & file d'attente persistante hors-ligne |
| **Audio / Feedback** | Web Audio API (`src/utils/audio.ts`) |

---

## 📁 Architecture du projet

```text
.
├── index.html                          # Point d'entrée HTML, métadonnées SEO et polices
├── package.json                        # Dépendances et scripts npm
├── tsconfig.json                       # Configuration TypeScript
├── vite.config.ts                      # Configuration Vite & Tailwind CSS v4
├── metadata.json                       # Métadonnées applicatives
├── .env.example                        # Modèle des variables d'environnement
├── SPECIFICATIONS.md                   # Cahier des charges technique complet
├── COMMIT.md                           # Journal de traçabilité des commits
└── src/
    ├── main.tsx                        # Montage de l'application React
    ├── App.tsx                         # Orchestrateur principal (états, workflows, raccourcis)
    ├── index.css                       # Directives Tailwind v4 (@custom-variant dark) et styles globaux
    ├── components/
    │   ├── HeaderBar.tsx               # Barre supérieure (kiosques, navigation, thème, son, verrouillage)
    │   ├── KioskLockScreen.tsx         # Écran de verrouillage intégral (PIN / Badge maître)
    │   ├── UniversalSearch.tsx         # Recherche O(1), scan badge NFC & sync CSV
    │   ├── UserContextCard.tsx         # Fiche collaborateur, équipements & derniers tickets ITSM
    │   ├── ExpressTemplatesGrid.tsx    # Grille des actions rapides 1-Clic
    │   ├── TicketManagementView.tsx    # Suivi atelier, prêts en cours, impression fiche & résolution
    │   ├── AdminTemplateManager.tsx    # Gestion CRUD & réordonnancement des tuiles et kiosques
    │   ├── ItsmAdminModule.tsx         # Configuration API ITSM / CMDB, mapping JSON & logs
    │   ├── ApiStatsView.tsx            # Métriques d'appels API et file d'attente hors-ligne
    │   ├── RecentTicketsDrawer.tsx     # Tiroir journal des interventions & export CSV
    │   ├── FastToastNotification.tsx   # Toast de clôture ultra-rapide avec indicateur CMDB
    │   ├── KioskHelpModal.tsx          # Guide technicien et raccourcis clavier
    │   └── Modals/
    │       ├── AddNoteModal.tsx
    │       ├── AdminPinModal.tsx
    │       ├── CustomQuickTicketModal.tsx
    │       ├── DouchetteBarcodeModal.tsx
    │       ├── EditKioskModal.tsx
    │       ├── EditTemplateModal.tsx
    │       ├── ExpressCmdbModal.tsx
    │       ├── HardwareWorkshopModal.tsx
    │       ├── LoanerLaptopModal.tsx
    │       ├── ResolveTicketModal.tsx
    │       └── ReturnLoanerModal.tsx
    ├── data/
    │   ├── itsmDefaults.ts             # Préréglages éditeurs ITSM & mapping CMDB par défaut
    │   ├── kiosks.ts                   # Liste des guichets physiques et VIP par défaut
    │   └── mockData.ts                 # Jeu de données de démonstration (utilisateurs, prêts, tuiles)
    ├── services/
    │   └── storageService.ts           # Cache hybride IndexedDB / LocalStorage & file de synchro
    ├── types/
    │   ├── itsm.ts                     # Contrats TypeScript pour connecteur ITSM / CMDB / logs
    │   └── kiosk.ts                    # Types métier (User, Equipment, Ticket, ExpressTemplateItem)
    └── utils/
        ├── audio.ts                    # Effets sonores Web Audio (bips scan, confirmation)
        ├── itsmClient.ts               # Client HTTP ITSM/CMDB, simulation & retry sur reconnexion
        ├── itsmMapping.ts              # Résolution dynamique de chemins JSON (dot-notation)
        ├── security.ts                 # Assainissement XSS/CSV, validation PIN et UserDirectoryIndex
        ├── templateIcons.tsx           # Mapping icônes et palettes de couleurs des tuiles
        └── ticketHelpers.ts            # Fonctions pures (durées, portée kiosque, impact CMDB)
```

---

## 🚀 Installation et démarrage rapide

### Prérequis
- **Node.js** >= 18 (ou **Bun** >= 1.2)
- **npm** ou **bun**

### Étapes d'installation

```bash
# 1. Cloner le dépôt
git clone <url-du-depot>
cd <nom-du-dossier>

# 2. Installer les dépendances
npm install
# ou avec Bun : bun install

# 3. Configurer l'environnement (optionnel en mode local/simulation)
cp .env.example .env

# 4. Lancer le serveur de développement (port 3000)
npm run dev
```

L'application est accessible sur `http://localhost:3000`.

---

## 📜 Scripts disponibles

| Commande | Description |
| :--- | :--- |
| `npm run dev` | Démarre le serveur Vite en mode développement sur le port `3000` (`--host=0.0.0.0`). |
| `npm run build` | Génère le bundle de production optimisé dans `dist/`. |
| `npm run preview` | Prévisualise localement le build de production. |
| `npm run lint` | Vérifie la validité stricte du typage TypeScript (`tsc --noEmit`). |
| `npm run clean` | Supprime les artefacts générés (`dist/`, `server.js`). |

---

## ⚙️ Variables d'environnement

Définies dans `.env.example` (ne jamais commiter de secrets réels) :

| Variable | Description |
| :--- | :--- |
| `GEMINI_API_KEY` | Clé API optionnelle injectée côté serveur/plateforme si des fonctions Gemini sont activées. |
| `APP_URL` | URL publique de l'application (liens internes et redirections). |
| `DISABLE_HMR` | Désactive le Hot Module Replacement de Vite lorsque défini à `'true'`. |

> **Note :** Les endpoints et identifiants ITSM/CMDB se configurent directement depuis l'interface **Admin & API ITSM** de l'application.

---

## ⌨️ Utilisation, raccourcis clavier & accès

### Raccourcis clavier du comptoir

| Raccourci | Action |
| :--- | :--- |
| `F2` ou `/` | Place immédiatement le curseur dans la barre de recherche / scan de badge |
| `1` à `8` | Déclenche la tuile modèle correspondante dès qu'un collaborateur est sélectionné |
| `Entrée` | Valide le scan de badge ou sélectionne le premier résultat |
| `Échap` | Réinitialise le collaborateur actif ou ferme la fenêtre ouverte |
| `Espace` | Passe immédiatement à l'employé suivant sans attendre l'auto-reset de 2s |
| `Alt + L` | Verrouille instantanément le poste Kiosque |

### Accès par défaut (environnement de démonstration)
- **Code PIN Administrateur / Déverrouillage :** `8842`
- **Badge Maître Technicien (déverrouillage NFC) :** `BADGE-TECH-01`

---

## 🔒 Sécurité & résilience hors-ligne

- **Verrouillage intégral du DOM (`KioskLockScreen`)** : lorsque le kiosque est verrouillé, les composants contenant des données collaborateurs, tickets ou configurations API ne sont plus montés dans le DOM ; l'état de verrouillage persiste en `sessionStorage`.
- **Assainissement des entrées (`src/utils/security.ts`)** : nettoyage des scans NFC/code-barres, validation des imports CSV de badges, échappement HTML (`escapeHtml`) avant impression et protection anti-injection de formules CSV (`escapeCsvCell` + BOM UTF-8).
- **Continuité hors-ligne (`StorageService` & `itsmClient`)** : en cas de coupure réseau ou d'erreur HTTP/timeout, les requêtes ITSM/CMDB sont mises en file d'attente persistante dans `IndexedDB`/`localStorage` puis rejouées automatiquement dès le retour de l'événement navigateur `online`.

---

## 📚 Documentation complémentaire & traçabilité

- **[`SPECIFICATIONS.md`](./SPECIFICATIONS.md)** : cahier des charges technique complet et spécifications fonctionnelles détaillées.
- **[`COMMIT.md`](./COMMIT.md)** : historique structuré des évolutions et commits depuis la création du projet.

### Convention de contribution
1. Créer une branche dédiée depuis `main` (`feat/...`, `fix/...`, `refactor/...`).
2. Vérifier le typage et le build avant tout commit :
   ```bash
   npx tsc --noEmit --noUnusedLocals --noUnusedParameters && npm run build
   ```
3. Utiliser des messages de commit conventionnels (`feat:`, `fix:`, `refactor:`, `docs:`) et maintenir `COMMIT.md` à jour.
