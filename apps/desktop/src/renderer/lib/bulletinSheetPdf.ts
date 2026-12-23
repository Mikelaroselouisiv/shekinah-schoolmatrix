import { jsPDF } from "jspdf";
import { preschoolBlocks, type PreschoolNavSubject } from "@/lib/preschoolNav";

export type BulletinSchool = {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
};

export type SheetStudent = {
  id: string;
  first_name: string;
  last_name: string;
  room_id?: string | null;
  room_name?: string | null;
  decision?: string | null;
};

export type SheetPeriod = { id: string; name: string };
export type SheetSubject = {
  id: string;
  name: string;
  section?: string | null;
  preschool_group?: string | null;
};

type GradeCell = {
  period_id: string;
  coefficient?: number;
  grade_value?: number | null;
  has_grade?: boolean;
};

export type SchoolResults = {
  subjects?: { subject_id: string; subject_name?: string; periods?: GradeCell[] }[];
};

export type PreschoolResults = {
  cells?: Record<string, { level?: string; frequency?: string; observation?: string }>;
  appreciations?: { period_id: string; text?: string | null }[];
};

type Identity = {
  lastName: string;
  firstName: string;
  className: string;
  roomName: string;
  decision: string;
};

export type SchoolSheet = {
  identity: Identity;
  periodLabels: string[];
  subjects: { name: string; coefficient: number | null; points: (number | null)[] }[];
  pointTotals: (number | null)[];
  coefficientTotal: number | null;
  averages: (number | null)[];
  places: (number | null)[];
  effectif: number;
  moyenneGenerale: number | null;
  placeGenerale: number | null;
  moyenneClasse: number | null;
};

export type PreschoolRow = {
  kind: "block" | "group" | "item" | "skill";
  name: string;
  marks: string[];
};

export type PreschoolSheet = {
  identity: Identity;
  periodLabels: string[];
  rows: PreschoolRow[];
  appreciations: { label: string; text: string }[];
};

type Page =
  | { type: "school"; sheet: SchoolSheet }
  | { type: "preschool"; sheet: PreschoolSheet };

type DrawCtx = {
  doc: jsPDF;
  school: BulletinSchool | null;
  logo: string | null;
  yearName: string;
  subtitle: string;
};

const FONT = 10;
const HEAD_FONT = 10;

function pdfText(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00A0/g, " ");
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmtPoints(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "";
  const r = round2(n);
  return Number.isInteger(r) ? String(r) : String(r);
}

function fmtAvg(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "";
  return round2(n).toFixed(2);
}

function ranksOf(scores: { id: string; score: number | null }[]): Map<string, number> {
  const ranked = scores
    .filter((s): s is { id: string; score: number } => s.score != null)
    .map((s) => ({ ...s, score: round2(s.score) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const out = new Map<string, number>();
  let last: number | null = null;
  let place = 0;
  ranked.forEach((row, index) => {
    if (last == null || row.score !== last) {
      place = index + 1;
      last = row.score;
    }
    out.set(row.id, place);
  });
  return out;
}

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((s, n) => s + n, 0) / values.length;
}

function periodLabels(periods: SheetPeriod[]): string[] {
  if (periods.length === 1) return [periods[0].name || "Cont. 1"];
  return periods.map((_, i) => `Cont. ${i + 1}`);
}

function schoolNumbers(
  result: SchoolResults | undefined,
  subjects: SheetSubject[],
  periods: SheetPeriod[],
): {
  rows: { name: string; coefficient: number | null; points: (number | null)[] }[];
  coefficientTotal: number | null;
  pointTotals: (number | null)[];
  averages: (number | null)[];
} {
  const byId = new Map((result?.subjects ?? []).map((s) => [s.subject_id, s]));
  const rows = subjects.map((subject) => {
    const found = byId.get(subject.id);
    const grades = found?.periods ?? [];
    let coefficient: number | null = null;
    const points = periods.map((period) => {
      const grade = grades.find((g) => g.period_id === period.id);
      const coef = Number(grade?.coefficient);
      if (coefficient == null && coef > 0) coefficient = coef;
      if (!grade?.has_grade || grade.grade_value == null) return null;
      return Number(grade.grade_value);
    });
    return { name: subject.name, coefficient, points };
  });
  const counted = rows.filter((row) => row.coefficient != null && row.coefficient > 0);
  const coefficientTotal = counted.reduce((s, row) => s + (row.coefficient ?? 0), 0);
  const pointTotals = periods.map((_, index) => {
    const any = counted.some((row) => row.points[index] != null);
    if (!any) return null;
    return counted.reduce((s, row) => s + (row.points[index] ?? 0), 0);
  });
  const averages = pointTotals.map((points) =>
    points == null || !(coefficientTotal > 0) ? null : (points / coefficientTotal) * 10,
  );
  return {
    rows,
    coefficientTotal: coefficientTotal > 0 ? coefficientTotal : null,
    pointTotals,
    averages,
  };
}

function groupKey(student: SheetStudent): string {
  return student.room_id || student.room_name?.trim() || "__sans_salle__";
}

export function composeSchoolSheets(args: {
  className: string;
  students: SheetStudent[];
  pickedIds: string[];
  periods: SheetPeriod[];
  subjects: SheetSubject[];
  results: Map<string, SchoolResults>;
  decisionLabel: (value?: string | null) => string;
}): SchoolSheet[] {
  const labels = periodLabels(args.periods);
  const computed = new Map<string, ReturnType<typeof schoolNumbers> & { generale: number | null }>();
  for (const student of args.students) {
    const numbers = schoolNumbers(args.results.get(student.id), args.subjects, args.periods);
    const generale = mean(numbers.averages.filter((n): n is number => n != null));
    computed.set(student.id, { ...numbers, generale });
  }

  const groups = new Map<string, SheetStudent[]>();
  for (const student of args.students) {
    const key = groupKey(student);
    const list = groups.get(key) ?? [];
    list.push(student);
    groups.set(key, list);
  }

  const placeByStudent = new Map<string, { places: (number | null)[]; generale: number | null; classe: number | null; effectif: number }>();
  for (const group of groups.values()) {
    const periodPlaces = args.periods.map((_, index) =>
      ranksOf(group.map((student) => ({ id: student.id, score: computed.get(student.id)?.averages[index] ?? null }))),
    );
    const generalPlaces = ranksOf(group.map((student) => ({ id: student.id, score: computed.get(student.id)?.generale ?? null })));
    const classe = mean(
      group
        .map((student) => computed.get(student.id)?.generale)
        .filter((n): n is number => n != null),
    );
    for (const student of group) {
      placeByStudent.set(student.id, {
        places: periodPlaces.map((map) => map.get(student.id) ?? null),
        generale: generalPlaces.get(student.id) ?? null,
        classe,
        effectif: group.length,
      });
    }
  }

  const picked = new Set(args.pickedIds);
  return args.students
    .filter((student) => picked.has(student.id))
    .map((student) => {
      const numbers = computed.get(student.id)!;
      const place = placeByStudent.get(student.id)!;
      return {
        identity: {
          lastName: student.last_name,
          firstName: student.first_name,
          className: args.className,
          roomName: student.room_name?.trim() || "",
          decision: args.decisionLabel(student.decision),
        },
        periodLabels: labels,
        subjects: numbers.rows,
        pointTotals: numbers.pointTotals,
        coefficientTotal: numbers.coefficientTotal,
        averages: numbers.averages,
        places: place.places,
        effectif: place.effectif,
        moyenneGenerale: numbers.generale,
        placeGenerale: place.generale,
        moyenneClasse: place.classe,
      };
    })
    .sort((a, b) => {
      const ag = a.moyenneGenerale ?? -1;
      const bg = b.moyenneGenerale ?? -1;
      if (bg !== ag) return bg - ag;
      return a.identity.lastName.localeCompare(b.identity.lastName, "fr");
    });
}

function preschoolRows(
  subjects: SheetSubject[],
  marksOf: (subjectId: string) => string[],
): PreschoolRow[] {
  const nav: PreschoolNavSubject[] = subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    section: subject.section,
    preschool_group: subject.preschool_group,
  }));
  const rows: PreschoolRow[] = [];
  for (const block of preschoolBlocks(nav)) {
    rows.push({ kind: "block", name: block.section, marks: [] });
    for (const competency of block.competencies) {
      if (competency.items.length) {
        rows.push({ kind: "group", name: competency.label, marks: [] });
        for (const item of competency.items) {
          rows.push({ kind: "item", name: item.name, marks: marksOf(item.id) });
        }
      } else if (competency.subjectId) {
        rows.push({ kind: "skill", name: competency.label, marks: marksOf(competency.subjectId) });
      }
    }
  }
  return rows;
}

export function composePreschoolSheets(args: {
  className: string;
  students: SheetStudent[];
  pickedIds: string[];
  periods: SheetPeriod[];
  subjects: SheetSubject[];
  results: Map<string, PreschoolResults>;
  mark: (cell?: { level?: string; frequency?: string; observation?: string }) => string;
  decisionLabel: (value?: string | null) => string;
}): PreschoolSheet[] {
  const labels = periodLabels(args.periods);
  const picked = new Set(args.pickedIds);
  return args.students
    .filter((student) => picked.has(student.id))
    .map((student) => {
      const found = args.results.get(student.id);
      const cells = found?.cells ?? {};
      const byPeriod = new Map((found?.appreciations ?? []).map((item) => [item.period_id, item.text?.trim() || ""]));
      return {
        identity: {
          lastName: student.last_name,
          firstName: student.first_name,
          className: args.className,
          roomName: student.room_name?.trim() || "",
          decision: args.decisionLabel(student.decision),
        },
        periodLabels: labels,
        rows: preschoolRows(args.subjects, (subjectId) =>
          args.periods.map((period) => args.mark(cells[`${subjectId}:${period.id}`])),
        ),
        appreciations: args.periods.map((period, index) => ({
          label: args.periods.length > 1 ? labels[index] : "",
          text: byPeriod.get(period.id) || "",
        })),
      };
    })
    .sort((a, b) => a.identity.lastName.localeCompare(b.identity.lastName, "fr") || a.identity.firstName.localeCompare(b.identity.firstName, "fr"));
}

async function loadLogo(url?: string | null): Promise<string | null> {
  if (!url || typeof document === "undefined") return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            const max = 180;
            const scale = Math.min(max / (img.width || 1), max / (img.height || 1), 1);
            canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
            canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/png"));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

function fit(doc: jsPDF, text: string, width: number): string {
  const value = pdfText(text || "");
  if (!value) return "";
  if (doc.getTextWidth(value) <= width) return value;
  let cut = value;
  while (cut.length > 1 && doc.getTextWidth(`${cut}...`) > width) cut = cut.slice(0, -1);
  return `${cut}...`;
}

function drawBanner(ctx: DrawCtx): number {
  const { doc, school, logo, yearName, subtitle } = ctx;
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 10;
  let y = 8;
  if (logo) {
    try {
      doc.addImage(logo, "PNG", margin, y, 16, 16);
    } catch {
      /* logo illisible */
    }
  }
  const center = pageW / 2;
  doc.setTextColor(20, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  const name = pdfText((school?.name || "Etablissement").toUpperCase());
  const nameLines = doc.splitTextToSize(name, pageW - 78) as string[];
  doc.text(nameLines, center, y + 5, { align: "center" });
  let lineY = y + 5 + nameLines.length * 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(FONT);
  if (school?.address?.trim()) {
    doc.text(pdfText(school.address.trim()), center, lineY, { align: "center" });
    lineY += 4.4;
  }
  const contact = [school?.phone?.trim(), school?.email?.trim()].filter(Boolean).join("   /   ");
  if (contact) {
    doc.text(pdfText(contact), center, lineY, { align: "center" });
    lineY += 4.4;
  }
  y = Math.max(y + 18, lineY + 1.2);
  doc.setDrawColor(25, 25, 25);
  doc.setLineWidth(0.45);
  doc.line(margin, y, pageW - margin, y);
  y += 5.2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(pdfText(`BULLETIN SCOLAIRE ${yearName}`.trim()), center, y, { align: "center" });
  y += 1.8;
  doc.line(margin, y, pageW - margin, y);
  y += 4.6;
  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT);
    doc.text(pdfText(subtitle), center, y, { align: "center" });
    y += 4.6;
  }
  return y + 1;
}

function paintCell(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  opts?: { bold?: boolean; align?: "left" | "center" | "right"; size?: number; fill?: [number, number, number]; indent?: number },
) {
  if (opts?.fill) {
    doc.setFillColor(...opts.fill);
    doc.rect(x, y, w, h, "F");
  }
  doc.setDrawColor(35, 35, 35);
  doc.setLineWidth(0.15);
  doc.rect(x, y, w, h);
  if (!text) return;
  const size = opts?.size ?? FONT;
  doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(20, 20, 20);
  const pad = 1.4 + (opts?.indent ?? 0);
  const shown = fit(doc, text, w - pad - 1.2);
  const baseline = y + h / 2 + size * 0.12;
  if (opts?.align === "center") doc.text(shown, x + w / 2, baseline, { align: "center" });
  else if (opts?.align === "right") doc.text(shown, x + w - 1.4, baseline, { align: "right" });
  else doc.text(shown, x + pad, baseline);
}

function drawIdentity(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  identity: Identity,
  stats: { generale?: string; place?: string } | null,
  showDecision: boolean,
) {
  doc.setDrawColor(35, 35, 35);
  doc.setLineWidth(0.2);
  doc.rect(x, y, w, h);
  let ty = y + 5;
  const label = (text: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(20, 20, 20);
    doc.text(pdfText(text), x + 2, ty);
    ty += 3.6;
  };
  const value = (text: string, size = FONT) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.text(fit(doc, text, w - 4), x + 2, ty);
    ty += 4.8;
  };
  label("Nom");
  value((identity.lastName || "").toUpperCase());
  label("Prénoms");
  value(identity.firstName);
  label("Classe");
  value(identity.className);
  if (identity.roomName) {
    label("Salle");
    value(identity.roomName);
  }
  if (stats) {
    ty += 1.5;
    label("Moyenne générale");
    value(stats.generale || "", 12);
    if (stats.place) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(FONT);
      doc.text(fit(doc, stats.place, w - 4), x + 2, ty);
      ty += 4.6;
    }
  }
  if (showDecision) {
    ty += 1.2;
    label("Décision de fin d'année :");
    if (identity.decision.trim()) {
      value(identity.decision);
    } else {
      ty += 7;
      doc.setDrawColor(35, 35, 35);
      doc.setLineWidth(0.25);
      doc.line(x + 2, ty, x + w - 2.5, ty);
      ty += 4;
    }
  }
  const signY = Math.min(y + h - 8, Math.max(ty + 10, y + h - 18));
  doc.setDrawColor(35, 35, 35);
  doc.setLineWidth(0.25);
  doc.line(x + 2, signY, x + w - 2.5, signY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Signature de la Direction", x + 2, signY + 5);
}

function columnWidths(tableW: number, periodCount: number, withCoef: boolean): { disc: number; coef: number; period: number } {
  const n = Math.max(periodCount, 1);
  const coef = withCoef ? 18 : 0;
  let disc = 52;
  let period = (tableW - coef - disc) / n;
  period = Math.min(32, Math.max(14, period));
  disc = tableW - coef - period * n;
  if (disc < 40) {
    disc = 40;
    period = (tableW - coef - disc) / n;
  }
  return { disc, coef, period };
}

function nextPage(ctx: DrawCtx): number {
  ctx.doc.addPage();
  return drawBanner(ctx);
}

function nextPreschoolPage(doc: jsPDF): number {
  doc.addPage();
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 8;
  const y = 8;
  doc.setDrawColor(25, 25, 25);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageW - margin, y);
  return y + 3.5;
}

function stampPreschoolPages(doc: jsPDF, firstPage: number, lastPage: number) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const total = lastPage - firstPage + 1;
  for (let page = firstPage; page <= lastPage; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(20, 20, 20);
    doc.text(`${page - firstPage + 1} / ${total}`, pageW - 8, pageH - 5, { align: "right" });
  }
  doc.setPage(lastPage);
}

function drawSchoolSheet(ctx: DrawCtx, top: number, sheet: SchoolSheet, showDecision: boolean) {
  const { doc } = ctx;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 8;
  const rightW = 56;
  const tableW = pageW - margin * 2 - rightW;
  const n = Math.max(sheet.periodLabels.length, 1);
  const widths = columnWidths(tableW, n, true);
  const headH = 8;
  const footH = 7.2;
  const barH = 3.2;
  const rowH = 7.4;
  const headFill: [number, number, number] = [232, 232, 232];
  const band: [number, number, number] = [30, 70, 130];
  const bottom = pageH - 8;

  const drawHead = (y: number) => {
    let x = margin;
    paintCell(doc, x, y, widths.disc, headH, "DISCIPLINES", { bold: true, size: HEAD_FONT, fill: headFill });
    x += widths.disc;
    paintCell(doc, x, y, widths.coef, headH, "Coefficient", { bold: true, align: "center", size: 9, fill: headFill });
    x += widths.coef;
    for (const label of sheet.periodLabels) {
      paintCell(doc, x, y, widths.period, headH, label, { bold: true, align: "center", size: 9, fill: headFill });
      x += widths.period;
    }
    return y + headH;
  };

  let y = drawHead(top);
  const firstTop = top;
  const firstPage = doc.getNumberOfPages();
  let firstBottom = y;

  const paintSubject = (name: string, coef: string, points: string[]) => {
    if (y + rowH > bottom - (3 * footH + barH)) {
      if (doc.getNumberOfPages() === firstPage) firstBottom = y;
      top = nextPage(ctx);
      y = drawHead(top);
    }
    let cx = margin;
    paintCell(doc, cx, y, widths.disc, rowH, name, { size: FONT });
    cx += widths.disc;
    paintCell(doc, cx, y, widths.coef, rowH, coef, { align: "right", size: FONT });
    cx += widths.coef;
    for (let i = 0; i < n; i++) {
      paintCell(doc, cx, y, widths.period, rowH, points[i] ?? "", { align: "right", size: FONT });
      cx += widths.period;
    }
    y += rowH;
  };

  for (const subject of sheet.subjects) {
    paintSubject(
      subject.name,
      subject.coefficient != null ? fmtPoints(subject.coefficient) : "",
      subject.points.map((p) => fmtPoints(p)),
    );
  }

  if (y + barH + 3 * footH > bottom) {
    if (doc.getNumberOfPages() === firstPage) firstBottom = y;
    top = nextPage(ctx);
    y = drawHead(top);
  }

  doc.setFillColor(...band);
  doc.rect(margin, y, tableW, barH, "F");
  y += barH;

  const footer = (label: string, coef: string, cells: string[], bold = false) => {
    let cx = margin;
    paintCell(doc, cx, y, widths.disc, footH, label, { bold, size: FONT });
    cx += widths.disc;
    paintCell(doc, cx, y, widths.coef, footH, coef, { bold, align: "right", size: FONT });
    cx += widths.coef;
    for (let i = 0; i < n; i++) {
      paintCell(doc, cx, y, widths.period, footH, cells[i] ?? "", { bold, align: "right", size: FONT });
      cx += widths.period;
    }
    y += footH;
  };
  footer("TOTAL", fmtPoints(sheet.coefficientTotal), sheet.pointTotals.map((value) => fmtPoints(value)), true);
  footer("Moyenne", "/10", sheet.averages.map((value) => fmtAvg(value)));
  footer(
    "Place",
    sheet.effectif ? String(sheet.effectif) : "",
    sheet.places.map((p) => (p == null ? "" : String(p))),
    true,
  );

  const place =
    sheet.placeGenerale != null && sheet.effectif
      ? `Place ${sheet.placeGenerale} / ${sheet.effectif}`
      : "";
  const endPage = doc.getNumberOfPages();
  const identityBottom = endPage === firstPage ? y : Math.max(firstBottom, pageH - 8);
  const identityH = Math.max(36, identityBottom - firstTop);
  doc.setPage(firstPage);
  drawIdentity(doc, margin + tableW, firstTop, rightW, identityH, sheet.identity, {
    generale: fmtAvg(sheet.moyenneGenerale),
    place,
  }, showDecision);
  doc.setPage(endPage);
}

function drawPreschoolIdentity(doc: jsPDF, y: number, identity: Identity, showDecision: boolean): number {
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 8;
  const bits = [
    `${(identity.lastName || "").toUpperCase()} ${identity.firstName}`.trim(),
    identity.className,
    identity.roomName ? `Salle ${identity.roomName}` : "",
  ].filter(Boolean);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 20);
  doc.text(fit(doc, bits.join("   ·   "), pageW - margin * 2), margin, y);
  return y + 6;
}

function preschoolColWidths(colW: number, periodCount: number): { name: number; period: number } {
  const n = Math.max(periodCount, 1);
  const period = Math.max(22, Math.min(30, (colW * 0.46) / n));
  const name = colW - period * n;
  return { name, period };
}

function drawPreschoolSheet(ctx: DrawCtx, top: number, sheet: PreschoolSheet, showDecision: boolean) {
  const { doc } = ctx;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 8;
  const gap = 5;
  const colW = (pageW - margin * 2 - gap) / 2;
  const n = Math.max(sheet.periodLabels.length, 1);
  const widths = preschoolColWidths(colW, n);
  const headH = 7.2;
  const headFill: [number, number, number] = [232, 232, 232];
  const blockFill: [number, number, number] = [214, 226, 242];
  const groupFill: [number, number, number] = [242, 242, 242];
  const bottom = pageH - 12;
  const firstPage = doc.getNumberOfPages();

  const nameWidth = (row: PreschoolRow) => {
    if (row.kind === "block") return colW - 3;
    const indent = row.kind === "item" ? 5 : row.kind === "group" ? 2 : 0;
    return widths.name - 3 - indent;
  };
  const rowHeight = (row: PreschoolRow) => {
    doc.setFont("helvetica", row.kind === "item" ? "normal" : "bold");
    doc.setFontSize(row.kind === "block" ? 12 : FONT);
    const lines = doc.splitTextToSize(pdfText(row.name), nameWidth(row)) as string[];
    const lineH = row.kind === "block" ? 5 : 4.3;
    const base = row.kind === "block" ? 7.8 : 6.5;
    return Math.max(base, lines.length * lineH + 1.8);
  };

  let yStart = drawPreschoolIdentity(doc, top, sheet.identity, false);

  const drawColHead = (x: number, y: number) => {
    paintCell(doc, x, y, widths.name, headH, "Compétences", { bold: true, size: HEAD_FONT, fill: headFill });
    let cx = x + widths.name;
    for (const label of sheet.periodLabels) {
      paintCell(doc, cx, y, widths.period, headH, label, { bold: true, align: "center", size: 9, fill: headFill });
      cx += widths.period;
    }
  };

    const paintWrapped = (
      x: number,
      y: number,
      w: number,
      h: number,
      text: string,
      opts: { bold?: boolean; size: number; indent?: number; fill?: [number, number, number] },
    ) => {
      if (opts.fill) {
        doc.setFillColor(...opts.fill);
        doc.rect(x, y, w, h, "F");
      }
      doc.setDrawColor(35, 35, 35);
      doc.setLineWidth(0.15);
      doc.rect(x, y, w, h);
      doc.setFont("helvetica", opts.bold ? "bold" : "normal");
      doc.setFontSize(opts.size);
      doc.setTextColor(20, 20, 20);
      const pad = 1.4 + (opts.indent ?? 0);
      const lines = doc.splitTextToSize(pdfText(text), w - pad - 1.2) as string[];
      const lineH = opts.size * 0.42;
      const start = y + h / 2 - ((lines.length - 1) * lineH) / 2 + opts.size * 0.12;
      lines.forEach((line, index) => doc.text(line, x + pad, start + index * lineH));
    };

    const paintRow = (x: number, y: number, row: PreschoolRow) => {
    const h = rowHeight(row);
    if (row.kind === "block") {
      paintWrapped(x, y, colW, h, row.name, { bold: true, size: 12, fill: blockFill });
      return h;
    }
    const indent = row.kind === "item" ? 5 : row.kind === "group" ? 2 : 0;
    const fill = row.kind === "group" ? groupFill : undefined;
    paintWrapped(x, y, widths.name, h, row.name, {
      bold: row.kind !== "item",
      size: FONT,
      indent,
      fill,
    });
    let cx = x + widths.name;
    for (let i = 0; i < n; i++) {
      paintCell(doc, cx, y, widths.period, h, row.kind === "group" ? "" : (row.marks[i] ?? ""), {
        align: "center",
        size: FONT,
        fill,
      });
      cx += widths.period;
    }
    return h;
  };

  let col = 0;
  let y = yStart;
  let pageBottom = yStart;
  let showColHead = true;
  const colX = () => margin + col * (colW + gap);
  drawColHead(colX(), y);
  y += headH;
  pageBottom = y;

  const advanceColumn = () => {
    pageBottom = Math.max(pageBottom, y);
    if (col === 0) {
      col = 1;
      y = yStart;
      if (showColHead) {
        drawColHead(colX(), y);
        y += headH;
      }
      return;
    }
    yStart = nextPreschoolPage(doc);
    showColHead = false;
    col = 0;
    y = yStart;
    pageBottom = y;
  };

  for (let i = 0; i < sheet.rows.length; i++) {
    const row = sheet.rows[i];
    const h = rowHeight(row);
    const needsPartner = row.kind === "block" || row.kind === "group";
    const partnerH = needsPartner && sheet.rows[i + 1] ? rowHeight(sheet.rows[i + 1]) : 0;
    if (y + h + partnerH > bottom) advanceColumn();
    y += paintRow(colX(), y, row);
    pageBottom = Math.max(pageBottom, y);
  }

  const notes = sheet.appreciations;
  const noteLines = notes.flatMap((note) => {
    const prefix = note.label ? `${note.label} : ` : "";
    const body = note.text.trim() || " ";
    return doc.splitTextToSize(pdfText(`${prefix}${body}`), pageW - margin * 2) as string[];
  });
  const noteH = 8 + Math.max(1, noteLines.length) * 4.6 + 24 + (showDecision ? 18 : 0);
  y = pageBottom;
  if (y + 12 + noteH > bottom) {
    y = nextPreschoolPage(doc);
  } else {
    y += 12;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(20, 20, 20);
  doc.text("Appréciation générale", margin, y);
  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(FONT);
  for (const note of notes) {
    const prefix = note.label ? `${note.label} : ` : "";
    const lines = doc.splitTextToSize(pdfText(`${prefix}${note.text.trim()}`), pageW - margin * 2) as string[];
    if (!note.text.trim()) {
      doc.setDrawColor(35, 35, 35);
      doc.line(margin, y + 1, pageW - margin, y + 1);
      y += 6;
      continue;
    }
    doc.text(lines, margin, y);
    y += lines.length * 4.6 + 1.6;
  }
  if (showDecision) {
    y += 8;
    if (y + 18 > bottom) y = nextPreschoolPage(doc);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(FONT);
    doc.setTextColor(20, 20, 20);
    const decision = sheet.identity.decision.trim();
    doc.text(pdfText(decision ? `Décision de fin d'année : ${decision}` : "Décision de fin d'année :"), margin, y);
    if (!decision) {
      y += 8;
      doc.setDrawColor(35, 35, 35);
      doc.setLineWidth(0.25);
      doc.line(margin, y, margin + 110, y);
    }
  }
  y += 18;
  if (y + 10 > bottom) y = nextPreschoolPage(doc);
  doc.setDrawColor(35, 35, 35);
  doc.setLineWidth(0.25);
  doc.line(margin, y, margin + 55, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(FONT);
  doc.setTextColor(20, 20, 20);
  doc.text("Signature de la Direction", margin, y + 5);
  stampPreschoolPages(doc, firstPage, doc.getNumberOfPages());
}

export async function buildBulletinSheetsPdf(opts: {
  school: BulletinSchool | null;
  yearName: string;
  subtitle?: string;
  showDecision?: boolean;
  pages: Page[];
}): Promise<Blob> {
  const preschool = opts.pages.some((page) => page.type === "preschool");
  const doc = new jsPDF({
    orientation: preschool ? "landscape" : "portrait",
    unit: "mm",
    format: "letter",
  });
  const logo = await loadLogo(opts.school?.logo_url);
  const ctx: DrawCtx = {
    doc,
    school: opts.school,
    logo,
    yearName: opts.yearName,
    subtitle: opts.subtitle || "",
  };
  const pages = opts.pages.length ? opts.pages : [];
  pages.forEach((page, index) => {
    if (index > 0) doc.addPage();
    const top = drawBanner(ctx);
    if (page.type === "school") drawSchoolSheet(ctx, top, page.sheet, !!opts.showDecision);
    else drawPreschoolSheet(ctx, top, page.sheet, !!opts.showDecision);
  });
  if (!pages.length) drawBanner(ctx);
  return doc.output("blob");
}
