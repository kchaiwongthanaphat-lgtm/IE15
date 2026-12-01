"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import BottomNav from "@/components/BottomNav";
import Card from "@/components/Card";
import StatusBadge from "@/components/StatusBadge";
import { useApp } from "@/store/AppContext";
import { formatCurrency, formatThaiDate, formatThaiDateTime } from "@/lib/promptpay";
import {
  exportRoundExcel,
  exportMonthlyExcel,
  collectAvailableMonths,
  formatThaiMonthLabel,
} from "@/lib/excel-export";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  Eye,
  Receipt,
  Users,
  Search,
  X,
  RefreshCw,
  Loader2,
  ArrowUpRight,
  Clock,
  FileSpreadsheet,
} from "lucide-react";

export default function TransparencyPage() {
  const router = useRouter();
  const {
    rounds,
    students,
    payments,
    expenses,
    historicalLedger,
    getStudentPaymentStatus,
    getStudentRoundPayment,
    getRoundStats,
    getTotalBalance,
    getTotalIncome,
    getTotalExpense,
    isLoading,
    syncError,
    lastSyncedAt,
    refreshData,
  } = useApp();

  const [selectedRoundId, setSelectedRoundId] = useState<string>("");
  const effectiveRoundId = rounds.some((r) => r.id === selectedRoundId)
    ? selectedRoundId
    : rounds.find((r) => r.status === "open")?.id || rounds[0]?.id || "";
  const activeRound = rounds.find((r) => r.id === effectiveRoundId);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [studentSearch, setStudentSearch] = useState("");
  const [showExpenses, setShowExpenses] = useState(true);
  const [showRecent, setShowRecent] = useState(true);
  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [selectedExportMonth, setSelectedExportMonth] = useState<string>("");

  const availableMonths = useMemo(
    () =>
      collectAvailableMonths(
        rounds,
        expenses,
        historicalLedger,
        lastSyncedAt ?? undefined
      ),
    [rounds, expenses, historicalLedger, lastSyncedAt]
  );
  const effectiveExportMonth = availableMonths.includes(selectedExportMonth)
    ? selectedExportMonth
    : availableMonths[0] ?? "";

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    setIsRefreshing(false);
  };

  const stats = useMemo(
    () => (effectiveRoundId ? getRoundStats(effectiveRoundId) : null),
    [effectiveRoundId, getRoundStats]
  );

  const studentStatuses = useMemo(() => {
    const active = students.filter((s) => s.isActive);
    return active
      .map((s) => ({
        student: s,
        status: getStudentPaymentStatus(s.id, effectiveRoundId),
        payment: effectiveRoundId ? getStudentRoundPayment(s.id, effectiveRoundId) : undefined,
      }))
      .filter((x) => {
        if (statusFilter === "all") return true;
        return x.status === statusFilter;
      })
      .filter((x) => {
        if (!studentSearch.trim()) return true;
        const q = studentSearch.trim().toLowerCase();
        return (
          x.student.studentNo.toString().includes(q) ||
          x.student.firstName.toLowerCase().includes(q) ||
          x.student.lastName.toLowerCase().includes(q) ||
          x.student.nickname.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.student.studentNo - b.student.studentNo);
  }, [
    students,
    effectiveRoundId,
    statusFilter,
    studentSearch,
    getStudentPaymentStatus,
    getStudentRoundPayment,
  ]);

  const totalBalance = getTotalBalance();
  const totalIncome = getTotalIncome();
  const totalExpense = getTotalExpense();
  const paidPct = stats && stats.total > 0 ? Math.round((stats.paid / stats.total) * 100) : 0;

  const roundExpectedAmount = activeRound && stats ? stats.total * activeRound.amount : 0;
  const roundCollectedAmount = activeRound && stats ? stats.paid * activeRound.amount : 0;
  const roundRemainingAmount = Math.max(0, roundExpectedAmount - roundCollectedAmount);

  const liveIncomeEntries = useMemo(() => {
    const approvedLive = payments.filter((p) => p.status === "approved" && !p.isHistorical);
    const totalLive = approvedLive.reduce((sum, p) => sum + p.totalAmount, 0);
    if (totalLive <= 0) return [];

    const nonHistRounds = rounds.filter((r) => !r.isHistorical);
    const perRound = nonHistRounds
      .map((r) => {
        const count = approvedLive.filter((p) => p.roundIds.includes(r.id)).length;
        return { id: r.id, title: r.title, count, amount: count * r.amount };
      })
      .filter((x) => x.amount > 0);

    const perRoundSum = perRound.reduce((sum, x) => sum + x.amount, 0);
    if (Math.abs(perRoundSum - totalLive) < 0.01 && perRound.length > 0) {
      return perRound;
    }
    return [
      {
        id: "live-total",
        title: "รอบเก็บเงินปัจจุบัน",
        count: approvedLive.length,
        amount: totalLive,
      },
    ];
  }, [payments, rounds]);

  const recentLiveTransactions = useMemo(() => {
    return payments
      .filter((p) => !p.isHistorical && (p.status === "approved" || p.status === "pending"))
      .slice(0, 10)
      .map((p) => {
        const st = students.find((s) => s.id === p.studentId);
        const roundNames = p.roundIds
          .map((rid) => rounds.find((r) => r.id === rid)?.title)
          .filter(Boolean)
          .join(", ");
        return { payment: p, student: st, roundNames };
      })
      .filter((x) => x.student);
  }, [payments, students, rounds]);

  return (
    <div className="min-h-screen pb-24">
      {/* Hero Balance Card */}
      <div className="bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 text-white rounded-b-3xl px-5 pt-6 pb-6 shadow-md">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">📊 สรุปรวม</h1>
            <p className="text-xs text-indigo-100 mt-0.5">
              เช็คสถานะการจ่ายเงินและรายรับ-รายจ่ายของห้อง
            </p>
          </div>
          <button
            onClick={() => void handleRefresh()}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-medium transition-colors disabled:opacity-60 shrink-0"
            title="อัปเดตข้อมูลล่าสุด"
          >
            <RefreshCw size={12} className={isRefreshing ? "animate-spin" : ""} />
            อัปเดต
          </button>
        </div>

        <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-indigo-100 mb-1">
            <span className="inline-flex items-center gap-1.5">
              <Wallet size={14} />
              ยอดเงินกองกลางคงเหลือ
            </span>
            {lastSyncedAt && (
              <span className="text-[10px] text-indigo-100/80 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                เรียลไทม์
              </span>
            )}
          </div>
          <div className="text-3xl font-bold tracking-tight">
            {isLoading ? (
              <span className="text-lg font-medium text-indigo-100">กำลังโหลดยอด...</span>
            ) : (
              <>
                {formatCurrency(totalBalance)} <span className="text-lg font-medium">บาท</span>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3 border-t border-white/15">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-400/20 flex items-center justify-center">
                <TrendingUp size={15} className="text-emerald-200" />
              </div>
              <div>
                <div className="text-[10px] text-indigo-100">รายรับรวม</div>
                <div className="text-sm font-bold text-white">+{formatCurrency(totalIncome)} ฿</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-400/20 flex items-center justify-center">
                <TrendingDown size={15} className="text-rose-200" />
              </div>
              <div>
                <div className="text-[10px] text-indigo-100">รายจ่ายรวม</div>
                <div className="text-sm font-bold text-white">-{formatCurrency(totalExpense)} ฿</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-4 space-y-4 animate-slide-up">
        {syncError && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs text-rose-700">
            <span>{syncError}</span>
            <button
              onClick={() => void handleRefresh()}
              className="px-3 py-1.5 bg-white border border-rose-200 rounded-xl font-semibold shrink-0"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {/* Round Selector & Checklist */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Users size={16} className="text-indigo-600" />
              สถานะรายบุคคล
            </div>
            <span className="text-[11px] text-slate-400">ซ่อนสลิปเพื่อความเป็นส่วนตัว</span>
          </div>

          {isLoading ? (
            <div className="py-10 text-center">
              <Loader2 size={24} className="mx-auto text-indigo-500 animate-spin mb-2" />
              <p className="text-xs text-slate-500">กำลังซิงค์ข้อมูลจากเซิร์ฟเวอร์...</p>
            </div>
          ) : rounds.length === 0 ? (
            <div className="py-10 text-center bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-sm font-semibold text-slate-700">ยังไม่มีรอบเก็บเงินในระบบ</p>
              <p className="text-xs text-slate-400 mt-1">
                ให้เหรัญญิกสร้างรอบเก็บเงินใหม่ในหน้า &quot;เหรัญญิก → รอบเก็บเงิน&quot;
              </p>
            </div>
          ) : (
            <>
              {/* Round Pills + Excel Export */}
              <div className="flex items-center justify-between gap-2 pb-2 mb-3">
                <div className="flex gap-1.5 overflow-x-auto flex-1">
                  {rounds.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setSelectedRoundId(r.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all inline-flex items-center gap-1.5 ${
                        effectiveRoundId === r.id
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {r.status === "open" && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            effectiveRoundId === r.id ? "bg-emerald-300" : "bg-emerald-500"
                          }`}
                        />
                      )}
                      {r.title}
                    </button>
                  ))}
                </div>
                {activeRound && (
                  <button
                    disabled={exportingKey === "round"}
                    onClick={async () => {
                      setExportingKey("round");
                      try {
                        await exportRoundExcel({
                          round: activeRound,
                          rounds,
                          students,
                          payments,
                          expenses,
                          historicalLedger,
                        });
                      } finally {
                        setExportingKey(null);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                    title="ดาวน์โหลดไฟล์ Excel ของรอบนี้"
                  >
                    <FileSpreadsheet size={13} />
                    {exportingKey === "round" ? "กำลังสร้าง..." : "Excel"}
                  </button>
                )}
              </div>

              {/* Progress Bar + Baht Breakdown */}
              {stats && activeRound && (
                <div className="bg-slate-50 rounded-2xl p-3 mb-3 border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      เก็บครบแล้ว {stats.paid} จาก {stats.total} คน
                    </span>
                    <span className="text-indigo-600">{paidPct}%</span>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                  {!activeRound.isHistorical && (
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                      <span>
                        เก็บได้{" "}
                        <strong className="text-emerald-600">
                          {formatCurrency(roundCollectedAmount)} ฿
                        </strong>{" "}
                        / {formatCurrency(roundExpectedAmount)} ฿
                      </span>
                      <span>
                        ค้างเก็บ{" "}
                        <strong className="text-rose-600">
                          {formatCurrency(roundRemainingAmount)} ฿
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Filter Chips with Counts */}
              {stats && (
                <div className="flex gap-1.5 mb-3 flex-wrap">
                  {[
                    { value: "all", label: `ทั้งหมด (${stats.total})` },
                    { value: "approved", label: `จ่ายแล้ว (${stats.paid})` },
                    { value: "pending", label: `รอตรวจ (${stats.pending})` },
                    { value: "unpaid", label: `ค้างจ่าย (${stats.unpaid})` },
                  ].map((f) => (
                    <button
                      key={f.value}
                      onClick={() => setStatusFilter(f.value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        statusFilter === f.value
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Search */}
              <div className="relative mb-3">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="ค้นหาเลขที่, ชื่อ, หรือชื่อเล่น..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                {studentSearch && (
                  <button
                    onClick={() => setStudentSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Student List */}
              <div className="divide-y divide-slate-100 max-h-[46vh] overflow-y-auto pr-1">
                {studentStatuses.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">ไม่มีรายชื่อในหมวดนี้</p>
                ) : (
                  studentStatuses.map(({ student, status, payment }) => {
                    const canQuickPay = status === "unpaid" && activeRound?.status === "open";
                    return (
                      <div
                        key={student.id}
                        className="flex items-center justify-between py-2.5 px-1 gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center shrink-0">
                            {student.studentNo}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-800 truncate">
                              {student.firstName} {student.lastName}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate flex items-center gap-1.5">
                              <span>{student.nickname}</span>
                              {status === "approved" && payment && !payment.isHistorical && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-500">
                                  {payment.method === "cash" ? "เงินสด" : "โอน"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusBadge status={status} />
                          {canQuickPay && (
                            <button
                              onClick={() => router.push(`/?student=${student.id}`)}
                              className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 transition-colors"
                              title="ไปหน้าจ่ายเงิน"
                            >
                              <ArrowUpRight size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </Card>

        {/* Recent Activity Feed (Real-time transparency) */}
        {recentLiveTransactions.length > 0 && (
          <Card>
            <button
              onClick={() => setShowRecent(!showRecent)}
              className="flex items-center justify-between w-full"
            >
              <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Clock size={16} className="text-indigo-600" />
                รายการอัปเดตล่าสุด ({recentLiveTransactions.length})
              </div>
              <ChevronDown
                size={18}
                className={`text-slate-400 transition-transform ${showRecent ? "rotate-180" : ""}`}
              />
            </button>

            {showRecent && (
              <div className="mt-3 divide-y divide-slate-100">
                {recentLiveTransactions.map(({ payment, student, roundNames }) => (
                  <div key={payment.id} className="flex items-center justify-between py-2.5 gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-800 truncate">
                        {student!.firstName} {student!.lastName}{" "}
                        <span className="text-xs text-slate-400">({student!.nickname})</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {roundNames || "รอบเก็บเงิน"} ·{" "}
                        {payment.method === "cash" ? "เงินสด" : "โอนเงิน"} ·{" "}
                        {formatThaiDateTime(payment.paidAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-slate-700">
                        {formatCurrency(payment.totalAmount)} ฿
                      </span>
                      <StatusBadge status={payment.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Ledger & Expense History */}
        <Card>
          <button
            onClick={() => setShowExpenses(!showExpenses)}
            className="flex items-center justify-between w-full"
          >
            <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Receipt size={16} className="text-indigo-600" />
              บัญชีรายรับ-รายจ่ายของห้อง
            </div>
            <ChevronDown
              size={18}
              className={`text-slate-400 transition-transform ${showExpenses ? "rotate-180" : ""}`}
            />
          </button>

          {showExpenses && (
            <div className="mt-3 divide-y divide-slate-100">
              {/* Monthly Excel Download Bar */}
              {availableMonths.length > 0 && (
                <div className="pb-3 flex items-center gap-2">
                  <select
                    value={effectiveExportMonth}
                    onChange={(e) => setSelectedExportMonth(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {availableMonths.map((ym) => (
                      <option key={ym} value={ym}>
                        {formatThaiMonthLabel(ym)}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={exportingKey === "month" || !effectiveExportMonth}
                    onClick={async () => {
                      if (!effectiveExportMonth) return;
                      setExportingKey("month");
                      try {
                        await exportMonthlyExcel({
                          yearMonth: effectiveExportMonth,
                          rounds,
                          students,
                          payments,
                          expenses,
                          historicalLedger,
                        });
                      } finally {
                        setExportingKey(null);
                      }
                    }}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 shadow-xs"
                  >
                    <FileSpreadsheet size={14} />
                    {exportingKey === "month" ? "กำลังโหลด..." : "โหลด Excel เดือนนี้"}
                  </button>
                </div>
              )}
              {liveIncomeEntries.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-2">
                    <div className="text-sm font-medium text-slate-800 truncate">
                      รายรับ: {entry.title}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      อนุมัติแล้ว {entry.count} รายการ
                    </div>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 shrink-0">
                    +{formatCurrency(entry.amount)} ฿
                  </span>
                </div>
              ))}
              {expenses.map((exp) => (
                <div key={exp.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-2">
                    <div className="text-sm font-medium text-slate-800 truncate">{exp.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {formatThaiDate(exp.expenseDate)} · {exp.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-rose-600">
                      -{formatCurrency(exp.amount)} ฿
                    </span>
                    {exp.receiptUrl && (
                      <button
                        onClick={() => setViewingReceipt(exp.receiptUrl!)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-600 flex items-center gap-1"
                      >
                        <Eye size={13} /> ใบเสร็จ
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {historicalLedger.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-2">
                    <div className="text-sm font-medium text-slate-800 truncate">{entry.title}</div>
                    <div className="text-[11px] text-slate-400">{formatThaiDate(entry.date)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    {entry.income > 0 && (
                      <div className="text-sm font-bold text-emerald-600">
                        +{formatCurrency(entry.income)} ฿
                      </div>
                    )}
                    {entry.expense > 0 && (
                      <div className="text-sm font-bold text-rose-600">
                        -{formatCurrency(entry.expense)} ฿
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {liveIncomeEntries.length === 0 &&
                expenses.length === 0 &&
                historicalLedger.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">ยังไม่มีรายการ</p>
                )}
            </div>
          )}
        </Card>

        {viewingReceipt && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
            onClick={() => setViewingReceipt(null)}
          >
            <img
              src={viewingReceipt}
              alt="ใบเสร็จ"
              className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-xl animate-scale-in"
            />
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
