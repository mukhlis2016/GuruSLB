import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { CpTpAtpMappingDoc } from '../types/slb';

export interface CpTpAtpExportSignature {
  kotaTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
}

const FONT = 'Times New Roman';
const COLOR_HEADER_BG = 'DCEBF7';
const COLOR_SUB_BG = 'F4F8FC';
const COLOR_BORDER = '1F2937';
const COLOR_TEXT = '111827';
const COLOR_ACCENT = '0F6E56';

// A4 landscape content width: 16838 - 2 * 900 = 15038 twips
const PAGE_WIDTH_LANDSCAPE = 16838;
const PAGE_HEIGHT_LANDSCAPE = 11906;
const MARGIN = 900;
const CONTENT_WIDTH = PAGE_WIDTH_LANDSCAPE - MARGIN * 2; // 15038 twips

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
        color: options.color || COLOR_TEXT,
      }),
    ],
  });
}

function makeCell(
  children: Paragraph[],
  width: number,
  options: { shading?: string; vAlign?: 'top' | 'center' | 'bottom' } = {}
): TableCell {
  return new TableCell({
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

  // Identity Table (2 columns x 2 pairs)
  const idWidths = [2400, 5119, 2400, 5119];
  const identityTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        children: [
          makeCell([textParagraph('Satuan Pendidikan', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(docData.satuanPendidikan || '-')], idWidths[1]),
          makeCell([textParagraph('Tahun Pelajaran', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [textParagraph(`${docData.tahunPelajaran} (${docData.semesterScope})`)],
            idWidths[3]
          ),
        ],
      }),
      new TableRow({
        children: [
          makeCell([textParagraph('Mata Pelajaran', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(docData.mataPelajaran)], idWidths[1]),
          makeCell([textParagraph('Jenjang / Fase', { bold: true })], idWidths[2], {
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
        children: [
          makeCell([textParagraph('Nama Pendidik', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                docData.nipGuru
                  ? `${docData.namaGuru} (NIP/NUPTK: ${docData.nipGuru})`
                  : docData.namaGuru
              ),
            ],
            idWidths[1]
          ),
          makeCell([textParagraph('Total Alokasi JP', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                `${docData.totalJp} JP (Sem 1: ${sem1Jp} JP · Sem 2: ${sem2Jp} JP · ${docData.rows.length} TP/ATP)`
              ),
            ],
            idWidths[3]
          ),
        ],
      }),
      new TableRow({
        children: [
          makeCell([textParagraph('Sasaran Murid / Rombel', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          new TableCell({
            columnSpan: 3,
            width: { size: idWidths[1] + idWidths[2] + idWidths[3], type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [
              textParagraph(
                docData.targetMuridRingkasan ||
                  `Peserta Didik Berkebutuhan Khusus (${docData.jenjang} Fase ${docData.faseUtama})`
              ),
            ],
          }),
        ],
      }),
    ],
  });

  // Main Matrix Table (7 columns totaling 15038 twips)
  const colWidths = [900, 2500, 2100, 3438, 1000, 2700, 2400];
  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      makeCell([textParagraph('No & Kode ATP', { bold: true, align: AlignmentType.CENTER })], colWidths[0], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Elemen & Capaian Pembelajaran (CP)', { bold: true })], colWidths[1], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Kompetensi & Lingkup Materi', { bold: true })], colWidths[2], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Rumusan Tujuan Pembelajaran (TP)', { bold: true })], colWidths[3], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Sem & JP', { bold: true, align: AlignmentType.CENTER })], colWidths[4], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Akomodasi PDBK & Profil Lulusan', { bold: true })], colWidths[5], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([textParagraph('Rencana Asesmen', { bold: true })], colWidths[6], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
    ],
  });

  const dataRows = docData.rows.map(
    (row, idx) =>
      new TableRow({
        children: [
          makeCell(
            [
              textParagraph(String(idx + 1), { bold: true, align: AlignmentType.CENTER }),
              textParagraph(row.kodeAtp || `ATP.${idx + 1}`, {
                size: 18,
                color: COLOR_ACCENT,
                align: AlignmentType.CENTER,
              }),
            ],
            colWidths[0]
          ),
          makeCell(
            [
              textParagraph(`${row.elemen} (Fase ${row.faseCp})`, { bold: true, size: 19 }),
              textParagraph(row.cpKode ? `[${row.cpKode}] ${row.cpTeks}` : row.cpTeks, {
                size: 18,
              }),
            ],
            colWidths[1]
          ),
          makeCell(
            [
              textParagraph(`Kompetensi: ${row.kompetensi || '-'}`, { size: 19 }),
              textParagraph(`Materi: ${row.lingkupMateri || '-'}`, { size: 19 }),
            ],
            colWidths[2]
          ),
          makeCell([textParagraph(row.rumusanTp || '-', { size: 19 })], colWidths[3]),
          makeCell(
            [
              textParagraph(`Sem ${row.semester}`, { bold: true, align: AlignmentType.CENTER }),
              textParagraph(`${row.alokasiJp} JP`, { align: AlignmentType.CENTER }),
            ],
            colWidths[4]
          ),
          makeCell(
            [
              textParagraph(row.akomodasiPdbk || '-', { size: 19 }),
              ...(row.dimensiProfilLulusan && row.dimensiProfilLulusan.length > 0
                ? [
                    textParagraph(`DPL: ${row.dimensiProfilLulusan.join(', ')}`, {
                      italic: true,
                      size: 18,
                      color: COLOR_ACCENT,
                    }),
                  ]
                : []),
            ],
            colWidths[5]
          ),
          makeCell([textParagraph(row.rencanaAsesmen || '-', { size: 19 })], colWidths[6]),
        ],
      })
  );

  const matrixTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [headerRow, ...dataRows],
  });

  // Signature block (2 columns)
  const sigWidth = Math.floor(CONTENT_WIDTH / 2);
  const sigTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          makeCell(
            [
              textParagraph('Mengetahui,', { align: AlignmentType.CENTER }),
              textParagraph('Kepala Sekolah', { bold: true, align: AlignmentType.CENTER }),
              textParagraph('', { spaceAfter: 600 }),
              textParagraph(
                signature.namaKepalaSekolah || '..........................................',
                { bold: true, align: AlignmentType.CENTER }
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
              textParagraph(signature.kotaTanggal, { align: AlignmentType.CENTER }),
              textParagraph('Guru SLB / Pendidik', { bold: true, align: AlignmentType.CENTER }),
              textParagraph('', { spaceAfter: 600 }),
              textParagraph(docData.namaGuru || '..........................................', {
                bold: true,
                align: AlignmentType.CENTER,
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
              width: PAGE_WIDTH_LANDSCAPE,
              height: PAGE_HEIGHT_LANDSCAPE,
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: MARGIN,
              right: MARGIN,
              bottom: MARGIN,
              left: MARGIN,
            },
          },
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
          textParagraph(docData.judul, {
            italic: true,
            size: 21,
            color: COLOR_ACCENT,
            align: AlignmentType.CENTER,
            spaceAfter: 180,
          }),
          identityTable,
          textParagraph('', { spaceAfter: 120 }),
          matrixTable,
          ...(docData.catatanPemetaan
            ? [
                textParagraph('Catatan Rasional & Adaptasi Pemetaan ATP:', {
                  bold: true,
                  spaceBefore: 160,
                  spaceAfter: 40,
                }),
                textParagraph(docData.catatanPemetaan, { size: 19, spaceAfter: 140 }),
              ]
            : []),
          textParagraph('', { spaceAfter: 140 }),
          sigTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFileName = `Pemetaan_CP_TP_ATP_${docData.mataPelajaran}_${docData.faseUtama}`
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 80);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
