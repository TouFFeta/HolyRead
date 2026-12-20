import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  DEFAULT_MODULES_VISIBILITY,
  DEFAULT_SETTINGS,
  DEFAULT_TOOLBAR_VISIBILITY,
} from '../database/db';
import { settingsService } from '../services/storage/settingsService';
import { libraryService } from '../services/storage/libraryService';
import { validateBackupPayload } from '../services/backup/backupService';
import { buildValidStudyPdf } from '../services/pdf/samplePdfGenerator';
import { CustomizeView } from '../features/settings/CustomizeView';
import { PdfReaderView } from '../features/reader/PdfReaderView';
import { LibraryHomeHubView } from '../features/home/LibraryHomeHubView';
import { NotesRevisionHubView } from '../features/notes/NotesRevisionHubView';
import type { OpenReaderTab, PdfDocumentRecord } from '../types/holyread';

describe('Personnalisation persistante & migration de réglages', () => {
  it('fusionne proprement toolbarVisibility et modulesVisibility lors de updateSettings et réinitialise l’apparence', async () => {
    const initial = await settingsService.getSettings();
    expect(initial.paperPreset).toBe('lined');
    expect(initial.toolbarVisibility.zoom).toBe(true);
    expect(initial.modulesVisibility.flashcards).toBe(true);

    const updated = await settingsService.updateSettings({
      paperPreset: 'dotted',
      paperCrumpleIntensity: 70,
      toolbarVisibility: { ...DEFAULT_TOOLBAR_VISIBILITY, zoom: false },
      modulesVisibility: { ...DEFAULT_MODULES_VISIBILITY, flashcards: false },
    });

    expect(updated.paperPreset).toBe('dotted');
    expect(updated.paperCrumpleIntensity).toBe(70);
    expect(updated.toolbarVisibility.zoom).toBe(false);
    expect(updated.toolbarVisibility.search).toBe(true);
    expect(updated.modulesVisibility.flashcards).toBe(false);
    expect(updated.modulesVisibility.statsAndGoals).toBe(true);

    const restored = await settingsService.resetAppearanceSettings();
    expect(restored.paperPreset).toBe('lined');
    expect(restored.paperCrumpleIntensity).toBe(35);
    expect(restored.toolbarVisibility.zoom).toBe(true);
    expect(restored.modulesVisibility.flashcards).toBe(true);
  });

  it('complète les anciens exports JSON avec les réglages par défaut sans perte de données', () => {
    const legacyPayload = {
      app: 'HolyRead',
      schemaVersion: 1,
      exportedAt: Date.now(),
      documents: [],
      readingProgress: [],
      notes: [],
      bookmarks: [],
      flashcards: [],
      collections: [],
      tags: [],
      annotations: [],
      settings: {
        id: 'user-settings',
        theme: 'dark',
        visualStyle: 'paper',
      },
    };

    const validated = validateBackupPayload(legacyPayload);
    expect(validated.settings?.theme).toBe('dark');
    expect(validated.settings?.paperPreset).toBe('lined');
    expect(validated.settings?.toolbarVisibility.bookmark).toBe(true);
    expect(validated.settings?.modulesVisibility.studyTimer).toBe(true);
  });

  it('persiste le mode de lecture (Mode Roman vs Mode Cours PDF) par document', async () => {
    const buf = await buildValidStudyPdf({ title: 'Le Petit Prince', pages: 3 });
    const imported = await libraryService.importPdfBuffer('roman.pdf', buf, {
      storeLocalCopy: false,
    });
    expect(imported.document.readingMode).toBeUndefined();

    await libraryService.updateReadingMode(imported.document.id, 'novel');
    const docs = await libraryService.listDocuments();
    const found = docs.find((d) => d.id === imported.document.id);
    expect(found?.readingMode).toBe('novel');

    await libraryService.updateReadingMode(imported.document.id, 'course');
    const docsAfter = await libraryService.listDocuments();
    expect(docsAfter.find((d) => d.id === imported.document.id)?.readingMode).toBe('course');
  });
});

describe('Studio Personnaliser & Visibilité des modules', () => {
  it('pilote les presets papier, l’intensité chiffonné, la barre du lecteur et la réinitialisation', async () => {
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const onResetAppearance = vi.fn().mockResolvedValue(undefined);
    const noop = vi.fn().mockResolvedValue(undefined);

    render(
      <CustomizeView
        settings={DEFAULT_SETTINGS}
        collectionsCount={0}
        tagsCount={0}
        onUpdateSettings={onUpdateSettings}
        onResetAppearance={onResetAppearance}
        onResetSettings={noop}
        onFullReset={noop}
        onNavigate={vi.fn()}
        onDataChanged={noop}
        onNotify={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Cahier Quadrillé/i }));
    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ paperPreset: 'grid', showNotebookLines: true })
    );

    const slider = screen.getByLabelText(/Intensité du papier chiffonné/i);
    fireEvent.change(slider, { target: { value: '80' } });
    expect(onUpdateSettings).toHaveBeenCalledWith({ paperCrumpleIntensity: 80 });

    fireEvent.click(screen.getByRole('button', { name: /Sépia chaud/i }));
    expect(onUpdateSettings).toHaveBeenCalledWith({ pdfPageTint: 'sepia' });

    fireEvent.click(screen.getByRole('tab', { name: /Disposition & Boutons/i }));
    const zoomCheckbox = screen.getByLabelText(/Zoom \(− \/ % \/ \+\)/i);
    fireEvent.click(zoomCheckbox);
    expect(onUpdateSettings).toHaveBeenCalledWith({
      toolbarVisibility: expect.objectContaining({ zoom: false }),
    });

    fireEvent.click(screen.getByRole('button', { name: /Réinitialiser l’apparence par défaut/i }));
    expect(onResetAppearance).toHaveBeenCalledTimes(1);
  });

  it('masque les onglets Progression/Historique et Mini-fiches lorsque modulesVisibility les désactive', () => {
    const restrictedSettings = {
      ...DEFAULT_SETTINGS,
      modulesVisibility: {
        ...DEFAULT_MODULES_VISIBILITY,
        statsAndGoals: false,
        history: false,
        flashcards: false,
        collections: false,
      },
    };

    render(
      <LibraryHomeHubView
        activeTab="overview"
        onChangeTab={vi.fn()}
        documents={[]}
        progressMap={{}}
        notes={[]}
        flashcards={[]}
        flashcardsDueCount={0}
        collections={[]}
        tags={[]}
        linkedFolders={[]}
        scanningFolderId={null}
        analytics={{
          totalMinutesStudied: 0,
          todayMinutesStudied: 0,
          totalPagesViewed: 0,
          todayPagesViewed: 0,
          weeklyNotesCreated: 0,
          todayFlashcardsReviewed: 0,
          totalFlashcardsReviewed: 0,
          activeStreakDays: 0,
          dailySeries: [],
          weeklySeries: [],
          monthlySeries: [],
        }}
        recentEvents={[]}
        settings={restrictedSettings}
        loadingSample={false}
        onImportClick={vi.fn()}
        onAddFolderClick={vi.fn()}
        onRefreshFolder={vi.fn()}
        onRefreshAllFolders={vi.fn()}
        onRemoveLinkedFolder={vi.fn()}
        onOpenLocalPdf={vi.fn()}
        onCreateSamplePdf={vi.fn()}
        onOpenDocument={vi.fn()}
        onOpenNoteSource={vi.fn()}
        onNavigate={vi.fn()}
        onOpenGlobalSearch={vi.fn()}
        onStartStudySession={vi.fn()}
        onUpdateGoals={vi.fn().mockResolvedValue(undefined)}
        onToggleFavorite={vi.fn()}
        onUpdateDocumentCollections={vi.fn().mockResolvedValue(undefined)}
        onUpdateDocumentTags={vi.fn().mockResolvedValue(undefined)}
        onCreateCollectionQuick={vi.fn().mockResolvedValue(undefined)}
        onCreateCollectionFull={vi.fn().mockResolvedValue(undefined)}
        onUpdateCollection={vi.fn().mockResolvedValue(undefined)}
        onDeleteCollection={vi.fn().mockResolvedValue(undefined)}
        onCreateTag={vi.fn().mockResolvedValue(undefined)}
        onDeleteTag={vi.fn().mockResolvedValue(undefined)}
        onRemoveDocument={vi.fn()}
      />
    );

    expect(screen.queryByRole('tab', { name: /Progression/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Historique/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Collections/i })).not.toBeInTheDocument();

    render(
      <NotesRevisionHubView
        activeTab="notes"
        onChangeTab={vi.fn()}
        settings={restrictedSettings}
        notes={[]}
        flashcards={[]}
        flashcardsDueCount={0}
        documents={[]}
        collections={[]}
        tags={[]}
        onCreateNote={vi.fn()}
        onUpdateNote={vi.fn()}
        onDeleteNote={vi.fn()}
        onCreateTag={vi.fn()}
        onCreateFlashcardFromNote={vi.fn()}
        onOpenNoteSource={vi.fn()}
        onCreateFlashcard={vi.fn()}
        onUpdateFlashcard={vi.fn()}
        onReviewFlashcard={vi.fn()}
        onDeleteFlashcard={vi.fn()}
      />
    );

    expect(screen.queryByRole('tab', { name: /Mini-fiches/i })).not.toBeInTheDocument();
  });
});

describe('Double mode Roman / Cours PDF & barre flottante dans PdfReaderView', () => {
  const sampleDoc: PdfDocumentRecord = {
    id: 'doc-roman-1',
    title: 'Les Misérables',
    fileName: 'les-miserables.pdf',
    fileSize: 102400,
    pageCount: 120,
    addedAt: Date.now(),
    lastOpenedAt: Date.now(),
    subject: 'Littérature',
    collectionIds: [],
    tags: [],
    isFavorite: false,
    hasLocalCopy: false,
    readingMode: 'course',
  };

  const sampleTab: OpenReaderTab = {
    tabId: 'tab_doc-roman-1',
    documentId: 'doc-roman-1',
    title: 'Les Misérables',
    fileName: 'les-miserables.pdf',
    pageCount: 120,
    currentPage: 30,
    scrollRatio: 0,
    zoom: 1,
    zoomMode: 'fit-width',
    rotation: 0,
    displayMode: 'continuous',
    readingMode: 'course',
    needsResumePrompt: false,
  };

  it('bascule entre Cours PDF et Mode Roman et respecte toolbarVisibility', () => {
    const onChangeReadingMode = vi.fn();

    const { rerender } = render(
      <PdfReaderView
        tabs={[sampleTab]}
        activeTabId={sampleTab.tabId}
        documents={[sampleDoc]}
        collections={[]}
        pdfBuffers={{}}
        settings={DEFAULT_SETTINGS}
        focusMode={false}
        onToggleFocusMode={vi.fn()}
        onSelectTab={vi.fn()}
        onCloseTab={vi.fn()}
        onUpdateTab={vi.fn()}
        onResolveResume={vi.fn()}
        onImportClick={vi.fn()}
        onRequestFileReopen={vi.fn()}
        onChangeReadingMode={onChangeReadingMode}
        notes={[]}
        bookmarks={[]}
        annotations={[]}
        onCreateNote={vi.fn()}
        onUpdateNote={vi.fn()}
        onDeleteNote={vi.fn()}
        onAddBookmark={vi.fn()}
        onRenameBookmark={vi.fn()}
        onDeleteBookmark={vi.fn()}
        onCreateAnnotation={vi.fn()}
        onDeleteAnnotation={vi.fn()}
        onNotify={vi.fn()}
        activeSession={null}
        onStartSession={vi.fn()}
        onTogglePauseSession={vi.fn()}
        onStopSession={vi.fn()}
      />
    );

    const zoomTrigger = screen.getByRole('button', { name: /^Zoom$/i });
    expect(zoomTrigger).toBeInTheDocument();
    fireEvent.click(zoomTrigger);
    expect(screen.getByRole('button', { name: /Zoom arrière/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Mode Roman$/i }));
    expect(onChangeReadingMode).toHaveBeenCalledWith('doc-roman-1', 'novel');

    rerender(
      <PdfReaderView
        tabs={[{ ...sampleTab, readingMode: 'novel' }]}
        activeTabId={sampleTab.tabId}
        documents={[{ ...sampleDoc, readingMode: 'novel' }]}
        collections={[]}
        pdfBuffers={{}}
        settings={{
          ...DEFAULT_SETTINGS,
          toolbarVisibility: { ...DEFAULT_TOOLBAR_VISIBILITY, zoom: false },
        }}
        focusMode={false}
        onToggleFocusMode={vi.fn()}
        onSelectTab={vi.fn()}
        onCloseTab={vi.fn()}
        onUpdateTab={vi.fn()}
        onResolveResume={vi.fn()}
        onImportClick={vi.fn()}
        onRequestFileReopen={vi.fn()}
        onChangeReadingMode={onChangeReadingMode}
        notes={[]}
        bookmarks={[]}
        annotations={[]}
        onCreateNote={vi.fn()}
        onUpdateNote={vi.fn()}
        onDeleteNote={vi.fn()}
        onAddBookmark={vi.fn()}
        onRenameBookmark={vi.fn()}
        onDeleteBookmark={vi.fn()}
        onCreateAnnotation={vi.fn()}
        onDeleteAnnotation={vi.fn()}
        onNotify={vi.fn()}
        activeSession={null}
        onStartSession={vi.fn()}
        onTogglePauseSession={vi.fn()}
        onStopSession={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /^Zoom$/i })).not.toBeInTheDocument();
    expect(screen.getByText(/p\. 30 · 25%/i)).toBeInTheDocument();
  });
});
