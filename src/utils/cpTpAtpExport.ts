import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
} from 'docx';
import { CpTpAtpMappingDoc } from '../types/slb';

export interface CpTpAtpExportSignature {
  kotaTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  jabatanPendidik?: string;
}

const FONT = 'Times New Roman';
const COLOR_HEADER_BG = 'DCEBF7';
const COLOR_SUB_BG = 'F4F8FC';
const COLOR_BORDER = '1F2937';
const COLOR_TEXT = '111827';
const COLOR_MUTED = '4B5563';
const COLOR_ACCENT = '0F6E56';

// ISO A4 in twips: 210mm = 11906 twips, 297mm = 16838 twips.
// IMPORTANT: docx v9 swaps width & height when orientation === PageOrientation.LANDSCAPE,
// so page.size must receive portrait width (11906) and height (16838) to emit w:w="16838" w:h="11906".
const A4_SHORT_EDGE = 11906;
const A4_LONG_EDGE = 16838;
const MARGIN_LR = 850; // ~1.5 cm
const MARGIN_TB = 850; // ~1.5 cm
const CONTENT_WIDTH = A4_LONG_EDGE - MARGIN_LR * 2; // 15138 twips

const SOLID_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const CELL_MARGIN = { top: 80, bottom: 80, left: 100, right: 100 };

function textParagraph(
  text: string,
  options: {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
  } = {}
): Paragraph {
  return new Paragraph({
    alignment: options.align || AlignmentType.LEFT,
    spacing: {
      before: options.spaceBefore ?? 0,
      after: options.spaceAfter ?? 40,
      line: 240,
    },
    children: [
      new TextRun({
        text: text || '-',
        font: FONT,
        size: options.size ?? 20, // 10pt
        bold: options.bold ?? false,
        italics: options.italic ?? false,
        underline: options.underline ? { type: UnderlineType.SINGLE } : undefined,
        color: options.color || COLOR_TEXT,
      }),
    ],
  });
}

function makeCell(
  children: Paragraph[],
  width: number,
  options: { shading?: string; vAlign?: 'top' | 'center' | 'bottom'; colSpan?: number } = {}
): TableCell {
  return new TableCell({
    columnSpan: options.colSpan,
    width: { size: width, type: WidthType.DXA },
    margins: CELL_MARGIN,
    verticalAlign: options.vAlign || VerticalAlign.TOP,
    shading: options.shading
      ? { fill: options.shading, type: ShadingType.CLEAR, color: 'auto' }
      : undefined,
    children,
  });
}

export async function exportCpTpAtpToWord(
  docData: CpTpAtpMappingDoc,
  signature: CpTpAtpExportSignature
): Promise<void> {
  const sem1Jp = docData.rows
    .filter((r) => r.semester === '1')
    .reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0);
  const sem2Jp = docData.rows
    .filter((r) => r.semester === '2')
    .reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0);
  const totalJp = docData.totalJp || sem1Jp + sem2Jp;

  // Identity Table (4 columns totaling 15138 twips)
  const idWidths = [2450, 5119, 2450, 5119];
  const identityTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([textParagraph('Satuan Pendidikan', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(docData.satuanPendidikan || '-')], idWidths[1]),
          makeCell([textParagraph('Tahun Pelajaran', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [textParagraph(`${docData.tahunPelajaran || '-'} (${docData.semesterScope})`)],
            idWidths[3]
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([textParagraph('Mata Pelajaran', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(docData.mataPelajaran || '-')], idWidths[1]),
          makeCell([textParagraph('Jenjang / Fase / Kelas', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                `${docData.jenjang} / Fase ${docData.faseUtama}${
                  docData.kelasRombel ? ` · ${docData.kelasRombel}` : ''
                }`
              ),
            ],
            idWidths[3]
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([textParagraph('Nama Pendidik', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                docData.nipGuru
                  ? `${docData.namaGuru} (NIP/NUPTK: ${docData.nipGuru})`
                  : docData.namaGuru || '-'
              ),
            ],
            idWidths[1]
          ),
          makeCell([textParagraph('Total Alokasi Waktu', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                `${totalJp} JP (Sem 1: ${sem1Jp} JP · Sem 2: ${sem2Jp} JP · ${docData.rows.length} ATP)`
              ),
            ],
            idWidths[3]
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([textParagraph('Sasaran Murid / Rombel', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                docData.targetMuridRingkasan ||
                  `Peserta Didik Berkebutuhan Khusus (${docData.jenjang} Fase ${docData.faseUtama})`
              ),
            ],
            idWidths[1] + idWidths[2] + idWidths[3],
            { colSpan: 3 }
          ),
        ],
      }),
    ],
  });

  // Main Matrix Table: 8 columns totaling 15138 twips (A4 Landscape)
  // NO | CP | Elemen | Kompetensi | Materi | TP | ATP | Rencana PPI
  const colWidths = [620, 2450, 1350, 1550, 1650, 2450, 2568, 2500];
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell([textParagraph('No', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[0], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('CP', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[1], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Elemen', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[2], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Kompetensi', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[3], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Materi', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[4], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('TP', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[5], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('ATP', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[6], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Rencana PPI', { bold: true, size: 18, align: AlignmentType.CENTER })], colWidths[7], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
    ],
  });

  const dataRows = docData.rows.map((row, idx) => {
    const atpHeader = [
      row.kelasTahap ? row.kelasTahap : `Urutan ${idx + 1}`,
      row.kodeAtp || `ATP.${idx + 1}`,
      `Sem ${row.semester} (${row.alokasiJp} JP)`,
    ].join(' · ');
    const atpBody = row.alurAtp?.trim() || `${idx + 1}. ${row.rumusanTp || '-'}`;
    const ppiText =
      row.rencanaPpi?.trim() ||
      [
        row.akomodasiPdbk,
        row.rencanaAsesmen ? `Asesmen: ${row.rencanaAsesmen}` : '',
      ]
        .filter(Boolean)
        .join(' ');

    return new TableRow({
      cantSplit: true,
      children: [
        makeCell(
          [textParagraph(String(idx + 1), { bold: true, size: 18, align: AlignmentType.CENTER })],
          colWidths[0]
        ),
        makeCell(
          [
            ...(row.cpKode
              ? [
                  textParagraph(`[${row.cpKode}] Fase ${row.faseCp}`, {
                    bold: true,
                    size: 17,
                    color: COLOR_ACCENT,
                  }),
                ]
              : [
                  textParagraph(`Fase ${row.faseCp}`, {
                    bold: true,
                    size: 17,
                    color: COLOR_ACCENT,
                  }),
                ]),
            textParagraph(row.cpTeks || '-', { size: 18 }),
          ],
          colWidths[1]
        ),
        makeCell(
          [textParagraph(row.elemen || '-', { bold: true, size: 18 })],
          colWidths[2]
        ),
        makeCell(
          [textParagraph(row.kompetensi || '-', { size: 18 })],
          colWidths[3]
        ),
        makeCell(
          [textParagraph(row.lingkupMateri || '-', { size: 18 })],
          colWidths[4]
        ),
        makeCell(
          [textParagraph(row.rumusanTp || '-', { size: 18 })],
          colWidths[5]
        ),
        makeCell(
          [
            textParagraph(atpHeader, { bold: true, size: 17, color: COLOR_ACCENT }),
            textParagraph(atpBody, { size: 18 }),
          ],
          colWidths[6]
        ),
        makeCell(
          [
            textParagraph(ppiText || '-', { size: 18 }),
            ...(row.dimensiProfilLulusan && row.dimensiProfilLulusan.length > 0
              ? [
                  textParagraph(`DPL: ${row.dimensiProfilLulusan.join(', ')}`, {
                    italic: true,
                    size: 17,
                    color: COLOR_MUTED,
                  }),
                ]
              : []),
          ],
          colWidths[7]
        ),
      ],
    });
  });

  const matrixTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [headerRow, ...dataRows],
  });

  // Official Signature Table (2 balanced columns, kept intact across page breaks)
  const sigWidth = Math.floor(CONTENT_WIDTH / 2);
  const sigTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell(
            [
              textParagraph('Mengetahui,', { align: AlignmentType.CENTER, spaceAfter: 20 }),
              textParagraph('Kepala Sekolah', {
                bold: true,
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              textParagraph(' ', { spaceAfter: 680 }),
              textParagraph(
                signature.namaKepalaSekolah || '..........................................',
                {
                  bold: true,
                  underline: Boolean(signature.namaKepalaSekolah),
                  align: AlignmentType.CENTER,
                  spaceAfter: 20,
                }
              ),
              textParagraph(
                signature.nipKepalaSekolah
                  ? `NIP. ${signature.nipKepalaSekolah}`
                  : 'NIP. ....................................',
                { size: 19, align: AlignmentType.CENTER }
              ),
            ],
            sigWidth
          ),
          makeCell(
            [
              textParagraph(signature.kotaTanggal, {
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              textParagraph(signature.jabatanPendidik || 'Guru SLB / Pendidik', {
                bold: true,
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              textParagraph(' ', { spaceAfter: 680 }),
              textParagraph(docData.namaGuru || '..........................................', {
                bold: true,
                underline: Boolean(docData.namaGuru),
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              textParagraph(
                docData.nipGuru
                  ? `NIP/NUPTK. ${docData.nipGuru}`
                  : 'NIP/NUPTK. ..............................',
                { size: 19, align: AlignmentType.CENTER }
              ),
            ],
            CONTENT_WIDTH - sigWidth
          ),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_SHORT_EDGE,
              height: A4_LONG_EDGE,
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: MARGIN_TB,
              right: MARGIN_LR,
              bottom: MARGIN_TB,
              left: MARGIN_LR,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${docData.satuanPendidikan || 'SLB'} · Pemetaan CP, TP & ATP · Halaman `,
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                  new TextRun({
                    text: ' dari ',
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          textParagraph('PEMETAAN CAPAIAN PEMBELAJARAN (CP), TUJUAN PEMBELAJARAN (TP),', {
            bold: true,
            size: 26,
            align: AlignmentType.CENTER,
            spaceAfter: 20,
          }),
          textParagraph('DAN ALUR TUJUAN PEMBELAJARAN (ATP) PENDIDIKAN KHUSUS', {
            bold: true,
            size: 26,
            align: AlignmentType.CENTER,
            spaceAfter: 40,
          }),
          textParagraph(docData.judul || `Pemetaan CP, TP, dan ATP ${docData.mataPelajaran}`, {
            italic: true,
            size: 21,
            color: COLOR_ACCENT,
            align: AlignmentType.CENTER,
            spaceAfter: 100,
          }),
          new Paragraph({
            border: {
              bottom: { style: BorderStyle.DOUBLE, size: 6, color: COLOR_ACCENT },
            },
            spacing: { after: 160 },
            children: [],
          }),
          textParagraph('A. IDENTITAS PEMETAAN', {
            bold: true,
            size: 21,
            color: COLOR_ACCENT,
            spaceAfter: 80,
          }),
          identityTable,
          textParagraph('B. MATRIKS PEMETAAN CP, TP, DAN ALUR TUJUAN PEMBELAJARAN (ATP)', {
            bold: true,
            size: 21,
            color: COLOR_ACCENT,
            spaceBefore: 180,
            spaceAfter: 80,
          }),
          matrixTable,
          ...(docData.catatanPemetaan
            ? [
                textParagraph('C. CATATAN RASIONAL & ADAPTASI PEMETAAN ATP', {
                  bold: true,
                  size: 21,
                  color: COLOR_ACCENT,
                  spaceBefore: 180,
                  spaceAfter: 60,
                }),
                textParagraph(docData.catatanPemetaan, { size: 19, spaceAfter: 140 }),
              ]
            : []),
          textParagraph(' ', { spaceAfter: 160 }),
          sigTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFileName = `Pemetaan_CP_TP_ATP_${docData.mataPelajaran}_Fase_${docData.faseUtama}_A4_Landscape`
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 90);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
