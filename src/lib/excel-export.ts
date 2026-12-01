import type { Row, Sheet, CellObject } from "write-excel-file/browser";
import {
  Student,
  FeeRound,
  Payment,
  Expense,
  HistoricalLedgerEntry,
  PaymentStatus,
} from "@/types";
import { formatThaiDate, formatThaiDateTime } from "@/lib/promptpay";

const BORDER_STYLE = {
  borderColor: "#CBD5E1",
  borderStyle: "thin" as const,
};

function spanRow(cell: CellObject, totalCols: number): Row {
  return [
    { ...cell, columnSpan: totalCols },
    ...Array.from({ length: totalCols - 1 }, () => null),
  ];
}

function headerCell(text: string, align: "left" | "center" | "right" = "center"): CellObject {
  return {
    value: text,
    type: String,
    fontWeight: "bold",
    textColor: "#FFFFFF",
    backgroundColor: "#4F46E5",
    align,
    alignVertical: "center",
    height: 24,
    ...BORDER_STYLE,
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "-").trim() || "report";
}

export function formatThaiMonthLabel(ym: string): string {
  const [yStr, mStr] = ym.split("-");
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m)) return ym;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString("th-TH", { month: "long", year: "numeric" });
}

export function collectAvailableMonths(
  rounds: FeeRound[],
  expenses: Expense[],
  historicalLedger: HistoricalLedgerEntry[],
  fallbackMonth?: string
): string[] {
  const set = new Set<string>();
  if (fallbackMonth && fallbackMonth.length >= 7) {
    set.add(fallbackMonth.slice(0, 7));
  }
  rounds.forEach((r) => {
    if (r.dueDate && r.dueDate.length >= 7) set.add(r.dueDate.slice(0, 7));
  });
  expenses.forEach((e) => {
    if (e.expenseDate && e.expenseDate.length >= 7) set.add(e.expenseDate.slice(0, 7));
  });
  historicalLedger.forEach((h) => {
    if (h.date && h.date.length >= 7) set.add(h.date.slice(0, 7));
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

function buildRoundChecklistSheet(
  round: FeeRound,
  students: Student[],
  payments: Payment[],
  sheetName = "สถานะการชำระเงิน"
): Sheet<File> {
  const activeStudents = students
    .filter((s) => s.isActive)
    .sort((a, b) => a.studentNo - b.studentNo);

  const resolved = activeStudents.map((s) => {
    const rel = payments.filter(
      (p) => p.studentId === s.id && p.roundIds.includes(round.id)
    );
    const approved = rel.find((p) => p.status === "approved");
    const pending = rel.find((p) => p.status === "pending");
    const status: PaymentStatus | "unpaid" = approved
      ? "approved"
      : pending
      ? "pending"
      : "unpaid";
    const payment = approved ?? pending;
    return { student: s, status, payment };
  });

  const paidCount = resolved.filter((x) => x.status === "approved").length;
  const pendingCount = resolved.filter((x) => x.status === "pending").length;
  const unpaidCount = resolved.filter((x) => x.status === "unpaid").length;
  const collectedAmount = paidCount * round.amount;
  const expectedAmount = activeStudents.length * round.amount;

  const COLS = 9;
  const rows: Row[] = [
    spanRow(
      {
        value: `สรุปยอดเงินห้อง: ${round.title}`,
        type: String,
        fontWeight: "bold",
        fontSize: 14,
        textColor: "#FFFFFF",
        backgroundColor: "#312E81",
        align: "left",
        alignVertical: "center",
        height: 28,
      },
      COLS
    ),
    spanRow(
      {
        value: `ยอดต่อคน: ${round.amount.toLocaleString()} บาท | ครบกำหนด: ${formatThaiDate(
          round.dueDate
        )} | สถานะ: ${round.status === "open" ? "เปิดรับเงิน" : "ปิดรอบแล้ว"}`,
        type: String,
        textColor: "#334155",
        backgroundColor: "#EEF2FF",
        align: "left",
        height: 20,
      },
      COLS
    ),
    spanRow(
      {
        value: `สรุปจำนวน: จ่ายแล้ว ${paidCount} คน | รอตรวจ ${pendingCount} คน | ค้างจ่าย ${unpaidCount} คน | ทั้งหมด ${
          activeStudents.length
        } คน | เก็บได้แล้ว ${collectedAmount.toLocaleString()} / ${expectedAmount.toLocaleString()} บาท`,
        type: String,
        fontWeight: "bold",
        textColor: "#1E1B4B",
        backgroundColor: "#EEF2FF",
        align: "left",
        height: 20,
      },
      COLS
    ),
    [],
    [
      headerCell("เลขที่"),
      headerCell("คำนำหน้า"),
      headerCell("ชื่อ", "left"),
      headerCell("นามสกุล", "left"),
      headerCell("ชื่อเล่น"),
      headerCell("สถานะ"),
      headerCell("ช่องทาง"),
      headerCell("ยอดเงิน (บาท)", "right"),
      headerCell("วันที่ชำระ"),
    ],
  ];

  resolved.forEach(({ student: s, status, payment }, idx) => {
    const zebraBg = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
    const statusLabel =
      status === "approved" ? "จ่ายแล้ว" : status === "pending" ? "รอตรวจ" : "ค้างจ่าย";
    const statusStyle =
      status === "approved"
        ? { backgroundColor: "#ECFDF5", textColor: "#047857" }
        : status === "pending"
        ? { backgroundColor: "#FFFBEB", textColor: "#B45309" }
        : { backgroundColor: "#FFF1F2", textColor: "#BE123C" };

    const methodLabel =
      payment && !payment.isHistorical
        ? payment.method === "cash"
          ? "เงินสด"
          : "โอนเงิน"
        : status === "approved"
        ? "โอนเงิน"
        : "-";

    const paidAmt = status === "approved" ? round.amount : 0;
    const paidDate = payment ? formatThaiDateTime(payment.paidAt) : "-";

    rows.push([
      {
        value: s.studentNo,
        type: Number,
        align: "center",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: s.prefix,
        type: String,
        align: "center",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: s.firstName,
        type: String,
        align: "left",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: s.lastName,
        type: String,
        align: "left",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: s.nickname,
        type: String,
        align: "center",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: statusLabel,
        type: String,
        fontWeight: "bold",
        align: "center",
        ...statusStyle,
        ...BORDER_STYLE,
      },
      {
        value: methodLabel,
        type: String,
        align: "center",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: paidAmt,
        type: Number,
        format: "#,##0",
        align: "right",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
      {
        value: paidDate,
        type: String,
        align: "center",
        backgroundColor: zebraBg,
        ...BORDER_STYLE,
      },
    ]);
  });

  rows.push([
    {
      value: `รวมยอดเก็บได้แล้ว (${paidCount} คน)`,
      type: String,
      fontWeight: "bold",
      backgroundColor: "#E0E7FF",
      textColor: "#1E1B4B",
      align: "right",
      columnSpan: 7,
      ...BORDER_STYLE,
    },
    null,
    null,
    null,
    null,
    null,
    null,
    {
      value: collectedAmount,
      type: Number,
      format: "#,##0",
      fontWeight: "bold",
      backgroundColor: "#E0E7FF",
      textColor: "#047857",
      align: "right",
      ...BORDER_STYLE,
    },
    {
      value: `ค้างอีก ${(expectedAmount - collectedAmount).toLocaleString()} บาท`,
      type: String,
      fontWeight: "bold",
      backgroundColor: "#E0E7FF",
      textColor: "#BE123C",
      align: "center",
      ...BORDER_STYLE,
    },
  ]);

  return {
    sheet: sheetName.slice(0, 31),
    data: rows,
    columns: [
      { width: 8 },
      { width: 10 },
      { width: 18 },
      { width: 20 },
      { width: 14 },
      { width: 12 },
      { width: 12 },
      { width: 16 },
      { width: 20 },
    ],
  };
}

function buildLedgerSheet(params: {
  title: string;
  sheetName: string;
  roundIncomes: { title: string; date: string; note: string; amount: number }[];
  expenses: Expense[];
  historicalLedger: HistoricalLedgerEntry[];
}): Sheet<File> {
  const { title, sheetName, roundIncomes, expenses, historicalLedger } = params;
  const COLS = 6;

  let totalIn = 0;
  let totalOut = 0;

  const items: {
    date: string;
    type: string;
    title: string;
    category: string;
    income: number;
    expense: number;
  }[] = [];

  roundIncomes.forEach((ri) => {
    totalIn += ri.amount;
    items.push({
      date: formatThaiDate(ri.date),
      type: "รายรับ (รอบเก็บเงิน)",
      title: ri.title,
      category: ri.note,
      income: ri.amount,
      expense: 0,
    });
  });

  historicalLedger.forEach((h) => {
    totalIn += h.income;
    totalOut += h.expense;
    items.push({
      date: formatThaiDate(h.date),
      type: h.income > 0 ? "รายรับ / ยอดยกมา" : "รายจ่ายย้อนหลัง",
      title: h.title,
      category: h.note || "-",
      income: h.income,
      expense: h.expense,
    });
  });

  expenses.forEach((e) => {
    totalOut += e.amount;
    items.push({
      date: formatThaiDate(e.expenseDate),
      type: "รายจ่าย",
      title: e.title,
      category: e.category || "ทั่วไป",
      income: 0,
      expense: e.amount,
    });
  });

  const net = totalIn - totalOut;

  const rows: Row[] = [
    spanRow(
      {
        value: title,
        type: String,
        fontWeight: "bold",
        fontSize: 14,
        textColor: "#FFFFFF",
        backgroundColor: "#312E81",
        align: "left",
        alignVertical: "center",
        height: 28,
      },
      COLS
    ),
    spanRow(
      {
        value: `รายรับรวม: +${totalIn.toLocaleString()} บาท | รายจ่ายรวม: -${totalOut.toLocaleString()} บาท | คงเหลือสุทธิ: ${net.toLocaleString()} บาท`,
        type: String,
        fontWeight: "bold",
        textColor: "#1E1B4B",
        backgroundColor: "#EEF2FF",
        align: "left",
        height: 22,
      },
      COLS
    ),
    [],
    [
      headerCell("วันที่"),
      headerCell("ประเภท"),
      headerCell("รายการ", "left"),
      headerCell("หมายเหตุ / หมวดหมู่", "left"),
      headerCell("รายรับ (+)", "right"),
      headerCell("รายจ่าย (-)", "right"),
    ],
  ];

  if (items.length === 0) {
    rows.push(
      spanRow(
        {
          value: "ไม่มีรายการรับ-จ่ายในช่วงเวลานี้",
          type: String,
          align: "center",
          textColor: "#64748B",
          height: 24,
          ...BORDER_STYLE,
        },
        COLS
      )
    );
  } else {
    items.forEach((item, idx) => {
      const bg = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
      rows.push([
        { value: item.date, type: String, align: "center", backgroundColor: bg, ...BORDER_STYLE },
        { value: item.type, type: String, align: "center", backgroundColor: bg, ...BORDER_STYLE },
        { value: item.title, type: String, align: "left", backgroundColor: bg, ...BORDER_STYLE },
        { value: item.category, type: String, align: "left", backgroundColor: bg, ...BORDER_STYLE },
        {
          value: item.income,
          type: Number,
          format: "#,##0",
          align: "right",
          textColor: item.income > 0 ? "#047857" : "#94A3B8",
          backgroundColor: bg,
          ...BORDER_STYLE,
        },
        {
          value: item.expense,
          type: Number,
          format: "#,##0",
          align: "right",
          textColor: item.expense > 0 ? "#BE123C" : "#94A3B8",
          backgroundColor: bg,
          ...BORDER_STYLE,
        },
      ]);
    });
  }

  rows.push([
    {
      value: "รวมทั้งหมด",
      type: String,
      fontWeight: "bold",
      align: "right",
      backgroundColor: "#E0E7FF",
      columnSpan: 4,
      ...BORDER_STYLE,
    },
    null,
    null,
    null,
    {
      value: totalIn,
      type: Number,
      format: "#,##0",
      fontWeight: "bold",
      textColor: "#047857",
      backgroundColor: "#E0E7FF",
      align: "right",
      ...BORDER_STYLE,
    },
    {
      value: totalOut,
      type: Number,
      format: "#,##0",
      fontWeight: "bold",
      textColor: "#BE123C",
      backgroundColor: "#E0E7FF",
      align: "right",
      ...BORDER_STYLE,
    },
  ]);

  rows.push([
    {
      value: "ยอดคงเหลือสุทธิ (บาท)",
      type: String,
      fontWeight: "bold",
      align: "right",
      backgroundColor: "#EEF2FF",
      columnSpan: 4,
      ...BORDER_STYLE,
    },
    null,
    null,
    null,
    {
      value: net,
      type: Number,
      format: "#,##0",
      fontWeight: "bold",
      textColor: net >= 0 ? "#047857" : "#BE123C",
      backgroundColor: "#EEF2FF",
      align: "center",
      columnSpan: 2,
      ...BORDER_STYLE,
    },
    null,
  ]);

  return {
    sheet: sheetName.slice(0, 31),
    data: rows,
    columns: [
      { width: 16 },
      { width: 20 },
      { width: 30 },
      { width: 22 },
      { width: 16 },
      { width: 16 },
    ],
  };
}

function computeRoundIncomes(
  rounds: FeeRound[],
  students: Student[],
  payments: Payment[]
): { title: string; date: string; note: string; amount: number }[] {
  return rounds
    .filter((r) => !r.isHistorical)
    .map((r) => {
      const count = students.filter(
        (s) =>
          s.isActive &&
          payments.some(
            (p) => p.studentId === s.id && p.roundIds.includes(r.id) && p.status === "approved"
          )
      ).length;
      return {
        title: `รายรับ: ${r.title}`,
        date: r.dueDate,
        note: `จ่ายแล้ว ${count} คน`,
        amount: count * r.amount,
      };
    })
    .filter((x) => x.amount > 0);
}

/**
 * Exports a specific fee round as an .xlsx workbook containing:
 * 1) Student payment status checklist
 * 2) Monthly income/expense summary for that round's month
 * 3) Overall fund ledger
 */
export async function exportRoundExcel(params: {
  round: FeeRound;
  rounds: FeeRound[];
  students: Student[];
  payments: Payment[];
  expenses: Expense[];
  historicalLedger: HistoricalLedgerEntry[];
}): Promise<void> {
  const { round, rounds, students, payments, expenses, historicalLedger } = params;
  const writeXlsxFile = (await import("write-excel-file/browser")).default;

  const ym = round.dueDate?.slice(0, 7) || new Date().toISOString().slice(0, 7);
  const monthLabel = formatThaiMonthLabel(ym);

  const singleRoundIncome = computeRoundIncomes([round], students, payments);
  const allLiveRoundIncomes = computeRoundIncomes(rounds, students, payments);

  const sheets: Sheet<File>[] = [
    buildRoundChecklistSheet(round, students, payments, "สถานะการชำระเงิน"),
    buildLedgerSheet({
      title: `บัญชีรับ-จ่าย ประจำเดือน ${monthLabel}`,
      sheetName: "รับ-จ่ายประจำเดือน",
      roundIncomes: singleRoundIncome,
      expenses: expenses.filter((e) => e.expenseDate?.startsWith(ym)),
      historicalLedger: historicalLedger.filter((h) => h.date?.startsWith(ym)),
    }),
    buildLedgerSheet({
      title: "ภาพรวมบัญชีเงินห้องทั้งหมด",
      sheetName: "ภาพรวมเงินห้อง",
      roundIncomes: allLiveRoundIncomes,
      expenses,
      historicalLedger,
    }),
  ];

  const filename = sanitizeFilename(`${round.title}-สรุปยอด.xlsx`);
  await writeXlsxFile(sheets, { fontFamily: "Arial", fontSize: 11 }).toFile(filename);
}

/**
 * Exports a calendar-month Excel workbook (.xlsx) combining:
 * 1) Monthly income & expenses sheet
 * 2) Student payment checklist sheet for every round falling in that month
 * 3) Overall fund ledger
 */
export async function exportMonthlyExcel(params: {
  yearMonth: string; // YYYY-MM
  rounds: FeeRound[];
  students: Student[];
  payments: Payment[];
  expenses: Expense[];
  historicalLedger: HistoricalLedgerEntry[];
}): Promise<void> {
  const { yearMonth, rounds, students, payments, expenses, historicalLedger } = params;
  const writeXlsxFile = (await import("write-excel-file/browser")).default;

  const monthLabel = formatThaiMonthLabel(yearMonth);
  const monthRounds = rounds.filter((r) => r.dueDate?.startsWith(yearMonth));
  const monthExpenses = expenses.filter((e) => e.expenseDate?.startsWith(yearMonth));
  const monthLedger = historicalLedger.filter((h) => h.date?.startsWith(yearMonth));

  const monthRoundIncomes = computeRoundIncomes(monthRounds, students, payments);
  const allLiveRoundIncomes = computeRoundIncomes(rounds, students, payments);

  const sheets: Sheet<File>[] = [
    buildLedgerSheet({
      title: `บัญชีรับ-จ่าย ประจำเดือน ${monthLabel}`,
      sheetName: "รับ-จ่ายประจำเดือน",
      roundIncomes: monthRoundIncomes,
      expenses: monthExpenses,
      historicalLedger: monthLedger,
    }),
    ...monthRounds.map((r, i) =>
      buildRoundChecklistSheet(
        r,
        students,
        payments,
        monthRounds.length === 1 ? "สถานะการชำระเงิน" : `${i + 1}-${r.title}`
      )
    ),
    buildLedgerSheet({
      title: "ภาพรวมบัญชีเงินห้องทั้งหมด",
      sheetName: "ภาพรวมเงินห้อง",
      roundIncomes: allLiveRoundIncomes,
      expenses,
      historicalLedger,
    }),
  ];

  const filename = sanitizeFilename(`สรุปเงินห้อง-${monthLabel}.xlsx`);
  await writeXlsxFile(sheets, { fontFamily: "Arial", fontSize: 11 }).toFile(filename);
}
