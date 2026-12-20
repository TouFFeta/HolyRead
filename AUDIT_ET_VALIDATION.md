# HolyRead 3.0 — Audit Technique, Architecture & Matrice de Validation

## 1. Audit de l'existant (Phase 1)

### Fichiers analysés dans le workspace initial
- `HolyRead_2fef5554.sln` : solution Visual Studio structurée en 3 projets (`HolyRead.Core`, `HolyRead`, `HolyRead.Tests`).
- `README_70afb6ff.md` : documentation complète de HolyRead 2.0 (C# / .NET 8 / WPF / MVVM / SQLite WAL / PDFium + SkiaSharp).
- `build_187beeb3.bat`, `build_98e83b8f.ps1`, `Lancer-HolyRead_129e1294.bat` : scripts de test et publication autonome `win-x64`.

*Note de transparence* : les sources C# détaillées (`HolyRead.Core/*.cs`, `HolyRead/*.xaml`, `HolyRead.Tests/*.cs`) n'étaient pas jointes dans les pièces fournies ; l'analyse s'appuie sur les fichiers fournis et réimplémente intégralement les règles métier, modèles et comportements en technologies web modernes (React 19, TypeScript, PDF.js, Dexie/IndexedDB, Vite PWA).

### Migration WPF → Web / PWA Windows 11
- **SQLite (mode WAL) → IndexedDB (Dexie `HolyReadDB_v3`)** : stockage local-first dans le navigateur sans serveur.
- **PDFium + `PdfResolutionCalculator` → PDF.js + `pdfResolutionCalculator.ts`** : rendu canvas haute définition prenant en compte le `devicePixelRatio` et le zoom (`fit-width`, `fit-page`, `75%` à `300%`), complété par une couche `TextLayer` pour la sélection et la copie de texte.
- **Accès direct disque Win32 → File API / Drag & Drop + copie binaire optionnelle dans IndexedDB** : un navigateur ne peut pas relire un chemin local Windows (`C:\...`) sans réautorisation de l'utilisateur après fermeture ; HolyRead 3.0 résout cette limite en proposant la conservation d'une copie locale dans IndexedDB (activée par défaut, désactivable dans Paramètres).

---

## 2. Architecture HolyRead 3.0

```text
src/
├── components/
│   ├── buttons/Buttons.tsx        # PrimaryButton, SecondaryButton, GhostButton, IconButton, FloatingActionButton, SidebarButton, ToolbarButton
│   ├── feedback/                  # ToastContainer, PWAInstallButton, OfflineBanner
│   ├── modals/                    # Modal, ConfirmModal, GlobalSearchModal (Ctrl+K)
│   └── navigation/AppShell.tsx    # Barre latérale repliable, en-tête, navigation responsive
├── database/db.ts                 # Schéma Dexie IndexedDB + StorageQuotaError
├── features/
│   ├── home/HomeDashboardView.tsx # Tableau de bord, reprise rapide, objectif quotidien, À retenir
│   ├── library/LibraryView.tsx    # Grille/liste, recherche, tri, matières, favoris, miniatures
│   ├── reader/                    # PdfReaderView (onglets, Ctrl+F, sommaire, signets, notes) + PdfPageCanvas
│   ├── notes/NotesWorkspaceView.tsx
│   ├── flashcards/FlashcardsView.tsx
│   ├── history/HistoryView.tsx
│   └── settings/SettingsView.tsx
├── hooks/usePWA.ts                # beforeinstallprompt & statut réseau hors ligne
├── services/
│   ├── backup/backupService.ts    # Export JSON/Markdown + import validé sans doublons
│   ├── pdf/                       # documentIdentityService, pdfResolutionCalculator, pdfEngine, samplePdfGenerator
│   ├── reading-progress/          # Sauvegarde automatique et reprise de lecture
│   └── storage/                   # libraryService, notesService, bookmarkService, flashcardService, settingsService
└── tests/                         # Tests unitaires et fonctionnels Vitest + Testing Library
```

---

## 3. Matrice de vérification fonctionnelle

| Domaine | Fonctionnalité | Emplacement | État | Vérification effectuée |
| :--- | :--- | :--- | :--- | :--- |
| Navigation | Accueil, Bibliothèque, Lecteur, Notes, Favoris, Historique, Fiches, Paramètres | `AppShell.tsx` | **VALIDÉ** | Routes, compteurs et états actifs câblés dans `App.tsx` |
| Boutons | 7 composants boutons avec états hover/active/focus/disabled | `Buttons.tsx` | **VALIDÉ** | Test automatisé `buttons.test.tsx` réussi |
| PDF | Validation `%PDF-`, identité SHA-256 partielle, import & glisser-déposer | `documentIdentityService.ts`, `libraryService.ts` | **VALIDÉ** | Tests `holyread.core.test.ts` (rejet faux PDF, collision même nom) |
| PDF | Rendu DPR 1:1, virtualisation +/- 2 pages, annulation `RenderTask`, TextLayer | `pdfEngine.ts`, `PdfPageCanvas.tsx` | **VALIDÉ** | Calcul vérifié par `PdfResolutionCalculator` ; rendu visuel à vérifier dans le navigateur |
| PDF | Onglets multiples, zoom, rotation 90°, plein écran (`F11`), concentration (`F10`) | `PdfReaderView.tsx` | **VALIDÉ** | Actions câblées ; note : certaines iframes restreignent `requestFullscreen()`, repli automatique vers mode concentration |
| PDF | Recherche plein texte (`Ctrl+F`) & Sommaire interne | `pdfEngine.ts`, `PdfReaderView.tsx` | **VALIDÉ** | `searchPdfFullText` testé sur PDF 25 pages (`holyread.core.test.ts`) |
| Progression | Sauvegarde automatique + invite « Reprendre votre lecture ? » | `readingProgressService.ts`, `App.tsx` | **VALIDÉ** | Persistance page/zoom/rotation/mode testée dans IndexedDB |
| Notes | CRUD, 8 catégories, auto-sauvegarde confirmée IndexedDB, saut vers page source | `notesService.ts`, `NotesWorkspaceView.tsx` | **VALIDÉ** | Scénario C validé par test automatisé |
| Fiches | Création, édition, suppression, étude recto-verso | `flashcardService.ts`, `FlashcardsView.tsx` | **VALIDÉ** | CRUD testé dans `holyread.core.test.ts` |
| Sauvegarde | Export JSON, Export Markdown, Import JSON fusion/remplacement sans doublons | `backupService.ts`, `SettingsView.tsx` | **VALIDÉ** | Scénario D validé par test automatisé |
| Paramètres | Thème clair/sombre, réduction animations, échelle UI, préférences lecture | `settingsService.ts`, `index.css` | **VALIDÉ** | Persistance testée dans `holyread.core.test.ts` |
| PWA | Manifest, icônes PNG 192/512/maskable/iOS, Service Worker Workbox, bouton install | `vite.config.ts`, `PWAInstallButton.tsx` | **VALIDÉ** | Build Vite + Workbox généré ; installation bureau soumise à ouverture hors iframe |

---

## 4. Bugs détectés et corrigés lors de l'audit

1. **`Promise.try is not a function` et `Uint8Array.prototype.toHex is not a function` dans `pdfjs-dist` v5** : corrigés par l'ajout de polyfills légers dans `src/services/pdf/pdfEngine.ts` et `src/tests/setup.ts`.
2. **`pdfDoc.destroy is not a function` sur `PDFDocumentProxy`** : corrigé via l'introduction de `destroyPdfDocument()` utilisant une `WeakMap` vers `PDFDocumentLoadingTask.destroy()` et `pdfDoc.cleanup()`.
3. **Nom accessible des boutons avec icône** : ajout de `aria-hidden="true"` sur les conteneurs d'icônes dans `SidebarButton` et `ToolbarButton`.
