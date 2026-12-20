import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';

export interface GeneratedTestPdfOptions {
  title: string;
  pages?: number;
  mixedPageSizes?: boolean;
  rotatedPageIndex?: number;
}

/**
 * Builds a genuine, valid PDF binary with real selectable text, tables,
 * definitions, formulas, and dates using pdf-lib.
 * Used for automated tests and optional on-demand user discovery.
 */
export async function buildValidStudyPdf(options: GeneratedTestPdfOptions): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(options.title);
  doc.setAuthor('HolyRead');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const totalPages = Math.max(1, options.pages ?? 5);

  const chapters = [
    {
      heading: 'Chapitre 1 : Fondements de l’algorithmique',
      body: [
        'Definition : Un algorithme est une suite finie et non ambigue d’instructions permettant de resoudre un probleme.',
        'Date importante : En 1936, Alan Turing formalise la notion de calculabilite avec la machine de Turing.',
        'Formule : Complexite de la recherche dichotomique : T(n) = O(log2 n).',
        'Tableau comparatif : Recherche lineaire O(n) | Recherche dichotomique O(log n) | Tri fusion O(n log n).',
      ],
    },
    {
      heading: 'Chapitre 2 : Structures de donnees et memoire',
      body: [
        'Definition : Une table de hachage associe des cles a des valeurs avec un acces moyen en O(1).',
        'Information importante : La localite spatiale ameliore nettement le taux de succes du cache processeur.',
        'Formule : Taux de charge alpha = n / m (elements stockes / capacite du tableau).',
        'Question a revoir : Comment gerer les collisions par chainage ou adressage ouvert ?',
      ],
    },
    {
      heading: 'Chapitre 3 : Principes des systemes d’exploitation',
      body: [
        'Date importante : En 1969, Ken Thompson et Dennis Ritchie developpent les premieres bases d’Unix.',
        'Definition : La pagination decoupe la memoire virtuelle en blocs de taille fixe appeles pages.',
        'Formule : Adresse physique = numero de cadre x taille de page + decalage.',
        'Remarque : L’ordonnanceur equilibre latence interactive et debit global du processeur.',
      ],
    },
  ];

  for (let i = 0; i < totalPages; i++) {
    const width = options.mixedPageSizes && i % 2 === 1 ? 792 : 595;
    const height = options.mixedPageSizes && i % 2 === 1 ? 612 : 842;
    const page = doc.addPage([width, height]);

    if (options.rotatedPageIndex === i) {
      page.setRotation(degrees(90));
    }

    const chapter = chapters[i % chapters.length];
    let y = height - 72;

    page.drawText(`${options.title} — Page ${i + 1} sur ${totalPages}`, {
      x: 56,
      y,
      size: 11,
      font: fontRegular,
      color: rgb(0.4, 0.46, 0.54),
    });

    y -= 34;
    page.drawText(`${chapter.heading} (Section ${i + 1})`, {
      x: 56,
      y,
      size: 18,
      font: fontBold,
      color: rgb(0.08, 0.13, 0.22),
    });

    y -= 28;
    page.drawRectangle({
      x: 56,
      y: y - 4,
      width: width - 112,
      height: 1.5,
      color: rgb(0.08, 0.37, 0.94),
    });

    y -= 32;
    for (const line of chapter.body) {
      page.drawText(line, {
        x: 56,
        y,
        size: 12,
        font: fontRegular,
        color: rgb(0.12, 0.16, 0.22),
        maxWidth: width - 112,
        lineHeight: 18,
      });
      y -= 44;
    }

    // Draw a structured table grid to test tabular layout rendering
    const tableTop = Math.max(180, y - 16);
    const colWidths = [160, 160, 150];
    const rowHeight = 28;
    const tableRows = [
      ['Structure', 'Acces moyen', 'Insertion'],
      ['Tableau dynamique', 'O(1)', 'O(1) amorti'],
      ['Arbre AVL', 'O(log n)', 'O(log n)'],
      ['Table de hachage', 'O(1)', 'O(1) amorti'],
    ];

    tableRows.forEach((row, rIdx) => {
      const rowY = tableTop - rIdx * rowHeight;
      let colX = 56;
      row.forEach((cell, cIdx) => {
        page.drawRectangle({
          x: colX,
          y: rowY - rowHeight,
          width: colWidths[cIdx],
          height: rowHeight,
          borderColor: rgb(0.82, 0.85, 0.9),
          borderWidth: 1,
          color: rIdx === 0 ? rgb(0.92, 0.95, 1) : rgb(1, 1, 1),
        });
        page.drawText(cell, {
          x: colX + 8,
          y: rowY - 18,
          size: 10.5,
          font: rIdx === 0 ? fontBold : fontRegular,
          color: rgb(0.08, 0.13, 0.22),
        });
        colX += colWidths[cIdx];
      });
    });

    page.drawText(`Reference interne HolyRead — Page ${i + 1}`, {
      x: 56,
      y: 40,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.58),
    });
  }

  const bytes = await doc.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
