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
import { AttendanceStatus } from '../types/slb';

export interface MonthlyStudentRecapRow {
  studentId: string;
  studentName: string;
  nisn: string;
  kelas: string;
  hambatanUtama: string;
  hadir: number;
  sakit: number;
  izin: number;
  alpha: number;
  totalHari: number;
  persenHadir: number;
  byDate: Partial<Record<string, AttendanceStatus>>;
}

export interface AttendanceWordExportPayload {
  bulanLabel: string;
  bulanCode: string;
  kelasLabel: string;
  satuanPendidikan: string;
  namaGuru: string;
  nipGuru: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  kotaTanggal: string;
  dates: string[];
  rows: MonthlyStudentRecapRow[];
}

const FONT = 'Times New Roman';
const COLOR_HEADER_BG = 'DCEBF7';
const COLOR_SUB_BG = 'F4F8FC';
const COLOR_BORDER = '1F2937';
const COLOR_TEXT = '111827';
const COLOR_ACCENT = '0F6E56';

// ISO A4 in twips: short edge = 11906 (210mm), long edge = 16838 (297mm).
// docx v9 swaps width & height when orientation === PageOrientation.LANDSCAPE.
const A4_SHORT_EDGE = 11906;
const A4_LONG_EDGE = 16838;
const MARGIN = 850;
const CONTENT_WIDTH = A4_LONG_EDGE - MARGIN * 2;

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

const CELL_MARGIN = { top: 60, bottom: 60, left: 70, right: 70 };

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
      after: options.spaceAfter ?? 30,
      line: 240,
    },
    children: [
      new TextRun({
        text: text || '-',
        font: FONT,
        size: options.size ?? 19,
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
    verticalAlign: options.vAlign || VerticalAlign.CENTER,
    shading: options.shading
      ? { fill: options.shading, type: ShadingType.CLEAR, color: 'auto' }
      : undefined,
    children,
  });
}

export async function exportAttendanceMonthlyToWord(
  payload: AttendanceWordExportPayload
): Promise<void> {
  const displayDates = payload.dates.slice(0, 24);
  const idWidths = [2400, 5169, 2400, 5169];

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
          makeCell([textParagraph(payload.satuanPendidikan || '-')], idWidths[1]),
          makeCell([textParagraph('Bulan / Periode', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(payload.bulanLabel)], idWidths[3]),
        ],
      }),
      new TableRow({
        children: [
          makeCell([textParagraph('Kelas / Rombel', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(payload.kelasLabel || 'Semua Kelas')], idWidths[1]),
          makeCell([textParagraph('Hari Efektif Tercatat', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(`${payload.dates.length} hari pembelajaran`)], idWidths[3]),
        ],
      }),
      new TableRow({
        children: [
          makeCell([textParagraph('Guru Kelas / Pendidik', { bold: true })], idWidths[0], {
            shading: COLOR_SUB_BG,
          }),
          makeCell(
            [
              textParagraph(
                payload.nipGuru
                  ? `${payload.namaGuru} (NIP/NUPTK: ${payload.nipGuru})`
                  : payload.namaGuru
              ),
            ],
            idWidths[1]
          ),
          makeCell([textParagraph('Jumlah Murid', { bold: true })], idWidths[2], {
            shading: COLOR_SUB_BG,
          }),
          makeCell([textParagraph(`${payload.rows.length} peserta didik`)], idWidths[3]),
        ],
      }),
    ],
  });

  // Fixed columns: No, Nama Murid, Kelas & Hambatan, [dates...], H, S, I, A, %
  const noW = 550;
  const namaW = 2600;
  const infoW = 1900;
  const statW = 550; // x4 = 2200
  const pctW = 850;
  const remainingForDates = Math.max(0, CONTENT_WIDTH - (noW + namaW + infoW + statW * 4 + pctW));
  const dateColW =
    displayDates.length > 0 ? Math.floor(remainingForDates / displayDates.length) : 0;

  // Adjust namaW if no dates or rounding remainder exists
  const usedWidth =
    noW + namaW + infoW + statW * 4 + pctW + dateColW * displayDates.length;
  const adjustedNamaW = namaW + (CONTENT_WIDTH - usedWidth);

  const headerCells: TableCell[] = [
    makeCell([textParagraph('No', { bold: true, size: 17, align: AlignmentType.CENTER })], noW, {
      shading: COLOR_HEADER_BG,
    }),
    makeCell([textParagraph('Nama Murid & NISN', { bold: true, size: 17 })], adjustedNamaW, {
      shading: COLOR_HEADER_BG,
    }),
    makeCell([textParagraph('Kelas & Hambatan', { bold: true, size: 17 })], infoW, {
      shading: COLOR_HEADER_BG,
    }),
    ...displayDates.map((d) =>
      makeCell(
        [
          textParagraph(d.slice(8, 10), {
            bold: true,
            size: 15,
            align: AlignmentType.CENTER,
          }),
        ],
        dateColW,
        { shading: COLOR_HEADER_BG }
      )
    ),
    makeCell([textParagraph('H', { bold: true, size: 17, align: AlignmentType.CENTER })], statW, {
      shading: COLOR_HEADER_BG,
    }),
    makeCell([textParagraph('S', { bold: true, size: 17, align: AlignmentType.CENTER })], statW, {
      shading: COLOR_HEADER_BG,
    }),
    makeCell([textParagraph('I', { bold: true, size: 17, align: AlignmentType.CENTER })], statW, {
      shading: COLOR_HEADER_BG,
    }),
    makeCell([textParagraph('A', { bold: true, size: 17, align: AlignmentType.CENTER })], statW, {
      shading: COLOR_HEADER_BG,
    }),
    makeCell([textParagraph('% Hadir', { bold: true, size: 17, align: AlignmentType.CENTER })], pctW, {
      shading: COLOR_HEADER_BG,
    }),
  ];

  const dataRows = payload.rows.map(
    (row, idx) =>
      new TableRow({
        children: [
          makeCell(
            [textParagraph(String(idx + 1), { size: 17, align: AlignmentType.CENTER })],
            noW
          ),
          makeCell(
            [
              textParagraph(row.studentName, { bold: true, size: 17 }),
              ...(row.nisn ? [textParagraph(`NISN: ${row.nisn}`, { size: 15, color: '4B5563' })] : []),
            ],
            adjustedNamaW
          ),
          makeCell(
            [
              textParagraph(row.kelas || '-', { size: 16 }),
              textParagraph(row.hambatanUtama || '-', { size: 15, color: '4B5563' }),
            ],
            infoW
          ),
          ...displayDates.map((d) => {
            const st: AttendanceStatus | '-' = row.byDate[d] ?? '-';
            const color =
              st === 'H'
                ? COLOR_ACCENT
                : st === 'S'
                ? 'B45309'
                : st === 'I'
                ? '0369A1'
                : st === 'A'
                ? 'BE123C'
                : '9CA3AF';
            return makeCell(
              [
                textParagraph(st, {
                  bold: st !== '-',
                  size: 15,
                  color,
                  align: AlignmentType.CENTER,
                }),
              ],
              dateColW
            );
          }),
          makeCell(
            [textParagraph(String(row.hadir), { bold: true, size: 17, align: AlignmentType.CENTER, color: COLOR_ACCENT })],
            statW
          ),
          makeCell(
            [textParagraph(String(row.sakit), { size: 17, align: AlignmentType.CENTER })],
            statW
          ),
          makeCell(
            [textParagraph(String(row.izin), { size: 17, align: AlignmentType.CENTER })],
            statW
          ),
          makeCell(
            [textParagraph(String(row.alpha), { size: 17, align: AlignmentType.CENTER, color: row.alpha > 0 ? 'BE123C' : COLOR_TEXT })],
            statW
          ),
          makeCell(
            [textParagraph(`${row.persenHadir}%`, { bold: true, size: 17, align: AlignmentType.CENTER })],
            pctW
          ),
        ],
      })
  );

  const recapTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [new TableRow({ tableHeader: true, children: headerCells }), ...dataRows],
  });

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
              textParagraph('', { spaceAfter: 560 }),
              textParagraph(
                payload.namaKepalaSekolah || '..........................................',
                { bold: true, align: AlignmentType.CENTER }
              ),
              textParagraph(
                payload.nipKepalaSekolah
                  ? `NIP. ${payload.nipKepalaSekolah}`
                  : 'NIP. ....................................',
                { size: 18, align: AlignmentType.CENTER }
              ),
            ],
            sigWidth
          ),
          makeCell(
            [
              textParagraph(payload.kotaTanggal, { align: AlignmentType.CENTER }),
              textParagraph('Guru SLB / Wali Kelas', { bold: true, align: AlignmentType.CENTER }),
              textParagraph('', { spaceAfter: 560 }),
              textParagraph(payload.namaGuru || '..........................................', {
                bold: true,
                align: AlignmentType.CENTER,
              }),
              textParagraph(
                payload.nipGuru
                  ? `NIP/NUPTK. ${payload.nipGuru}`
                  : 'NIP/NUPTK. ..............................',
                { size: 18, align: AlignmentType.CENTER }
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
              top: MARGIN,
              right: MARGIN,
              bottom: MARGIN,
              left: MARGIN,
            },
          },
        },
        children: [
          textParagraph('REKAPITULASI DAFTAR HADIR PESERTA DIDIK BERKEBUTUHAN KHUSUS', {
            bold: true,
            size: 25,
            align: AlignmentType.CENTER,
            spaceAfter: 30,
          }),
          textParagraph(`${payload.satuanPendidikan || 'Satuan Pendidikan SLB'} · ${payload.bulanLabel}`, {
            italic: true,
            size: 20,
            color: COLOR_ACCENT,
            align: AlignmentType.CENTER,
            spaceAfter: 160,
          }),
          identityTable,
          textParagraph('', { spaceAfter: 100 }),
          recapTable,
          textParagraph(
            'Keterangan: H = Hadir, S = Sakit, I = Izin, A = Tanpa Keterangan (Alpha).',
            { italic: true, size: 17, spaceBefore: 100, spaceAfter: 140 }
          ),
          sigTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFileName = `Daftar_Hadir_SLB_${payload.bulanCode}_${payload.kelasLabel}`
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
