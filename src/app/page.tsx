"use client";

import { useState, useMemo, useEffect } from "react";
import BottomNav from "@/components/BottomNav";
import { useApp } from "@/store/AppContext";
import { formatCurrency } from "@/lib/promptpay";
import {
  Search,
  ChevronRight,
  X,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import PaymentFlow from "@/components/PaymentFlow";

type QuickFilter = "all" | "unpaid" | "rejected" | "pending" | "paid";

export default function MemberPage() {
  const {
    students,
    getUnpaidRounds,
    getStudentPaymentStatus,
    getLatestRejectedPayment,
    rounds,
    getRoundStats,
    isLoading,
    syncError,
    refreshData,
  } = useApp();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("student");
    if (sid) {
      const timer = setTimeout(() => setSelectedStudentId(sid), 0);
      return () => clearTimeout(timer);
    }
  }, []);

  const openRounds = useMemo(() => rounds.filter((r) => r.status === "open"), [rounds]);
  const primaryOpenRound = openRounds[0];
  const primaryStats = primaryOpenRound ? getRoundStats(primaryOpenRound.id) : null;

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.isActive)
        .sort((a, b) => a.studentNo - b.studentNo),
    [students]
  );

  const studentMeta = useMemo(() => {
    return activeStudents.map((s) => {
      const unpaid = getUnpaidRounds(s.id);
      const unpaidAmount = unpaid.reduce((sum, r) => sum + r.amount, 0);
      const hasPending = openRounds.some(
        (r) => getStudentPaymentStatus(s.id, r.id) === "pending"
      );
      const latestRejected = unpaid
        .map((r) => getLatestRejectedPayment(s.id, r.id))
        .find((p) => Boolean(p));
      return {
        student: s,
        unpaid,
        unpaidAmount,
        hasPending,
        latestRejected,
      };
    });
  }, [activeStudents, getUnpaidRounds, openRounds, getStudentPaymentStatus, getLatestRejectedPayment]);

  const counts = useMemo(() => {
    const unpaidCount = studentMeta.filter((m) => m.unpaid.length > 0).length;
    const rejectedCount = studentMeta.filter((m) => m.unpaid.length > 0 && Boolean(m.latestRejected)).length;
    const pendingCount = studentMeta.filter((m) => m.unpaid.length === 0 && m.hasPending).length;
    const paidCount = studentMeta.filter((m) => m.unpaid.length === 0 && !m.hasPending).length;
    return {
      all: studentMeta.length,
      unpaid: unpaidCount,
      rejected: rejectedCount,
      pending: pendingCount,
      paid: paidCount,
    };
  }, [studentMeta]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentMeta.filter(({ student: s, unpaid, hasPending, latestRejected }) => {
      if (filter === "unpaid" && unpaid.length === 0) return false;
      if (filter === "rejected" && (unpaid.length === 0 || !latestRejected)) return false;
      if (filter === "pending" && (unpaid.length > 0 || !hasPending)) return false;
      if (filter === "paid" && (unpaid.length > 0 || hasPending)) return false;
      if (!q) return true;
      return (
        s.studentNo.toString().includes(q) ||
        s.firstName.toLowerCase().includes(q) ||
        s.lastName.toLowerCase().includes(q) ||
        s.nickname.toLowerCase().includes(q)
      );
    });
  }, [studentMeta, filter, search]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const unpaidRounds = selectedStudent ? getUnpaidRounds(selectedStudent.id) : [];

  const allRoundStatuses = useMemo(() => {
    if (!selectedStudent) return [];
    return rounds
      .filter((r) => !r.isHistorical)
      .map((r) => ({
        round: r,
        status: getStudentPaymentStatus(selectedStudent.id, r.id),
      }));
  }, [selectedStudent, rounds, getStudentPaymentStatus]);

  if (selectedStudentId && selectedStudent) {
    return (
      <PaymentFlow
        student={selectedStudent}
        unpaidRounds={unpaidRounds}
        allRoundStatuses={allRoundStatuses}
        onBack={() => setSelectedStudentId(null)}
      />
    );
  }

  const paidPct =
    primaryStats && primaryStats.total > 0
      ? Math.round((primaryStats.paid / primaryStats.total) * 100)
      : 0;

  return (
    <div className="min-h-screen pb-24">
      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 text-white rounded-b-3xl px-5 pt-6 pb-6 shadow-md">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
              เงินห้องของเรา
            </h1>
            <p className="text-xs text-indigo-100 mt-0.5">
              เช็คยอดค้าง · สแกนจ่าย · แนบสลิปได้ทันที
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-medium">
            {activeStudents.length} คน
          </span>
        </div>

        {/* Active Round Summary Card */}
        {isLoading ? (
          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 animate-pulse space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-white/25 rounded-full" />
              <div className="h-5 w-16 bg-white/30 rounded-full" />
            </div>
            <div className="h-5 w-40 bg-white/30 rounded-lg" />
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between">
                <div className="h-2.5 w-32 bg-white/20 rounded-full" />
                <div className="h-2.5 w-8 bg-white/25 rounded-full" />
              </div>
              <div className="h-1.5 w-full bg-white/20 rounded-full" />
            </div>
          </div>
        ) : primaryOpenRound && primaryStats ? (
          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-100">
                <Sparkles size={12} /> กำลังเปิดรับชำระ
              </span>
              <span className="text-xs font-bold bg-white text-indigo-600 px-2 py-0.5 rounded-full">
                {formatCurrency(primaryOpenRound.amount)} ฿/คน
              </span>
            </div>
            <div className="text-base font-bold">{primaryOpenRound.title}</div>
            <div className="mt-2.5">
              <div className="flex justify-between text-[11px] text-indigo-100 mb-1">
                <span>จ่ายแล้ว {primaryStats.paid} คน (รอตรวจ {primaryStats.pending})</span>
                <span className="font-semibold text-white">{paidPct}%</span>
              </div>
              <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 text-center">
            <p className="text-sm font-medium">ไม่มีรอบเก็บเงินที่เปิดอยู่ในขณะนี้ 🎉</p>
          </div>
        )}
      </div>

      {/* 3-Step Quick Guide */}
      <div className="px-4 -mt-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-3 py-2.5 flex items-center justify-between text-[11px] font-medium text-slate-600">
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 font-bold flex items-center justify-center text-[10px]">
              1
            </span>
            <span>เลือกชื่อ</span>
          </div>
          <span className="text-slate-300">→</span>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 font-bold flex items-center justify-center text-[10px]">
              2
            </span>
            <span>สแกน QR โอน</span>
          </div>
          <span className="text-slate-300">→</span>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 font-bold flex items-center justify-center text-[10px]">
              3
            </span>
            <span>แนบสลิป</span>
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="px-4 mt-4 space-y-3 animate-slide-up">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder='ค้นหาเลขที่, ชื่อ, หรือชื่อเล่น (เช่น "23" หรือ "อิงอิง")'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-10 py-3 border border-slate-200 rounded-2xl bg-white text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: "all" as const, label: `ทั้งหมด (${counts.all})` },
            { id: "unpaid" as const, label: `ค้างจ่าย (${counts.unpaid})` },
            ...(counts.rejected > 0
              ? [{ id: "rejected" as const, label: `สลิปไม่ผ่าน (${counts.rejected})` }]
              : []),
            ...(counts.pending > 0
              ? [{ id: "pending" as const, label: `รอตรวจ (${counts.pending})` }]
              : []),
            { id: "paid" as const, label: `จ่ายครบ (${counts.paid})` },
          ].map((chip) => (
            <button
              key={chip.id}
              onClick={() => setFilter(chip.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                filter === chip.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Student List */}
        {syncError && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs text-rose-700">
            <span>{syncError}</span>
            <button
              onClick={() => void refreshData()}
              className="px-3 py-1.5 bg-white border border-rose-200 rounded-xl font-semibold flex items-center gap-1 shrink-0"
            >
              <RefreshCw size={12} /> ลองใหม่
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2" aria-label="กำลังโหลดรายชื่อ">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200/80 rounded-2xl p-3 flex items-center gap-3 animate-pulse"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-200/80 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-3/5 bg-slate-200/80 rounded-full" />
                  <div className="h-2.5 w-2/5 bg-slate-100 rounded-full" />
                </div>
                <div className="h-6 w-16 bg-slate-200/70 rounded-full shrink-0" />
              </div>
            ))}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 text-center py-10 px-4">
            <AlertCircle size={32} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-600">ไม่พบรายชื่อที่ค้นหา</p>
            <p className="text-xs text-slate-400 mt-1">ลองพิมพ์ชื่อเล่นหรือเลขที่ใหม่อีกครั้ง</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredStudents.map(({ student: s, unpaid, unpaidAmount, hasPending, latestRejected }) => (
              <button
                key={s.id}
                onClick={() => setSelectedStudentId(s.id)}
                className={`w-full text-left bg-white border rounded-2xl p-3 hover:shadow-sm transition-all active:scale-[0.99] flex items-center gap-3 ${
                  unpaid.length > 0 && latestRejected
                    ? "border-orange-200 hover:border-orange-300 bg-orange-50/20"
                    : "border-slate-200/80 hover:border-indigo-300"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${
                    unpaid.length > 0 && latestRejected
                      ? "bg-orange-100 text-orange-700"
                      : unpaid.length > 0
                      ? "bg-indigo-50 text-indigo-600"
                      : hasPending
                      ? "bg-amber-50 text-amber-600"
                      : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  {s.studentNo}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {s.prefix}{s.firstName} {s.lastName}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    ชื่อเล่น: {s.nickname}
                  </div>
                  {unpaid.length > 0 && latestRejected && (
                    <div className="text-[11px] font-medium text-orange-700 truncate mt-0.5">
                      {latestRejected.rejectReason
                        ? `เหตุผล: ${latestRejected.rejectReason}`
                        : "สลิปก่อนหน้าไม่ผ่าน กรุณาส่งใหม่"}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {unpaid.length > 0 && latestRejected ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 border border-orange-300 text-orange-700 text-xs font-bold">
                      <AlertTriangle size={12} /> สลิปไม่ผ่าน
                    </span>
                  ) : unpaid.length > 0 ? (
                    <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold">
                      ค้าง {formatCurrency(unpaidAmount)}฿
                    </span>
                  ) : hasPending ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold">
                      <Clock size={12} /> รอตรวจ
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                      <CheckCircle2 size={12} /> ครบแล้ว
                    </span>
                  )}
                  <ChevronRight size={16} className="text-slate-300" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
