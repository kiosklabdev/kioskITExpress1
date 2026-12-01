# Cahier des Charges Technique & Spécifications d'Architecture
## Application : Kiosque IT Express (DeskIT Express)
**Version :** 2.4.0  
**Statut :** Document de Référence d'Implémentation Exhaustif  
**Public cible :** Développeurs Full-Stack, Architectes Logiciels, Moteurs d'IA de génération de code

---

## 1. Vue d'Ensemble & Objectifs

### 1.1 Contexte Métier
Le **Kiosque IT Express** est une application web monopage (SPA) pour guichet/comptoir d'accueil informatique physique ("IT Walk-up Counter" / "Bar à Services IT"). 
En environnement d'entreprise, les techniciens support font face à un flux continu d'utilisateurs venant pour des incidents récurrents ou des demandes matérielles ponctuelles :
- Remplacement d'écran, de souris ou de clavier.
- Échange standard de PC portable (panne matérielle, casse).
- Attribution rapide de badge temporaire ou de câble/chargeur USB-C.
- Restitution d'équipement lors d'un départ ou d'un renouvellement.
- Déblocage de compte ou réinitialisation MFA/mot de passe.

### 1.2 La Règle d'Or des 15 Secondes
Dans les outils ITSM traditionnels (ServiceNow, Jira Service Management, EasyVista, GLPI), la qualification, le rattachement de l'utilisateur, la sélection de la catégorie, le renseignement du matériel et la clôture d'un ticket réclament entre 90 et 180 secondes et de multiples clics.
**Objectif opérationnel du Kiosque IT Express :**
> **Réduire le temps de prise en charge et de clôture d'un ticket récurrent sous la barre des 15 secondes réelles**, sans aucune saisie manuelle au clavier en dehors de la lecture optique (douchette code-barres / QR code) ou radiofréquence (lecteur NFC / RFID de badge employé et asset tag).

### 1.3 Principes Directeurs
1. **Zéro friction de saisie** : Remplissage en 1-clic via des tuiles modèles pré-qualifiées.
2. **Focus curseur automatique et permanent** : La douchette ou le lecteur NFC émulateur de clavier (HID keyboard wedge) écrit immédiatement dans le bon champ sans que le technicien n'ait besoin de cliquer sur l'écran.
3. **Résilience et continuité de service** : En cas de latence ou panne réseau/ITSM, le guichet ne s'arrête jamais. Les tickets et actions CMDB basculent en cache local `IndexedDB` avec mention *"À re-synchroniser"*.
4. **Impact CMDB automatisé en arrière-plan** : La clôture du ticket met à jour instantanément le cycle de vie du parc matériel (statut "Déployé" / "En stock" et propriétaire) sans formulaire CMDB distinct.

---

## 2. Architecture Technique & Structure des Fichiers

### 2.1 Stack Technique Recommandée
- **Frontend Core** : TypeScript + React 18+ (SPA sans rechargement de page).
- **Styling & UI Design** : Tailwind CSS (structure CSS moderne `@import "tailwindcss";`), Lucide Icons. Palette professionnelle typée "IT Operations" (ardoise/bleu cobalt, contrastes élevés pour écrans tactiles).
- **Moteur de Cache Local** : `IndexedDB` natif (via un wrapper `StorageService`) avec fallback transparent sur `localStorage`.
- **Réseau & Communication** : Fetch API avec contrôleurs de timeout (`AbortController`), retry automatique et queue persistante de déconnexion.
- **Sécurité & Isolation** : `sessionStorage` pour l'état de session d'authentification de poste, assainissement strict des entrées (sanitization regex anti-XSS et anti-injection).

### 2.2 Arborescence Recommandée du Projet
```text
kiosque-it-express/
├── index.html                     # Point d'entrée HTML, meta viewport, balises SEO
├── package.json                   # Dépendances (react, react-dom, lucide-react, etc.)
├── tsconfig.json                  # Configuration TypeScript stricte
├── vite.config.ts                 # Configuration du bundler Vite
└── src/
    ├── main.tsx                   # Montage React DOM
    ├── App.tsx                    # Orchestrateur central d'état et de workflow
    ├── index.css                  # Directives Tailwind et styles globaux
    │
    ├── types/
    │   └── index.ts               # Définitions TypeScript complètes (User, Ticket, Template, CMDB, etc.)
    │
    ├── services/
    │   ├── storageService.ts      # Gestionnaire IndexedDB/LocalStorage (Cache users, tickets, queue offline)
    │   └── itsmClient.ts          # Client API ITSM/CMDB, payload mapping et file d'attente
    │
    ├── utils/
    │   └── security.ts            # Sanitization des inputs, parser CSV et index de recherche O(1)
    │
    └── components/
        ├── HeaderBar.tsx          # Bandeau supérieur : Statut API, horloge, bouton verrouillage, tickets
        ├── KioskLockScreen.tsx    # Écran de verrouillage masquant le DOM (PIN / Badge Super-Tech)
        ├── UniversalSearch.tsx    # Barre de recherche utilisateur O(1) + lecteur badge NFC
        ├── ExpressTemplatesGrid.tsx # Grille de tuiles modèles rapides (1-clic)
        ├── RecentTicketsDrawer.tsx# Tiroir latéral rétractable de l'historique des tickets du jour
        ├── FastToastNotification.tsx # Notifications discrètes et non bloquantes
        │
        ├── Modals/
        │   ├── ExpressCmdbModal.tsx   # Modal de scan express douchette pour l'impact CMDB
        │   ├── QuickTicketModal.tsx   # Modal de création de ticket personnalisé (hors modèle)
        │   ├── EditTemplateModal.tsx  # Modal d'édition/création d'une tuile modèle
        │   └── TicketDetailModal.tsx  # Consultation et ré-émission des tickets
        │
        └── Admin/
            ├── ItsmAdminModule.tsx    # Configuration API ITSM & CMDB, endpoints, headers, mappage JSON
            └── BadgeSyncModal.tsx     # Synchronisation / Import CSV de l'annuaire des badges
```

---

## 3. Modèle de Données & Schémas TypeScript

### 3.1 Types Fondamentaux (`src/types/index.ts`)

```typescript
export type TicketPriority = 'Basse' | 'Normale' | 'Haute' | 'Urgente';
export type TicketStatus = 'Résolu (1-Click)' | 'En cours' | 'Transféré N2' | 'En attente tiers';

export type CmdbActionType = 'NONE' | 'ATTRIBUTION' | 'RESTITUTION' | 'ECHANGE_STANDARD';
export type CmdbAssetStatus = 'En service / Déployé' | 'En stock / Disponible' | 'À reconditionner' | 'Hors service / Au rebut';

export interface User {
  id: string;
  badgeCode: string;       // Identifiant NFC / Code-barres du badge employé (ex: "BADGE-9912")
  fullName: string;
  email: string;
  department: string;
  jobTitle?: string;
  vip: boolean;            // Statut VIP pour alerte visuelle prioritaire
  assetAssignedCount?: number;
}

export interface CmdbConfig {
  action: CmdbActionType;
  targetNewStatus: CmdbAssetStatus;
  targetOldStatus: CmdbAssetStatus;
  requireAssetScan: boolean;
}

export interface TicketTemplate {
  id: string;
  title: string;
  category: string;
  subcategory: string;
  resolutionTimeSeconds: number; // Temps moyen indicatif (ex: 10s, 30s)
  priority: TicketPriority;
  resolutionNotes: string;      // Note de résolution type pré-remplie
  cmdb: CmdbConfig;             // Configuration de l'impact parc informatique
  iconName: string;             // Nom de l'icône Lucide (Laptop, Monitor, Key, etc.)
  colorVariant: 'emerald' | 'blue' | 'amber' | 'purple' | 'rose' | 'slate';
}

export interface Ticket {
  id: string;
  ticketNumber: string;         // Numéro de référence (ex: "INC-2026-0041")
  createdAt: string;            // Format ISO UTC
  userId: string;
  userFullName: string;
  userDepartment: string;
  userBadgeCode: string;
  templateId?: string;
  category: string;
  subcategory: string;
  title: string;
  description: string;
  resolutionNotes: string;
  priority: TicketPriority;
  status: TicketStatus;
  technicianId: string;
  cmdbPayload?: {
    action: CmdbActionType;
    newAssetTag?: string;
    oldAssetTag?: string;
    syncStatus: 'SUCCESS' | 'ERROR_QUEUED' | 'PENDING' | 'NOT_APPLICABLE';
    errorMessage?: string;
  };
}

export interface ItsmApiConfig {
  baseUrl: string;
  apiKey: string;
  headers: Record<string, string>;
  ticketEndpoint: string;
  cmdbEndpoint: string;
  userEndpoint: string;
  timeoutMs: number;
  cmdbFieldMapping: {
    assetTagField: string;
    serialNumberField: string;
    statusField: string;
    ownerIdField: string;
    lastAuditDateField: string;
    resolutionTicketField: string;
  };
}
```

---

## 4. Spécifications Fonctionnelles Détaillées

### 4.1 Écran de Verrouillage (Lock Screen)
- **Objectif** : Sécuriser le poste du comptoir IT lorsque le technicien quitte le guichet, sans fermer l'onglet ni perdre le cache local.
- **Isolation DOM stricte** : Lorsque le mode verrouillé est actif, **aucun élément sensible** (noms d'utilisateurs, numéros de badges, données de tickets, formulaires admin) ne doit être présent dans l'arbre DOM affiché. L'application démonte le composant principal et rend uniquement `<KioskLockScreen />`.
- **Méthodes de Déverrouillage** :
  1. **Code PIN numérique à 4 ou 6 chiffres** (par défaut : `8842`), saisissable sur pavé virtuel tactile ou clavier physique.
  2. **Badge Maître Technicien (Scan NFC / Douchette)** : La lecture d'un badge technicien autorisé (ex: `BADGE-TECH-01`) déverrouille instantanément la session.
- **Raccourci Clavier** : `Alt + L` pour verrouiller instantanément le kiosque.
- **Persistance** : Sauvegarde de l'état dans `sessionStorage` (`kiosk_locked = "true"` ou `"false"`).

### 4.2 Module de Recherche Instantanée & Scan NFC (`UniversalSearch`)
- **Vitesse cible : Moins de 200 millisecondes.**
- **Index O(1) en mémoire locale** :
  - Dès l'initialisation, la classe `UserDirectoryIndex` construit une table de hachage `Map<string, User>` sur le `badgeCode` nettoyé.
  - Tout scan douchette ou lecture NFC se termine par la touche standard `[Enter]`. L'application intercepte cet événement, effectue la recherche en $O(1)$ dans la `Map` et sélectionne instantanément l'utilisateur sans aucune requête réseau.
- **Recherche plein texte par saisie de nom / département** :
  - Découpage par tokens textuels (ex: *"Jean DUP"* trouve *"Jean Dupont"*).
  - Normalisation insensible à la casse et suppression des accents/diacritiques.
- **Signalement VIP** : Affichage d'un badge distinctif et d'une alerte visuelle si l'utilisateur est identifié comme VIP/Direction.

### 4.3 Système de "Tuiles Modèles" Express (`ExpressTemplatesGrid`)
- **Présentation** : Grille ergonomique de 6 à 12 cartes grand format (optimisées pour les dalles tactiles 15" à 24" du comptoir).
- **Modèles standards prêts à l'emploi** :
  1. *Échange PC Portable* (CMDB: Échange standard - Statut Nouveau: Déployé, Ancien: En stock).
  2. *Attribution Écran / Dock* (CMDB: Attribution - Statut Nouveau: Déployé).
  3. *Restitution Matériel* (CMDB: Restitution - Statut Ancien: En stock/Reconditionnement).
  4. *Remplacement Souris / Clavier* (CMDB: Aucune).
  5. *Déblocage Compte / Mot de passe* (CMDB: Aucune).
  6. *Prêt Câble / Chargeur USB-C* (CMDB: Attribution temporaire).
- **Clôture en 1-Clic** :
  - Si la tuile ne nécessite pas de scan CMDB (`cmdb.action === 'NONE'`), le clic génère le ticket résolu, met à jour l'historique et réinitialise l'écran en moins d'une seconde.
  - Si la tuile nécessite un scan CMDB, la modale ultra-rapide `ExpressCmdbModal` s'ouvre avec focus automatique.

### 4.4 Automatisation & Impact CMDB à la Clôture (`ExpressCmdbModal`)
Selon l'action CMDB associée à la tuile :
1. **Attribution** : 
   - Affiche un champ unique : *« N° de série / Asset Tag NOUVEAU matériel »*.
   - Focus automatique au chargement pour la douchette.
   - Dès le scan valide ou clic sur *"Clôturer"*, la CMDB applique : `Statut = "En service / Déployé"` et `Propriétaire = ID_Demandeur`.
2. **Restitution** :
   - Affiche un champ unique : *« N° de série / Asset Tag ANCIEN matériel »*.
   - La CMDB applique : `Statut = "En stock"` et dissocie le propriétaire précédent (`Propriétaire = null`).
3. **Échange Standard** :
   - Affiche deux champs consécutifs optimisés :
     - Champ 1 : *« Ancien Asset Tag »* (restitué).
     - Champ 2 : *« Nouveau Asset Tag »* (remis au collaborateur).
   - Bascule automatique du curseur vers le Champ 2 dès que la douchette valide le Champ 1.
   - La CMDB archive l'ancien matériel en stock et affecte le nouveau au demandeur.
4. **Rattachement automatique au Ticket ITSM** :
   - Les Asset Tags et numéros de série scannés sont automatiquement concaténés dans le corps du ticket et dans la note de résolution :
     `[CMDB IMPACT] Ancien Asset: AST-0921 -> En stock | Nouveau Asset: AST-4482 -> Déployé pour Jean Dupont`.

### 4.5 Module d'Administration & Mappage ITSM (`ItsmAdminModule`)
- **Onglet Configuration API** :
  - URL racine du serveur ITSM (ex: `https://itsm.entreprise.lan/api/v2`).
  - Clé API Bearer Token ou Basic Auth.
  - Configuration des timeouts (1 à 15 secondes).
  - Bouton *"Tester la connectivité"* envoyant un `PING / healthcheck`.
- **Onglet Mappage JSON CMDB** :
  - Permet d'adapter les clés JSON envoyées par l'application au schéma propriétaire de l'outil ITSM de l'entreprise :
    ```json
    {
      "asset_tag_key": "u_asset_tag",
      "serial_number_key": "serial_number",
      "status_key": "install_status",
      "assigned_to_key": "assigned_to",
      "sync_date_key": "u_last_kiosk_sync"
    }
    ```
- **Onglet Synchronisation des Badges Employés** :
  - Import direct par fichier `.csv` ou `.txt` (délimiteur virgule, point-virgule ou tabulation).
  - Validation du schéma : `ID, Nom, Email, BadgeCode, Département, VIP`.
  - Aperçu avant validation, détection des doublons de badges et calcul du nombre d'enregistrements insérés.

---

## 5. Gestion de la Robustesse & Mode Hors-Ligne

### 5.1 Architecture de Cache Hybride (`storageService.ts`)
```text
           [Action Technicien : Clôture Ticket]
                           │
             ┌─────────────┴─────────────┐
             ▼                           ▼
    [Sauvegarde Locale]         [Appel API Réseau]
    IndexedDB / Storage             Fetch API
             │                           │
             │                   ┌───────┴───────┐
             │                   ▼               ▼
             │              [Succès 200]    [Erreur / Timeout]
             │                   │               │
             │                   ▼               ▼
             │            Marqueur: SUCCÈS  Marqueur: "À re-synchroniser"
             │                   │          Ajout dans file d'attente
             │                   │          (Offline Sync Queue)
             │                   │               │
             └───────────────────┼───────────────┘
                                 ▼
                     [UI : Clôture Instantanée]
                  (Temps total : < 15 secondes)
```

### 5.2 Stratégie de Résilience
- **Principe de Non-Blocage** : En aucun cas une erreur HTTP 500, une coupure WiFi ou un Asset Tag inconnu dans l'outil tiers ne doit bloquer la libération du comptoir.
- **File d'Attente Hors-Ligne (`Offline Queue`)** :
  - Stockée de façon persistante dans `IndexedDB` sous la table `offline_queue`.
  - Chaque entrée contient : `id`, `timestamp`, `endpoint`, `method`, `payload`, `attemptsCount`, `lastError`.
  - Un processus d'arrière-plan tente de dépiler la file dès que l'événement navigateur `window.addEventListener('online')` se déclenche ou lors du prochain ticket réussi.
- **Indicateur Visuel d'État** :
  - Bandeau supérieur avec voyant tricolore :
    - Vert fixe : *Connecté à l'ITSM*.
    - Orange clignotant : *Mode Dégradé / X tickets en attente de synchro*.
    - Rouge : *Hors-ligne (Stockage local actif)*.

---

## 6. Ergonomie Tactile & Séquence 15-Secondes

### 6.1 Chronogramme Typique d'une Intervention au Comptoir
| Seconde | Action Technicien | Action Système Kiosque |
| :---: | :--- | :--- |
| **0 s** | L'utilisateur pose son badge sur le lecteur NFC ou présente son badge à la douchette. | Le Kiosque intercepte le code via l'événement `keydown` / `[Enter]`. |
| **1 s** | - | L'utilisateur est identifié en mémoire ($O(1)$) : affichage du nom, photo/avatar et département. |
| **2 s** | Le technicien touche la tuile *"Échange PC Portable"*. | La modale CMDB s'ouvre avec le curseur immédiatement placé dans *"Ancien Asset"*. |
| **4 s** | Le technicien bipe l'étiquette de l'ancien PC portable. | Le champ 1 est rempli, le curseur bascule automatiquement sur le champ 2. |
| **6 s** | Le technicien bipe le nouveau PC portable pré-configuré sur l'étagère. | Les deux champs sont renseignés. |
| **7 s** | Le technicien appuie sur *"Clôturer & Enregistrer"* (ou valide automatiquement par le scan). | Le ticket est généré, stocké localement, envoyé en API en tâche de fond. |
| **8 s** | Remise du matériel en main propre. L'écran se réinitialise prêt pour le client suivant. | **Workflow terminé en 8 secondes réelles.** |

---

## 7. Directives de Sécurité & Nettoyage des Données

### 7.1 Sanitization des Entrées (`security.ts`)
Les lecteurs de code-barres et les saisies clavier doivent être épurés pour éviter toute injection dans l'ITSM ou dans le DOM :
- `sanitizeBadgeCode(raw)` : Ne conserve que les caractères alphanumériques et tirets `[a-zA-Z0-9_-]`. Supprime les espaces superflus et limite la chaîne à 64 caractères.
- `sanitizeAssetTag(raw)` : Force le format majuscule, supprime les caractères non conformes aux normes d'inventaire d'entreprise.
- `sanitizePinInput(raw)` : Ne conserve que les chiffres `[0-9]`, longueur contrainte entre 4 et 8 chiffres.

---

## 8. Critères d'Acceptation & Validation (Definition of Done)

1. **Test Chronomètre** : La réalisation d'un ticket complet avec attribution d'un écran doit s'exécuter en moins de 15 secondes sans clic superflu.
2. **Test Coupure Réseau** : En coupant la connexion (mode Avion / Déconnexion réseau) :
   - L'application permet toujours de scanner les badges connus.
   - Les tuiles modèles permettent de clôturer le ticket sans blocage.
   - Les tickets apparaissent dans le tiroir d'historique avec le badge *"À re-synchroniser"*.
   - Au retour du réseau, la file d'attente se vide automatiquement.
3. **Test Écran de Verrouillage** :
   - Le raccourci `Alt + L` masque instantanément toute l'interface.
   - L'inspection du DOM en mode verrouillé ne révèle aucun nom de collaborateur ni note de ticket.
   - La saisie du code PIN ou la lecture du badge technicien restaure exactement l'état de l'application.
4. **Test Mappage Personnalisé** : La modification des noms de champs JSON dans l'Administration modifie immédiatement la structure des payloads émis vers l'API CMDB.
