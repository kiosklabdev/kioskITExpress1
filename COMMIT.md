# Journal de Commit Initial — Kiosque IT Express (DeskIT Express)

- **Auteur (`user.name`) :** `Kiosk-lab`
- **Email (`user.email`) :** *(aucun)*
- **Branche :** `main`
- **Date :** `2026-12-01`
- **Message de commit :** `feat: initial baseline and full refactoring of Kiosque IT Express`

---

## Traçabilité complète des évolutions depuis l'origine

### 1. Socle Guichet Express (< 15 secondes) & Gestion multi-kiosques
- Interface d'accueil comptoir IT optimisée clavier / douchette / tactile (`src/App.tsx`, `src/components/HeaderBar.tsx`).
- Recherche instantanée `O(1)` des collaborateurs par badge RFID/NFC, nom, prénom, email, service ou asset tag (`src/components/UniversalSearch.tsx`, `src/utils/security.ts` via `UserDirectoryIndex`).
- Fiche contexte utilisateur avec matériel rattaché et 3 derniers tickets ITSM (`src/components/UserContextCard.tsx`).
- Grille de tuiles modèles 1-Clic avec raccourcis clavier `1..9` (`src/components/ExpressTemplatesGrid.tsx`, `src/utils/templateIcons.tsx`).
- Chronomètre d'intervention temps réel et toast de confirmation avec auto-réinitialisation en 2 secondes (`src/components/FastToastNotification.tsx`, `src/components/KioskHelpModal.tsx`).
- Sélecteur et gestion dynamique de plusieurs kiosques physiques et VIP (`src/data/kiosks.ts`, `src/components/Modals/EditKioskModal.tsx`).

### 2. Suivi Atelier, Prêts de PC & Journal des interventions
- Vue dédiée aux tickets en cours, réparations atelier et prêts actifs (`src/components/TicketManagementView.tsx`).
- Modales d'opérations rapides : scan douchette périphérique (`DouchetteBarcodeModal.tsx`), prise en charge panne atelier (`HardwareWorkshopModal.tsx`), prêt PC avec signature tactile sur canvas (`LoanerLaptopModal.tsx`), retour de prêt (`ReturnLoanerModal.tsx`), ajout de note (`AddNoteModal.tsx`), ticket personnalisé (`CustomQuickTicketModal.tsx`) et résolution (`ResolveTicketModal.tsx`).
- Tiroir journal des interventions avec filtrage et export CSV (`src/components/RecentTicketsDrawer.tsx`).

### 3. Intégration API ITSM Universelle, Mapping JSON & Statistiques
- Connecteur REST universel multi-éditeurs (ServiceNow, GLPI, Jira Service Management, EasyVista, BMC Remedy) avec mode simulation hors-réseau (`src/utils/itsmClient.ts`, `src/utils/itsmMapping.ts`, `src/data/itsmDefaults.ts`, `src/types/itsm.ts`).
- Console d'administration sécurisée par code PIN (`src/components/Modals/AdminPinModal.tsx`, `src/components/AdminTemplateManager.tsx`, `src/components/Modals/EditTemplateModal.tsx`).
- Module de configuration API, mappage dynamique des champs Ticket & CMDB, routage par tuile, test flux entrant GET et inspecteur de logs (`src/components/ItsmAdminModule.tsx`).
- Tableau de bord statistiques API, latence par méthode HTTP et gestion de la file hors-ligne (`src/components/ApiStatsView.tsx`).

### 4. Automatisation CMDB (Inventaire du Parc) en 1-Clic
- Configuration du bloc **Impact CMDB** par tuile modèle (`Aucune`, `Attribution`, `Restitution`, `Échange standard`) et des statuts cibles nouveau/ancien matériel (`src/types/kiosk.ts`, `EditTemplateModal.tsx`).
- Mappage des objets Équipement / CMDB dans l'administration ITSM (`ItsmAdminModule.tsx`, `itsmDefaults.ts`).
- Modale ultra-rapide `ExpressCmdbModal.tsx` avec focus automatique pour douchette/NFC, rattachement automatique des tags au ticket, mise à jour CMDB à la clôture, indicateur visuel vert/rouge (`CMDB à jour` / `Erreur CMDB`) et marquage non bloquant `À régulariser CMDB` en cas d'échec.

### 5. Résilience Hors-Ligne (IndexedDB), Verrouillage RGPD & Cahier des Charges
- Service hybride `IndexedDB` + `LocalStorage` pour la persistance des tickets, de l'annuaire badges/utilisateurs et de la file d'attente `À re-synchroniser` (`src/services/storageService.ts`).
- Import/synchronisation CSV de l'annuaire des badges avec validation et nettoyage (`parseAndValidateBadgesCsv` dans `src/utils/security.ts`).
- Écran de verrouillage intégral masquant 100 % du DOM sensible avec raccourci `Alt+L`, code PIN ou badge maître (`src/components/KioskLockScreen.tsx`).
- Rédaction du cahier des charges technique complet (`SPECIFICATIONS.md`).

### 6. Audit Architectural, Refactoring & Durcissement Sécurité
- Extraction de fonctions pures testables dans `src/utils/ticketHelpers.ts` (`calculateInterventionDuration`, `matchesKioskScope`, `reorderTemplatesWithShortcuts`, `applyCmdbInventoryImpact`).
- Correction du réordonnancement des tuiles modèles (`AdminTemplateManager.tsx`) et persistance de l'impact CMDB dans l'annuaire local (`App.tsx`).
- Centralisation des appels HTTP (`executeHttpJson`, `buildEndpointUrl`, `persistQueue`) avec timeout `AbortController` unifié et reprise automatique sur événement `online` (`src/utils/itsmClient.ts`).
- Persistance de l'état de verrouillage en `sessionStorage` (`App.tsx`), suppression de la porte dérobée `'UNLOCK'` (`KioskLockScreen.tsx`), protection XSS sur impression HTML (`escapeHtml` dans `TicketManagementView.tsx`), protection anti-injection de formules CSV (`escapeCsvCell` + BOM UTF-8 dans `RecentTicketsDrawer.tsx`) et suppression du code mort/imports inutilisés sur l'ensemble du projet.

---

## Commits suivants

### `2026-12-01` — `refactor(ui): remove waiting collaborator placeholder card on kiosk home`
- **Auteur (`user.name`) :** `Kiosk-lab` *(sans `user.email`)*
- Suppression du bloc d'attente `"En attente d'un collaborateur au guichet"` affiché entre la barre de recherche/scan de badge et la grille des tuiles modèles lorsque aucun collaborateur n'est sélectionné (`src/App.tsx`).
- Nettoyage des icônes `Lucide` devenues inutilisées (`UserPlus`, `ArrowDown`) pour conserver un typage strict sans imports morts.

### `2026-12-01` — `fix(ui): enable Tailwind v4 class-based dark mode toggle`
- **Auteur (`user.name`) :** `Kiosk-lab` *(sans `user.email`)*
- Ajout de la directive `@custom-variant dark (&:where(.dark, .dark *));` dans `src/index.css` afin que les classes `dark:*` de Tailwind CSS v4 réagissent au basculement de la classe `.dark` sur `<html>`.
- Synchronisation de `color-scheme` (`light` / `dark`) pour adapter également les contrôles natifs et barres de défilement au thème actif.

### `2026-12-01` — `docs(readme): add comprehensive README.md following best practices`
- **Auteur (`user.name`) :** `Kiosk-lab` *(sans `user.email`)*
- Création du fichier `README.md` complet à la racine du projet : présentation du workflow < 15s, fonctionnalités, stack technique, arborescence exacte du code source, guide d'installation, scripts npm, variables d'environnement, raccourcis clavier, accès de démo, sécurité RGPD/hors-ligne et convention de contribution.

### `2026-12-02` — `chore(deps): remove unused Gemini API dependency and env configuration`
- **Auteur (`user.name`) :** `Kiosk-lab` *(sans `user.email`)*
- Suppression de la dépendance inutilisée `@google/genai` dans `package.json` et régénération du fichier de verrouillage `bun.lock` pour un fonctionnement 100 % local sans clé API.
- Nettoyage de `GEMINI_API_KEY` dans `.env.example` et dans la documentation `README.md`.




