import { describe, expect, it } from 'vitest';
import {
  computeDocumentIdentity,
  validatePdfFile,
} from '../services/pdf/documentIdentityService';
import { calculateCrispPdfResolution } from '../services/pdf/pdfResolutionCalculator';
import { buildValidStudyPdf } from '../services/pdf/samplePdfGenerator';
import { libraryService } from '../services/storage/libraryService';
import { notesService } from '../services/storage/notesService';
import { bookmarkService } from '../services/storage/bookmarkService';
import { flashcardService } from '../services/storage/flashcardService';
import { readingProgressService } from '../services/reading-progress/readingProgressService';
import { settingsService } from '../services/storage/settingsService';
import { backupService, validateBackupPayload } from '../services/backup/backupService';
import {
  clearPdfTextCache,
  destroyPdfDocument,
  getPdfTextCacheSize,
  loadPdfDocument,
  searchPdfFullText,
} from '../services/pdf/pdfEngine';
import { collectionsAndTagsService } from '../services/storage/collectionsAndTagsService';
import { annotationsService } from '../services/storage/annotationsService';
import { activityService } from '../services/storage/activityService';
import { computeSm2Schedule } from '../services/flashcards/spacedRepetitionService';
import { NoteCategory } from '../types/holyread';

describe('DocumentIdentityService & Validation PDF', () => {
  it('rejette un fichier vide ou falsifié sans signature %PDF-', () => {
    const empty = new ArrayBuffer(0);
    expect(validatePdfFile({ name: 'vide.pdf', type: 'application/pdf', size: 0 }, empty).valid).toBe(false);

    const fakeBytes = new TextEncoder().encode('Ceci est un faux fichier texte').buffer;
    const res = validatePdfFile(
      { name: 'faux.pdf', type: 'application/pdf', size: fakeBytes.byteLength },
      fakeBytes
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('%PDF-');
  });

  it('distingue deux PDF portant le même nom mais ayant un contenu différent', async () => {
    const bufA = await buildValidStudyPdf({ title: 'Cours Maths A', pages: 2 });
    const bufB = await buildValidStudyPdf({ title: 'Cours Histoire B', pages: 4 });

    const idA = await computeDocumentIdentity(bufA);
    const idB = await computeDocumentIdentity(bufB);
    const idA2 = await computeDocumentIdentity(bufA);

    expect(idA).not.toBe(idB);
    expect(idA).toBe(idA2);
  });
});

describe('PdfResolutionCalculator (Netteté HD suréchantillonnée ≥ 2×, 4096 px, modes & rotations)', () => {
  it('garantit pixelWidth >= cssWidth * 2 sur les zooms usuels (75 % à 200 %) et à DPR 1', () => {
    for (const zoom of [0.75, 1.0, 1.25, 1.5, 2.0]) {
      const res = calculateCrispPdfResolution({
        pageWidthPt: 595,
        pageHeightPt: 842,
        rotationDeg: 0,
        viewportWidthCss: 1200,
        viewportHeightCss: 900,
        zoom,
        zoomMode: 'custom',
        devicePixelRatio: 1,
      });
      expect(res.effectiveScale).toBe(zoom);
      expect(res.cssWidth).toBe(Math.round(595 * zoom));
      expect(res.pixelWidth).toBeGreaterThanOrEqual(res.cssWidth * 2);
      expect(res.pixelHeight).toBeGreaterThanOrEqual(res.cssHeight * 2);
      expect(Math.max(res.pixelWidth, res.pixelHeight)).toBeLessThanOrEqual(4096);
    }
  });

  it('plafonne les dimensions canvas à 4096 px et 16,7 MP à très fort zoom (300 %) et DPR 3', () => {
    const extreme = calculateCrispPdfResolution({
      pageWidthPt: 595,
      pageHeightPt: 842,
      rotationDeg: 0,
      viewportWidthCss: 1200,
      viewportHeightCss: 900,
      zoom: 3.0,
      zoomMode: 'custom',
      devicePixelRatio: 3,
    });
    expect(extreme.effectiveScale).toBe(3.0);
    expect(extreme.cssWidth).toBe(Math.round(595 * 3.0));
    expect(extreme.pixelWidth).toBeLessThanOrEqual(4096);
    expect(extreme.pixelHeight).toBeLessThanOrEqual(4096);
    expect(extreme.pixelWidth * extreme.pixelHeight).toBeLessThanOrEqual(16_777_216);
  });

  it('gère fit-width, fit-page et les rotations 90° / 270°', () => {
    const fitWidth = calculateCrispPdfResolution({
      pageWidthPt: 595,
      pageHeightPt: 842,
      rotationDeg: 0,
      viewportWidthCss: 1000,
      viewportHeightCss: 800,
      zoom: 1,
      zoomMode: 'fit-width',
      devicePixelRatio: 1,
    });
    expect(fitWidth.cssWidth).toBe(952);
    expect(fitWidth.pixelWidth).toBeGreaterThanOrEqual(fitWidth.cssWidth * 2);

    const fitPage = calculateCrispPdfResolution({
      pageWidthPt: 595,
      pageHeightPt: 842,
      rotationDeg: 0,
      viewportWidthCss: 1000,
      viewportHeightCss: 800,
      zoom: 1,
      zoomMode: 'fit-page',
      devicePixelRatio: 1.25,
    });
    expect(fitPage.cssHeight).toBeLessThanOrEqual(752);
    expect(fitPage.pixelHeight).toBeGreaterThanOrEqual(fitPage.cssHeight * 2);

    for (const rot of [90, 270]) {
      const rotated = calculateCrispPdfResolution({
        pageWidthPt: 595,
        pageHeightPt: 842,
        rotationDeg: rot,
        viewportWidthCss: 1000,
        viewportHeightCss: 800,
        zoom: 1,
        zoomMode: 'fit-width',
        devicePixelRatio: 1.5,
      });
      expect(rotated.cssWidth).toBeGreaterThan(rotated.cssHeight);
      expect(rotated.pixelWidth).toBeLessThanOrEqual(4096);
      expect(rotated.pixelWidth).toBeGreaterThanOrEqual(rotated.cssWidth * 2);
    }
  });
});

describe('Scénarios complets IndexedDB : Bibliothèque, Reprise, Notes, Signets, Fiches et Sauvegardes', () => {
  it('Scénarios A & B : Import PDF, signet, progression et reprise exacte', async () => {
    const pdfBuf = await buildValidStudyPdf({
      title: 'Manuel Complet',
      pages: 5,
      mixedPageSizes: true,
      rotatedPageIndex: 2,
    });

    const imported = await libraryService.importPdfBuffer('manuel.pdf', pdfBuf, {
      storeLocalCopy: true,
      subject: 'Informatique',
      generateThumbnail: false,
    });

    expect(imported.alreadyExists).toBe(false);
    expect(imported.document.pageCount).toBe(5);
    expect(imported.document.hasLocalCopy).toBe(true);

    const reimport = await libraryService.importPdfBuffer('manuel.pdf', pdfBuf, {
      storeLocalCopy: true,
      generateThumbnail: false,
    });
    expect(reimport.alreadyExists).toBe(true);
    expect(reimport.document.id).toBe(imported.document.id);

    await readingProgressService.saveProgress({
      documentId: imported.document.id,
      page: 4,
      scrollRatio: 0.35,
      zoom: 1.5,
      zoomMode: 'custom',
      rotation: 90,
      displayMode: 'single',
      updatedAt: Date.now(),
    });

    const restored = await readingProgressService.getProgress(imported.document.id);
    expect(restored?.page).toBe(4);
    expect(restored?.zoom).toBe(1.5);
    expect(restored?.rotation).toBe(90);
    expect(restored?.displayMode).toBe('single');

    const bm = await bookmarkService.addBookmark(imported.document.id, 4, 'Chapitre clé');
    await bookmarkService.renameBookmark(bm.id, 'Théorème principal');
    const bms = await bookmarkService.listForDocument(imported.document.id);
    expect(bms).toHaveLength(1);
    expect(bms[0].title).toBe('Théorème principal');

    await libraryService.removeFromLibrary(imported.document.id, false);
    expect(await libraryService.getDocument(imported.document.id)).toBeUndefined();
    expect(await libraryService.getDocumentBlob(imported.document.id)).toBeUndefined();
  });

  it('Scénario C : Notes (création, modification, catégories, suppression) et Fiches', async () => {
    const defNote = await notesService.createNote({
      title: 'Complexité logarithmique',
      content: 'T(n) = O(log n)',
      category: NoteCategory.Definition,
      documentId: 'doc_1',
      documentName: 'Algo.pdf',
      pageNumber: 2,
    });
    const dateNote = await notesService.createNote({
      title: 'Machine de Turing',
      content: 'Publiée en 1936',
      category: NoteCategory.ImportantDate,
      documentId: 'doc_1',
      documentName: 'Algo.pdf',
      pageNumber: 1,
    });

    await notesService.updateNote(defNote.id, { content: 'T(n) = O(log2 n)' });
    await notesService.deleteNote(dateNote.id);

    const allNotes = await notesService.listNotes();
    expect(allNotes).toHaveLength(1);
    expect(allNotes[0].content).toBe('T(n) = O(log2 n)');
    expect(allNotes[0].pinnedToRemember).toBe(true);

    const card = await flashcardService.create({
      question: 'Année de la machine de Turing ?',
      answer: '1936',
      category: NoteCategory.ImportantDate,
    });
    expect((await flashcardService.listAll())[0].id).toBe(card.id);
  });

  it('Scénario D : Export JSON v4 / Markdown et Import sécurisé sans doublons', async () => {
    const col = await collectionsAndTagsService.createCollection({ name: 'Physique Quantique' });
    await collectionsAndTagsService.createTag('relativité');
    await notesService.createNote({
      title: 'Formule énergie',
      content: 'E = mc^2',
      category: NoteCategory.Formula,
      documentId: 'doc_phys',
      documentName: 'Physique.pdf',
      pageNumber: 3,
      tags: ['relativité'],
      collectionIds: [col.id],
    });
    await bookmarkService.addBookmark('doc_phys', 3, 'Relativité');
    await flashcardService.create({
      question: 'Équivalence masse-énergie ?',
      answer: 'E = mc^2',
      category: NoteCategory.Formula,
    });
    await annotationsService.create({
      documentId: 'doc_phys',
      pageNumber: 3,
      type: 'highlight',
      text: 'E = mc^2',
      rects: [{ x: 0.1, y: 0.2, width: 0.3, height: 0.04 }],
    });

    const jsonPayload = await backupService.exportJsonPayload();
    expect(jsonPayload.schemaVersion).toBe(4);
    expect(jsonPayload.collections).toHaveLength(1);
    expect(jsonPayload.tags).toHaveLength(1);
    expect(jsonPayload.annotations).toHaveLength(1);

    const jsonString = JSON.stringify(jsonPayload);
    const md = await backupService.exportNotesMarkdown();

    expect(md).toContain('# HolyRead — Export des Notes');
    expect(md).toContain('Formule énergie');
    expect(md).toContain('Page 3');

    const mergeReport = await backupService.importBackupJson(jsonString, 'merge');
    expect(mergeReport.notesAdded).toBe(0);
    expect(mergeReport.notesSkipped).toBe(1);
    expect(mergeReport.bookmarksSkipped).toBe(1);
    expect(mergeReport.flashcardsSkipped).toBe(1);

    expect(() => validateBackupPayload({ app: 'AutreApp', notes: [] })).toThrow();
    await expect(backupService.importBackupJson('{invalid', 'merge')).rejects.toThrow();
  });

  it('persiste et bascule les paramètres utilisateur (paper <-> tryhard, light <-> dark, raccourcis)', async () => {
    const paperSettings = await settingsService.updateSettings({
      theme: 'light',
      visualStyle: 'paper',
      accentColor: 'cobalt',
    });
    expect(paperSettings.visualStyle).toBe('paper');
    expect(paperSettings.theme).toBe('light');

    const updated = await settingsService.updateSettings({
      theme: 'dark',
      visualStyle: 'tryhard',
      accentColor: 'teal',
      density: 'airy',
      reduceAnimations: true,
      uiScale: 'comfortable',
      dailyGoalPages: 35,
    });
    expect(updated.theme).toBe('dark');
    expect(updated.visualStyle).toBe('tryhard');
    expect(updated.accentColor).toBe('teal');
    expect(updated.density).toBe('airy');
    expect(updated.reduceAnimations).toBe(true);

    const reloaded = await settingsService.getSettings();
    expect(reloaded.visualStyle).toBe('tryhard');
    expect(reloaded.theme).toBe('dark');
    expect(reloaded.uiScale).toBe('comfortable');
    expect(reloaded.dailyGoalPages).toBe(35);
    expect(reloaded.accentColor).toBe('teal');

    const backToPaper = await settingsService.updateSettings({
      visualStyle: 'paper',
      theme: 'light',
    });
    expect(backToPaper.visualStyle).toBe('paper');
    expect(backToPaper.theme).toBe('light');
  });
});

describe('Next Experience : Répétition espacée SM-2, Collections/Tags, Annotations et Analytique', () => {
  it('calcule correctement les intervalles SM-2 et convertit une note en fiche', async () => {
    const now = 1_700_000_000_000;
    const step1 = computeSm2Schedule({ easeFactor: 2.5, intervalDays: 0, repetitions: 0 }, 'good', now);
    expect(step1.repetitions).toBe(1);
    expect(step1.intervalDays).toBe(1);
    expect(step1.needsReview).toBe(false);

    const step2 = computeSm2Schedule(step1, 'good', now);
    expect(step2.repetitions).toBe(2);
    expect(step2.intervalDays).toBe(6);

    const step3 = computeSm2Schedule(step2, 'easy', now);
    expect(step3.repetitions).toBe(3);
    expect(step3.intervalDays).toBeGreaterThan(6);

    const reset = computeSm2Schedule(step3, 'again', now);
    expect(reset.repetitions).toBe(0);
    expect(reset.intervalDays).toBe(0);
    expect(reset.needsReview).toBe(true);

    const note = await notesService.createNote({
      title: 'Invariant de boucle',
      content: 'Propriété vraie avant et après chaque itération.',
      category: NoteCategory.Concept,
      tags: ['algo'],
    });
    const converted = await flashcardService.createFromNote(note);
    expect(converted.sourceNoteId).toBe(note.id);
    expect(converted.tags).toEqual(['algo']);

    const reviewed = await flashcardService.recordReview(converted.id, 'good');
    expect(reviewed.reviewCount).toBe(1);
    expect(reviewed.intervalDays).toBe(1);
  });

  it('gère les multi-collections, tags et la suppression en cascade sans perdre les PDF', async () => {
    const buf = await buildValidStudyPdf({ title: 'Cours Graphes', pages: 3 });
    const imported = await libraryService.importPdfBuffer('graphes.pdf', buf, {
      storeLocalCopy: false,
      generateThumbnail: false,
    });

    const col1 = await collectionsAndTagsService.createCollection({ name: 'Algorithmique' });
    const col2 = await collectionsAndTagsService.createCollection({ name: 'Préparation Examen' });
    const tag = await collectionsAndTagsService.createTag('graphes');

    await libraryService.updateDocumentCollections(imported.document.id, [col1.id, col2.id]);
    await libraryService.updateDocumentTags(imported.document.id, [tag.name]);

    let doc = await libraryService.getDocument(imported.document.id);
    expect(doc?.collectionIds).toEqual([col1.id, col2.id]);
    expect(doc?.tags).toEqual(['graphes']);

    await collectionsAndTagsService.deleteCollection(col1.id);
    await collectionsAndTagsService.deleteTag(tag.id);

    doc = await libraryService.getDocument(imported.document.id);
    expect(doc).toBeDefined();
    expect(doc?.collectionIds).toEqual([col2.id]);
    expect(doc?.tags).toEqual([]);
  });

  it('enregistre les annotations PDF locales et calcule les analytiques réelles', async () => {
    const ann = await annotationsService.create({
      documentId: 'doc_a',
      pageNumber: 2,
      type: 'comment',
      text: 'Complexité amortie',
      comment: 'Vérifier la preuve par potentiel',
      rects: [{ x: 0.2, y: 0.3, width: 0.4, height: 0.03 }],
    });
    await annotationsService.updateComment(ann.id, 'Preuve validée');
    const list = await annotationsService.listForDocument('doc_a');
    expect(list).toHaveLength(1);
    expect(list[0].comment).toBe('Preuve validée');

    await activityService.logEvent('page_viewed', 'Lecture', { documentId: 'doc_a' });
    await activityService.logEvent('page_viewed', 'Lecture', { documentId: 'doc_a' });
    await activityService.saveStudySession({
      documentId: 'doc_a',
      documentName: 'Algo.pdf',
      startedAt: Date.now() - 600_000,
      endedAt: Date.now(),
      durationSeconds: 600,
      pagesViewed: 5,
      notesCreated: 1,
      goalMinutes: 30,
      completed: false,
    });

    const analytics = await activityService.computeAnalytics();
    expect(analytics.totalPagesViewed).toBe(2);
    expect(analytics.todayPagesViewed).toBe(2);
    expect(analytics.totalMinutesStudied).toBe(10);
    expect(analytics.activeStreakDays).toBeGreaterThanOrEqual(1);
    expect(analytics.dailySeries).toHaveLength(7);
    expect(analytics.weeklySeries).toHaveLength(4);
    expect(analytics.monthlySeries).toHaveLength(6);
  });

  it('exécute loadPdfDocument et searchPdfFullText avec cache LRU instantané sur les recherches répétées', async () => {
    clearPdfTextCache();
    expect(getPdfTextCacheSize()).toBe(0);

    const buf = await buildValidStudyPdf({ title: 'Algorithme Dijkstra', pages: 3 });
    const pdfDoc = await loadPdfDocument(buf);

    let getPageCalls = 0;
    const origGetPage = pdfDoc.getPage.bind(pdfDoc);
    pdfDoc.getPage = ((pageNumber: number) => {
      getPageCalls += 1;
      return origGetPage(pageNumber);
    }) as typeof pdfDoc.getPage;

    const firstMatches = await searchPdfFullText(pdfDoc, 'Dijkstra');
    expect(firstMatches.length).toBeGreaterThanOrEqual(1);
    expect(getPageCalls).toBe(3);
    expect(getPdfTextCacheSize()).toBe(3);

    // Second search must use LRU cache without re-reading PDF pages
    const secondMatches = await searchPdfFullText(pdfDoc, 'Algorithme');
    expect(secondMatches.length).toBeGreaterThanOrEqual(1);
    expect(getPageCalls).toBe(3);

    await destroyPdfDocument(pdfDoc);
    expect(getPdfTextCacheSize()).toBe(0);
  });
});
