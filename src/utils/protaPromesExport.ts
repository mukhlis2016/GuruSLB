import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageBreak,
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
import {
  PekanEfektifBulan,
  ProtaPromesDoc,
  ProtaPromesRow,
  ProtaPromesWeekCell,
} from '../types/slb';

export interface ProtaPromesExportSignature {
  kotaTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  jabatanPendidik?: string;
}

export interface PromesMonthDef {
  key: string;
  label: string;
  shortLabel: string;
}

export const PROMES_SEM1_MONTHS: PromesMonthDef[] = [
  { key: 'Jul', label: 'Juli', shortLabel: 'Jul' },
  { key: 'Agt', label: 'Agustus', shortLabel: 'Agt' },
  { key: 'Sep', label: 'September', shortLabel: 'Sep' },
  { key: 'Okt', label: 'Oktober', shortLabel: 'Okt' },
  { key: 'Nov', label: 'November', shortLabel: 'Nov' },
  { key: 'Des', label: 'Desember', shortLabel: 'Des' },
];

export const PROMES_SEM2_MONTHS: PromesMonthDef[] = [
  { key: 'Jan', label: 'Januari', shortLabel: 'Jan' },
  { key: 'Feb', label: 'Februari', shortLabel: 'Feb' },
  { key: 'Mar', label: 'Maret', shortLabel: 'Mar' },
  { key: 'Apr', label: 'April', shortLabel: 'Apr' },
  { key: 'Mei', label: 'Mei', shortLabel: 'Mei' },
  { key: 'Jun', label: 'Juni', shortLabel: 'Jun' },
];

export const DEFAULT_PEKAN_EFEKTIF_SEM1: PekanEfektifBulan[] = [
  { bulan: 'Juli', jumlahPekan: 4, pekanTidakEfektif: 2, keterangan: 'Libur akhir tahun & MPLS' },
  { bulan: 'Agustus', jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: 'Pekan belajar efektif' },
  { bulan: 'September', jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Asesmen Tengah Semester' },
  { bulan: 'Oktober', jumlahPekan: 5, pekanTidakEfektif: 0, keterangan: 'Pekan belajar efektif' },
  { bulan: 'November', jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: 'Pekan belajar efektif' },
  { bulan: 'Desember', jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'Asesmen Sumatif Akhir, Rapor & Libur' },
];

export const DEFAULT_PEKAN_EFEKTIF_SEM2: PekanEfektifBulan[] = [
  { bulan: 'Januari', jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Libur awal tahun' },
  { bulan: 'Februari', jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: 'Pekan belajar efektif' },
  { bulan: 'Maret', jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Jeda / Asesmen Tengah Semester' },
  { bulan: 'April', jumlahPekan: 5, pekanTidakEfektif: 2, keterangan: 'Libur Hari Raya' },
  { bulan: 'Mei', jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: 'Pekan belajar efektif' },
  { bulan: 'Juni', jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'Asesmen Sumatif Akhir, Rapor & Libur' },
];

export function computePekanSummary(list: PekanEfektifBulan[], jpPerMinggu: number) {
  const totalPekan = list.reduce((s, x) => s + (Number(x.jumlahPekan) || 0), 0);
  const tidakEfektif = list.reduce((s, x) => s + (Number(x.pekanTidakEfektif) || 0), 0);
  const efektif = Math.max(0, totalPekan - tidakEfektif);
  const jamEfektif = efektif * Math.max(1, Number(jpPerMinggu) || 2);
  return { totalPekan, tidakEfektif, efektif, jamEfektif };
}

/**
 * Automatically distributes each row's `alokasiJp` sequentially across effective calendar weeks
 * of Semester 1 (Jul–Des) and Semester 2 (Jan–Jun).
 */
export function autoSchedulePromesRows(
  rows: ProtaPromesRow[],
  jpPerMinggu: number,
  pekanSem1: PekanEfektifBulan[],
  pekanSem2: PekanEfektifBulan[]
): ProtaPromesRow[] {
  const stepJp = Math.max(1, Number(jpPerMinggu) || 2);

  const buildSlots = (months: PromesMonthDef[], pekanList: PekanEfektifBulan[]) => {
    const slots: { bulan: string; minggu: 1 | 2 | 3 | 4 | 5 }[] = [];
    months.forEach((m, idx) => {
      const conf = pekanList[idx];
      const totalW = Math.max(1, Math.min(5, Number(conf?.jumlahPekan) || 4));
      const nonEff = Math.max(0, Math.min(totalW, Number(conf?.pekanTidakEfektif) || 0));
      const effCount = Math.max(0, totalW - nonEff);
      if (effCount === 0) return;

      // In first month (Juli / Januari), skip leading non-effective weeks (e.g. MPLS/holiday);
      // in last month (Desember / Juni), place effective weeks at the start of the month.
      const startWeek = idx === 0 ? Math.min(5, nonEff + 1) : 1;
      for (let i = 0; i < effCount; i++) {
        const w = startWeek + i;
        if (w >= 1 && w <= 5) {
          slots.push({ bulan: m.key, minggu: w as 1 | 2 | 3 | 4 | 5 });
        }
      }
    });
    if (slots.length === 0) {
      for (const m of months) {
        for (let w = 1; w <= 4; w++) {
          slots.push({ bulan: m.key, minggu: w as 1 | 2 | 3 | 4 | 5 });
        }
      }
    }
    return slots;
  };

  const slotsSem1 = buildSlots(PROMES_SEM1_MONTHS, pekanSem1);
  const slotsSem2 = buildSlots(PROMES_SEM2_MONTHS, pekanSem2);

  let cursor1 = 0;
  let remCap1 = stepJp;
  let cursor2 = 0;
  let remCap2 = stepJp;

  return rows.map((row) => {
    const isSem2 = row.semester === '2';
    const slots = isSem2 ? slotsSem2 : slotsSem1;
    let remaining = Math.max(1, Number(row.alokasiJp) || 2);
    const cells: ProtaPromesWeekCell[] = [];

    const addCellJp = (slot: { bulan: string; minggu: 1 | 2 | 3 | 4 | 5 }, amount: number) => {
      const existing = cells.find((c) => c.bulan === slot.bulan && c.minggu === slot.minggu);
      if (existing) {
        existing.jp += amount;
      } else {
        cells.push({ bulan: slot.bulan, minggu: slot.minggu, jp: amount });
      }
    };

    while (remaining > 0) {
      if (isSem2) {
        if (cursor2 >= slots.length) {
          addCellJp(slots[slots.length - 1], remaining);
          remaining = 0;
        } else {
          const take = Math.min(remaining, remCap2);
          addCellJp(slots[cursor2], take);
          remaining -= take;
          remCap2 -= take;
          if (remCap2 <= 0) {
            cursor2 += 1;
            remCap2 = stepJp;
          }
        }
      } else {
        if (cursor1 >= slots.length) {
          addCellJp(slots[slots.length - 1], remaining);
          remaining = 0;
        } else {
          const take = Math.min(remaining, remCap1);
          addCellJp(slots[cursor1], take);
          remaining -= take;
          remCap1 -= take;
          if (remCap1 <= 0) {
            cursor1 += 1;
            remCap1 = stepJp;
          }
        }
      }
    }

    return {
      ...row,
      jadwalMinggu: cells,
    };
  });
}

// ==================== WORD (.DOCX) EXPORT CONSTANTS & HELPERS ====================
const FONT = 'Times New Roman';
const COLOR_HEADER_BG = 'DCEBF7';
const COLOR_SUB_BG = 'F4F8FC';
const COLOR_ACCENT_BG = 'E6F4EF';
const COLOR_BORDER = '1F2937';
const COLOR_TEXT = '111827';
const COLOR_MUTED = '4B5563';
const COLOR_ACCENT = '0F6E56';

// ISO A4 in twips: 210mm = 11906 twips, 297mm = 16838 twips.
// docx v9 swaps width & height when orientation === PageOrientation.LANDSCAPE.
const A4_SHORT_EDGE = 11906;
const A4_LONG_EDGE = 16838;
const MARGIN_LR = 760; // ~1.34 cm
const MARGIN_TB = 760;
const CONTENT_WIDTH = A4_LONG_EDGE - MARGIN_LR * 2; // 15318 twips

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

const CELL_MARGIN = { top: 70, bottom: 70, left: 90, right: 90 };
const COMPACT_MARGIN = { top: 45, bottom: 45, left: 30, right: 30 };

function pText(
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
      after: options.spaceAfter ?? 30,
      line: 230,
    },
    children: [
      new TextRun({
        text: text || '-',
        font: FONT,
        size: options.size ?? 19,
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
  options: {
    shading?: string;
    vAlign?: 'top' | 'center' | 'bottom';
    colSpan?: number;
    rowSpan?: number;
    compact?: boolean;
  } = {}
): TableCell {
  return new TableCell({
    columnSpan: options.colSpan,
    rowSpan: options.rowSpan,
    width: { size: width, type: WidthType.DXA },
    margins: options.compact ? COMPACT_MARGIN : CELL_MARGIN,
    verticalAlign: options.vAlign || VerticalAlign.TOP,
    shading: options.shading
      ? { fill: options.shading, type: ShadingType.CLEAR, color: 'auto' }
      : undefined,
    children,
  });
}

function buildIdentityTable(docData: ProtaPromesDoc, subtitleScope: string): Table {
  const idWidths = [2450, 5209, 2450, 5209];
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Satuan Pendidikan', { bold: true })], idWidths[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(docData.satuanPendidikan || '-')], idWidths[1]),
          makeCell([pText('Tahun Pelajaran', { bold: true })], idWidths[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(`${docData.tahunPelajaran || '-'} · ${subtitleScope}`)], idWidths[3]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Mata Pelajaran', { bold: true })], idWidths[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(docData.mataPelajaran || '-')], idWidths[1]),
          makeCell([pText('Jenjang / Fase / Kelas', { bold: true })], idWidths[2], { shading: COLOR_SUB_BG }),
          makeCell(
            [
              pText(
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
          makeCell([pText('Nama Pendidik', { bold: true })], idWidths[0], { shading: COLOR_SUB_BG }),
          makeCell(
            [
              pText(
                docData.nipGuru
                  ? `${docData.namaGuru} (NIP/NUPTK: ${docData.nipGuru})`
                  : docData.namaGuru || '-'
              ),
            ],
            idWidths[1]
          ),
          makeCell([pText('Alokasi Waktu / Pekan', { bold: true })], idWidths[2], { shading: COLOR_SUB_BG }),
          makeCell(
            [
              pText(
                `${docData.jpPerMinggu} JP/Pekan · Total ${docData.totalJpTahun} JP (Sem 1: ${docData.totalJpSem1} JP · Sem 2: ${docData.totalJpSem2} JP)`
              ),
            ],
            idWidths[3]
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Sasaran Murid / Rombel', { bold: true })], idWidths[0], { shading: COLOR_SUB_BG }),
          makeCell(
            [
              pText(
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
}

function buildSignatureTable(
  docData: ProtaPromesDoc,
  signature: ProtaPromesExportSignature
): Table {
  const sigWidth = Math.floor(CONTENT_WIDTH / 2);
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell(
            [
              pText('Mengetahui,', { align: AlignmentType.CENTER, spaceAfter: 20 }),
              pText('Kepala Sekolah', { bold: true, align: AlignmentType.CENTER, spaceAfter: 20 }),
              pText(' ', { spaceAfter: 660 }),
              pText(
                signature.namaKepalaSekolah || '..........................................',
                {
                  bold: true,
                  underline: Boolean(signature.namaKepalaSekolah),
                  align: AlignmentType.CENTER,
                  spaceAfter: 20,
                }
              ),
              pText(
                signature.nipKepalaSekolah
                  ? `NIP. ${signature.nipKepalaSekolah}`
                  : 'NIP. ....................................',
                { size: 18, align: AlignmentType.CENTER }
              ),
            ],
            sigWidth
          ),
          makeCell(
            [
              pText(signature.kotaTanggal, { align: AlignmentType.CENTER, spaceAfter: 20 }),
              pText(signature.jabatanPendidik || 'Guru SLB / Pendidik', {
                bold: true,
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              pText(' ', { spaceAfter: 660 }),
              pText(docData.namaGuru || '..........................................', {
                bold: true,
                underline: Boolean(docData.namaGuru),
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              pText(
                docData.nipGuru
                  ? `NIP/NUPTK. ${docData.nipGuru}`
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
}

function buildProtaElements(
  docData: ProtaPromesDoc,
  signature: ProtaPromesExportSignature
): (Paragraph | Table)[] {
  // 8 columns totaling 15318 twips:
  // No | Sem | Elemen / CP | Lingkup Materi | Tujuan Pembelajaran (TP) | Alur Tujuan Pembelajaran (ATP) | JP | Keterangan
  const w = [580, 720, 2100, 1950, 3250, 3150, 820, 2748];

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell([pText('No', { bold: true, size: 18, align: AlignmentType.CENTER })], w[0], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Sem', { bold: true, size: 18, align: AlignmentType.CENTER })], w[1], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Elemen & CP', { bold: true, size: 18, align: AlignmentType.CENTER })], w[2], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Lingkup Materi', { bold: true, size: 18, align: AlignmentType.CENTER })], w[3], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Tujuan Pembelajaran (TP)', { bold: true, size: 18, align: AlignmentType.CENTER })], w[4], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Alur Tujuan Pembelajaran (ATP)', { bold: true, size: 18, align: AlignmentType.CENTER })], w[5], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Alokasi JP', { bold: true, size: 18, align: AlignmentType.CENTER })], w[6], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
      makeCell([pText('Keterangan / PPI', { bold: true, size: 18, align: AlignmentType.CENTER })], w[7], {
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
      }),
    ],
  });

  const sortedRows = [...docData.rows].sort((a, b) => {
    if (a.semester !== b.semester) return a.semester.localeCompare(b.semester);
    return a.urutan - b.urutan;
  });

  const bodyRows = sortedRows.map(
    (row, idx) =>
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText(String(idx + 1), { bold: true, size: 18, align: AlignmentType.CENTER })], w[0]),
          makeCell([pText(`Sem ${row.semester}`, { bold: true, size: 17, color: COLOR_ACCENT, align: AlignmentType.CENTER })], w[1]),
          makeCell(
            [
              pText(row.elemen || '-', { bold: true, size: 17 }),
              pText(`${row.cpKode ? `[${row.cpKode}] ` : ''}Fase ${row.faseCp}`, {
                size: 16,
                color: COLOR_ACCENT,
              }),
              ...(row.cpTeks
                ? [pText(row.cpTeks.length > 160 ? `${row.cpTeks.slice(0, 157)}...` : row.cpTeks, { size: 16, color: COLOR_MUTED })]
                : []),
            ],
            w[2]
          ),
          makeCell([pText(row.lingkupMateri || '-', { size: 18 })], w[3]),
          makeCell([pText(row.rumusanTp || '-', { size: 18 })], w[4]),
          makeCell(
            [
              pText(row.kodeAtp || `ATP.${idx + 1}`, { bold: true, size: 17, color: COLOR_ACCENT }),
              pText(row.alurAtp || row.rumusanTp || '-', { size: 18 }),
            ],
            w[5]
          ),
          makeCell([pText(`${row.alokasiJp} JP`, { bold: true, size: 18, align: AlignmentType.CENTER })], w[6]),
          makeCell([pText(row.keterangan || '-', { size: 17 })], w[7]),
        ],
      })
  );

  const totalRow = new TableRow({
    cantSplit: true,
    children: [
      makeCell(
        [
          pText(
            `TOTAL ALOKASI WAKTU 1 TAHUN PELAJARAN (Semester 1: ${docData.totalJpSem1} JP · Semester 2: ${docData.totalJpSem2} JP)`,
            { bold: true, size: 18, align: AlignmentType.RIGHT }
          ),
        ],
        w[0] + w[1] + w[2] + w[3] + w[4] + w[5],
        { colSpan: 6, shading: COLOR_SUB_BG }
      ),
      makeCell(
        [pText(`${docData.totalJpTahun} JP`, { bold: true, size: 19, color: COLOR_ACCENT, align: AlignmentType.CENTER })],
        w[6],
        { shading: COLOR_ACCENT_BG }
      ),
      makeCell([pText(`${sortedRows.length} Butir ATP`, { bold: true, size: 17, align: AlignmentType.CENTER })], w[7], {
        shading: COLOR_SUB_BG,
      }),
    ],
  });

  const protaTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [headerRow, ...bodyRows, totalRow],
  });

  return [
    pText('PROGRAM TAHUNAN (PROTA) PENDIDIKAN KHUSUS', {
      bold: true,
      size: 26,
      align: AlignmentType.CENTER,
      spaceAfter: 30,
    }),
    pText(docData.judul || `Program Tahunan ${docData.mataPelajaran} — Fase ${docData.faseUtama}`, {
      italic: true,
      size: 20,
      color: COLOR_ACCENT,
      align: AlignmentType.CENTER,
      spaceAfter: 90,
    }),
    new Paragraph({
      border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: COLOR_ACCENT } },
      spacing: { after: 140 },
      children: [],
    }),
    pText('A. IDENTITAS PROGRAM TAHUNAN', { bold: true, size: 20, color: COLOR_ACCENT, spaceAfter: 70 }),
    buildIdentityTable(docData, 'Semester 1 & 2 (1 Tahun)'),
    pText('B. MATRIKS PROGRAM TAHUNAN BERBASIS CP, TP, DAN ATP', {
      bold: true,
      size: 20,
      color: COLOR_ACCENT,
      spaceBefore: 160,
      spaceAfter: 70,
    }),
    protaTable,
    ...(docData.catatanProgram
      ? [
          pText('C. CATATAN PELAKSANAAN & ADAPTASI PPI', {
            bold: true,
            size: 20,
            color: COLOR_ACCENT,
            spaceBefore: 140,
            spaceAfter: 50,
          }),
          pText(docData.catatanProgram, { size: 18, spaceAfter: 100 }),
        ]
      : []),
    pText(' ', { spaceAfter: 120 }),
    buildSignatureTable(docData, signature),
  ];
}

function buildPromesElements(
  docData: ProtaPromesDoc,
  semester: '1' | '2',
  signature: ProtaPromesExportSignature
): (Paragraph | Table)[] {
  const months = semester === '1' ? PROMES_SEM1_MONTHS : PROMES_SEM2_MONTHS;
  const pekanList = semester === '1' ? docData.pekanEfektifSem1 : docData.pekanEfektifSem2;
  const semLabel = semester === '1' ? 'SEMESTER 1 (GANJIL)' : 'SEMESTER 2 (GENAP)';
  const semRows = docData.rows
    .filter((r) => r.semester === semester)
    .sort((a, b) => a.urutan - b.urutan);
  const summary = computePekanSummary(pekanList, docData.jpPerMinggu);
  const semTotalJp = semRows.reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0);

  // 1. Analisis Pekan Efektif Table (5 cols totaling 15318)
  const peW = [2400, 1750, 2150, 1950, 7068];
  const pekanTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell([pText('Bulan', { bold: true, size: 17, align: AlignmentType.CENTER })], peW[0], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Jumlah Pekan', { bold: true, size: 17, align: AlignmentType.CENTER })], peW[1], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Pekan Tidak Efektif', { bold: true, size: 17, align: AlignmentType.CENTER })], peW[2], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Pekan Efektif', { bold: true, size: 17, align: AlignmentType.CENTER })], peW[3], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Keterangan Kalender Pendidikan', { bold: true, size: 17, align: AlignmentType.CENTER })], peW[4], { shading: COLOR_HEADER_BG }),
        ],
      }),
      ...pekanList.map((p) => {
        const eff = Math.max(0, (Number(p.jumlahPekan) || 0) - (Number(p.pekanTidakEfektif) || 0));
        return new TableRow({
          cantSplit: true,
          children: [
            makeCell([pText(p.bulan, { bold: true, size: 17 })], peW[0], { compact: true }),
            makeCell([pText(String(p.jumlahPekan), { size: 17, align: AlignmentType.CENTER })], peW[1], { compact: true }),
            makeCell([pText(String(p.pekanTidakEfektif), { size: 17, align: AlignmentType.CENTER })], peW[2], { compact: true }),
            makeCell([pText(String(eff), { bold: true, size: 17, color: COLOR_ACCENT, align: AlignmentType.CENTER })], peW[3], { compact: true }),
            makeCell([pText(p.keterangan || '-', { size: 17 })], peW[4], { compact: true }),
          ],
        });
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('JUMLAH', { bold: true, size: 17, align: AlignmentType.CENTER })], peW[0], { shading: COLOR_SUB_BG, compact: true }),
          makeCell([pText(String(summary.totalPekan), { bold: true, size: 17, align: AlignmentType.CENTER })], peW[1], { shading: COLOR_SUB_BG, compact: true }),
          makeCell([pText(String(summary.tidakEfektif), { bold: true, size: 17, align: AlignmentType.CENTER })], peW[2], { shading: COLOR_SUB_BG, compact: true }),
          makeCell([pText(String(summary.efektif), { bold: true, size: 17, color: COLOR_ACCENT, align: AlignmentType.CENTER })], peW[3], { shading: COLOR_ACCENT_BG, compact: true }),
          makeCell(
            [
              pText(
                `Jam Efektif: ${summary.efektif} pekan × ${docData.jpPerMinggu} JP = ${summary.jamEfektif} JP (Terjadwal di ATP: ${semTotalJp} JP)`,
                { bold: true, size: 17 }
              ),
            ],
            peW[4],
            { shading: COLOR_SUB_BG, compact: true }
          ),
        ],
      }),
    ],
  });

  // 2. Main Promes Matrix Table:
  // Fixed columns: No (480) + Elemen/Materi (2050) + TP/ATP (4168) + JP (620) = 7318 twips
  // Calendar columns: 6 months × 5 weeks = 30 columns × 266 twips = 7980 twips (last week +20 => total 8000 => grand total 15318)
  const wNo = 480;
  const wMat = 2050;
  const wTp = 4168;
  const wJp = 620;
  const wWeek = 266;
  const wMonthSpan = wWeek * 5; // 1330
  const wLastWeek = 266 + (CONTENT_WIDTH - (wNo + wMat + wTp + wJp + wWeek * 30)); // absorbs remaining 20 twips

  const getWeekWidth = (mIdx: number, wIdx: number) =>
    mIdx === 5 && wIdx === 4 ? wLastWeek : wWeek;

  const headerRow1 = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell([pText('No', { bold: true, size: 16, align: AlignmentType.CENTER })], wNo, {
        rowSpan: 2,
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
        compact: true,
      }),
      makeCell([pText('Elemen & Materi', { bold: true, size: 16, align: AlignmentType.CENTER })], wMat, {
        rowSpan: 2,
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
        compact: true,
      }),
      makeCell([pText('Tujuan Pembelajaran (TP) & Alur ATP', { bold: true, size: 16, align: AlignmentType.CENTER })], wTp, {
        rowSpan: 2,
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
        compact: true,
      }),
      makeCell([pText('JP', { bold: true, size: 16, align: AlignmentType.CENTER })], wJp, {
        rowSpan: 2,
        shading: COLOR_HEADER_BG,
        vAlign: VerticalAlign.CENTER,
        compact: true,
      }),
      ...months.map((m, mIdx) =>
        makeCell([pText(m.label, { bold: true, size: 16, align: AlignmentType.CENTER })], mIdx === 5 ? wMonthSpan + (wLastWeek - wWeek) : wMonthSpan, {
          colSpan: 5,
          shading: COLOR_HEADER_BG,
          vAlign: VerticalAlign.CENTER,
          compact: true,
        })
      ),
    ],
  });

  const headerRow2 = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: months.flatMap((m, mIdx) =>
      [1, 2, 3, 4, 5].map((wNum, wIdx) =>
        makeCell([pText(String(wNum), { bold: true, size: 14, align: AlignmentType.CENTER })], getWeekWidth(mIdx, wIdx), {
          shading: COLOR_SUB_BG,
          vAlign: VerticalAlign.CENTER,
          compact: true,
        })
      )
    ),
  });

  const dataRows =
    semRows.length > 0
      ? semRows.map((row, idx) => {
          const weekCells = months.flatMap((m, mIdx) =>
            ([1, 2, 3, 4, 5] as const).map((wNum, wIdx) => {
              const found = (row.jadwalMinggu || []).find(
                (c) => c.bulan === m.key && c.minggu === wNum && c.jp > 0
              );
              return makeCell(
                [
                  pText(found ? String(found.jp) : '', {
                    bold: Boolean(found),
                    size: 14,
                    color: found ? COLOR_ACCENT : COLOR_MUTED,
                    align: AlignmentType.CENTER,
                    spaceAfter: 0,
                  }),
                ],
                getWeekWidth(mIdx, wIdx),
                {
                  shading: found ? COLOR_ACCENT_BG : undefined,
                  vAlign: VerticalAlign.CENTER,
                  compact: true,
                }
              );
            })
          );

          return new TableRow({
            cantSplit: true,
            children: [
              makeCell([pText(String(idx + 1), { bold: true, size: 16, align: AlignmentType.CENTER })], wNo, { compact: true }),
              makeCell(
                [
                  pText(row.elemen || '-', { bold: true, size: 15, color: COLOR_ACCENT }),
                  pText(row.lingkupMateri || '-', { size: 16 }),
                ],
                wMat,
                { compact: true }
              ),
              makeCell(
                [
                  pText(`${row.kodeAtp || `ATP.${idx + 1}`} — ${row.rumusanTp || '-'}`, { size: 16 }),
                  ...(row.keterangan
                    ? [pText(`Catatan: ${row.keterangan}`, { italic: true, size: 14, color: COLOR_MUTED })]
                    : []),
                ],
                wTp,
                { compact: true }
              ),
              makeCell([pText(String(row.alokasiJp), { bold: true, size: 16, align: AlignmentType.CENTER })], wJp, {
                vAlign: VerticalAlign.CENTER,
                compact: true,
              }),
              ...weekCells,
            ],
          });
        })
      : [
          new TableRow({
            children: [
              makeCell(
                [
                  pText(`Belum ada butir TP/ATP yang dijadwalkan pada ${semLabel}.`, {
                    italic: true,
                    size: 17,
                    color: COLOR_MUTED,
                    align: AlignmentType.CENTER,
                  }),
                ],
                CONTENT_WIDTH,
                { colSpan: 34 }
              ),
            ],
          }),
        ];

  const totalRow = new TableRow({
    cantSplit: true,
    children: [
      makeCell(
        [pText(`TOTAL JP ${semLabel}`, { bold: true, size: 16, align: AlignmentType.RIGHT })],
        wNo + wMat + wTp,
        { colSpan: 3, shading: COLOR_SUB_BG, compact: true }
      ),
      makeCell(
        [pText(String(semTotalJp), { bold: true, size: 17, color: COLOR_ACCENT, align: AlignmentType.CENTER })],
        wJp,
        { shading: COLOR_ACCENT_BG, compact: true }
      ),
      ...months.flatMap((m, mIdx) =>
        ([1, 2, 3, 4, 5] as const).map((wNum, wIdx) => {
          const sumW = semRows.reduce((acc, r) => {
            const c = (r.jadwalMinggu || []).find((x) => x.bulan === m.key && x.minggu === wNum);
            return acc + (c ? Number(c.jp) || 0 : 0);
          }, 0);
          return makeCell(
            [
              pText(sumW > 0 ? String(sumW) : '', {
                bold: sumW > 0,
                size: 13,
                color: sumW > 0 ? COLOR_ACCENT : COLOR_MUTED,
                align: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
            getWeekWidth(mIdx, wIdx),
            { shading: COLOR_SUB_BG, vAlign: VerticalAlign.CENTER, compact: true }
          );
        })
      ),
    ],
  });

  const promesTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [headerRow1, headerRow2, ...dataRows, totalRow],
  });

  return [
    pText(`PROGRAM SEMESTER (PROMES) — ${semLabel}`, {
      bold: true,
      size: 26,
      align: AlignmentType.CENTER,
      spaceAfter: 30,
    }),
    pText(
      `${docData.mataPelajaran} · ${docData.jenjang} Fase ${docData.faseUtama} · Tahun Pelajaran ${docData.tahunPelajaran}`,
      {
        italic: true,
        size: 20,
        color: COLOR_ACCENT,
        align: AlignmentType.CENTER,
        spaceAfter: 90,
      }
    ),
    new Paragraph({
      border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: COLOR_ACCENT } },
      spacing: { after: 140 },
      children: [],
    }),
    pText('A. IDENTITAS PROGRAM SEMESTER', { bold: true, size: 20, color: COLOR_ACCENT, spaceAfter: 70 }),
    buildIdentityTable(docData, semester === '1' ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)'),
    pText('B. ANALISIS PEKAN EFEKTIF', {
      bold: true,
      size: 20,
      color: COLOR_ACCENT,
      spaceBefore: 140,
      spaceAfter: 60,
    }),
    pekanTable,
    pText('C. DISTRIBUSI ALOKASI WAKTU & MATRIKS PELAKSANAAN MINGGUAN', {
      bold: true,
      size: 20,
      color: COLOR_ACCENT,
      spaceBefore: 150,
      spaceAfter: 60,
    }),
    promesTable,
    pText(' ', { spaceAfter: 120 }),
    buildSignatureTable(docData, signature),
  ];
}

async function saveDocxFile(
  children: (Paragraph | Table)[],
  footerTitle: string,
  fileName: string
): Promise<void> {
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
                    text: `${footerTitle} · Halaman `,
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
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = fileName.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 95);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportProtaToWord(
  docData: ProtaPromesDoc,
  signature: ProtaPromesExportSignature
): Promise<void> {
  await saveDocxFile(
    buildProtaElements(docData, signature),
    `${docData.satuanPendidikan || 'SLB'} · Program Tahunan (Prota)`,
    `PROTA_${docData.mataPelajaran}_Fase_${docData.faseUtama}_${docData.tahunPelajaran}`
  );
}

export async function exportPromesToWord(
  docData: ProtaPromesDoc,
  semester: '1' | '2',
  signature: ProtaPromesExportSignature
): Promise<void> {
  await saveDocxFile(
    buildPromesElements(docData, semester, signature),
    `${docData.satuanPendidikan || 'SLB'} · Program Semester ${semester}`,
    `PROMES_Sem${semester}_${docData.mataPelajaran}_Fase_${docData.faseUtama}_${docData.tahunPelajaran}`
  );
}

export async function exportProtaPromesBundleToWord(
  docData: ProtaPromesDoc,
  signature: ProtaPromesExportSignature
): Promise<void> {
  const children: (Paragraph | Table)[] = [
    ...buildProtaElements(docData, signature),
    new Paragraph({ children: [new PageBreak()] }),
    ...buildPromesElements(docData, '1', signature),
    new Paragraph({ children: [new PageBreak()] }),
    ...buildPromesElements(docData, '2', signature),
  ];

  await saveDocxFile(
    children,
    `${docData.satuanPendidikan || 'SLB'} · Prota & Promes`,
    `PROTA_PROMES_${docData.mataPelajaran}_Fase_${docData.faseUtama}_${docData.tahunPelajaran}`
  );
}
