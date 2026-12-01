"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
  useMemo,
} from "react";
import {
  Student,
  FeeRound,
  Payment,
  Expense,
  AccountSettings,
  PaymentStatus,
  QrStatus,
  HistoricalLedgerEntry,
} from "@/types";
import {
  INITIAL_STUDENTS,
  INITIAL_ROUNDS,
  INITIAL_PAYMENTS,
  INITIAL_EXPENSES,
  INITIAL_SETTINGS,
  INITIAL_HISTORICAL_LEDGER,
} from "@/data/seed";

const STORAGE_KEY = "class_fund_manager_v1";

interface AppActions {
  submitPayment: (p: {
    studentId: string;
    roundIds: string[];
    totalAmount: number;
    slipDataUrl?: string;
    transRef?: string;
    qrRawPayload?: string;
    qrStatus: QrStatus;
    detectedBank?: string;
    detectedAmount?: number;
  }) => { success: boolean; error?: string };
  approvePayment: (paymentId: string) => void;
  rejectPayment: (paymentId: string, reason: string) => void;
  markCashPayment: (studentId: string, roundId: string) => void;
  addRound: (r: Omit<FeeRound, "id" | "createdAt">) => void;
  removeRound: (roundId: string) => void;
  toggleRoundStatus: (roundId: string) => void;
  addStudent: (s: Omit<Student, "id">) => void;
  removeStudent: (id: string) => void;
  importStudents: (list: Omit<Student, "id">[]) => void;
  addExpense: (e: Omit<Expense, "id" | "createdAt">) => void;
  removeExpense: (expenseId: string) => void;
  updateSettings: (s: Partial<AccountSettings>) => void;
  loginAdmin: (passcode: string) => boolean;
  logoutAdmin: () => void;
  resetDemoData: () => void;
  getStudentPaymentStatus: (studentId: string, roundId: string) => PaymentStatus | "unpaid";
  getLatestRejectedPayment: (studentId: string, roundId: string) => Payment | undefined;
  getUnpaidRounds: (studentId: string) => FeeRound[];
  getPendingPayments: () => (Payment & { student: Student })[];
  getRoundStats: (roundId: string) => { paid: number; pending: number; unpaid: number; total: number };
  getTotalBalance: () => number;
  getTotalIncome: () => number;
  getTotalExpense: () => number;
  checkDuplicateTransRef: (ref: string) => boolean;
  generateLineSummary: (roundId: string) => string;
}

interface AppState {
  students: Student[];
  rounds: FeeRound[];
  payments: Payment[];
  expenses: Expense[];
  settings: AccountSettings;
  historicalLedger: HistoricalLedgerEntry[];
  isAdminLoggedIn: boolean;
}

const AppContext = createContext<(AppState & AppActions) | null>(null);

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [rounds, setRounds] = useState<FeeRound[]>(INITIAL_ROUNDS);
  const [payments, setPayments] = useState<Payment[]>(INITIAL_PAYMENTS);
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);
  const [settings, setSettings] = useState<AccountSettings>(INITIAL_SETTINGS);
  const [historicalLedger] = useState<HistoricalLedgerEntry[]>(INITIAL_HISTORICAL_LEDGER);
  const [isAdminLoggedIn, setAdminLoggedIn] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load persisted mock data on client mount
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.students) {
            setStudents(
              parsed.students.map((s: Student) =>
                s.id === "std-23" && s.note === "ไม่คืนช็อป"
                  ? { ...s, note: undefined }
                  : s
              )
            );
          }
          if (parsed.rounds) setRounds(parsed.rounds);
          if (parsed.payments) setPayments(parsed.payments);
          if (parsed.expenses) setExpenses(parsed.expenses);
          if (parsed.settings) setSettings(parsed.settings);
        }
      } catch {
        /* ignore corrupted localStorage */
      } finally {
        setIsHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Save state changes to localStorage
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ students, rounds, payments, expenses, settings })
      );
    } catch {
      /* ignore quota exceeded */
    }
  }, [isHydrated, students, rounds, payments, expenses, settings]);

  const resetDemoData = useCallback(() => {
    setStudents(INITIAL_STUDENTS);
    setRounds(INITIAL_ROUNDS);
    setPayments(INITIAL_PAYMENTS);
    setExpenses(INITIAL_EXPENSES);
    setSettings(INITIAL_SETTINGS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
  }, []);

  const checkDuplicateTransRef = useCallback(
    (ref: string) => {
      if (!ref) return false;
      return payments.some((p) => p.transRef === ref && p.status !== "rejected");
    },
    [payments]
  );

  const submitPayment = useCallback(
    (p: Parameters<AppActions["submitPayment"]>[0]) => {
      if (p.transRef && checkDuplicateTransRef(p.transRef)) {
        return { success: false, error: "สลิปนี้เคยถูกส่งแล้ว ไม่สามารถส่งซ้ำได้" };
      }
      const newPayment: Payment = {
        id: generateId(),
        studentId: p.studentId,
        roundIds: p.roundIds,
        totalAmount: p.totalAmount,
        slipUrl: p.slipDataUrl,
        transRef: p.transRef,
        qrRawPayload: p.qrRawPayload,
        qrStatus: p.qrStatus,
        detectedBank: p.detectedBank,
        detectedAmount: p.detectedAmount,
        status: "pending",
        method: "transfer",
        paidAt: new Date().toISOString(),
      };
      setPayments((prev) => [...prev, newPayment]);
      return { success: true };
    },
    [checkDuplicateTransRef]
  );

  const approvePayment = useCallback((paymentId: string) => {
    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId
          ? { ...p, status: "approved" as const, reviewedAt: new Date().toISOString() }
          : p
      )
    );
  }, []);

  const rejectPayment = useCallback((paymentId: string, reason: string) => {
    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId
          ? { ...p, status: "rejected" as const, rejectReason: reason, reviewedAt: new Date().toISOString() }
          : p
      )
    );
  }, []);

  const markCashPayment = useCallback(
    (studentId: string, roundId: string) => {
      const round = rounds.find((r) => r.id === roundId);
      if (!round) return;
      const newPayment: Payment = {
        id: generateId(),
        studentId,
        roundIds: [roundId],
        totalAmount: round.amount,
        qrStatus: "bypassed",
        status: "approved",
        method: "cash",
        paidAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString(),
      };
      setPayments((prev) => [...prev, newPayment]);
    },
    [rounds]
  );

  const addRound = useCallback((r: Omit<FeeRound, "id" | "createdAt">) => {
    setRounds((prev) => [...prev, { ...r, id: generateId(), createdAt: new Date().toISOString() }]);
  }, []);

  const removeRound = useCallback(
    (roundId: string) => {
      const targetRound = rounds.find((r) => r.id === roundId);
      setRounds((prev) => prev.filter((r) => r.id !== roundId));
      setPayments((prev) =>
        prev
          .map((p) => {
            if (!p.roundIds.includes(roundId)) return p;
            const remainingRoundIds = p.roundIds.filter((id) => id !== roundId);
            if (remainingRoundIds.length === 0) return null;
            const deductedAmount = targetRound ? Math.max(0, p.totalAmount - targetRound.amount) : p.totalAmount;
            return { ...p, roundIds: remainingRoundIds, totalAmount: deductedAmount };
          })
          .filter((p): p is Payment => p !== null)
      );
    },
    [rounds]
  );

  const toggleRoundStatus = useCallback((roundId: string) => {
    setRounds((prev) =>
      prev.map((r) =>
        r.id === roundId
          ? { ...r, status: r.status === "open" ? ("closed" as const) : ("open" as const) }
          : r
      )
    );
  }, []);

  const addStudent = useCallback((s: Omit<Student, "id">) => {
    setStudents((prev) => [...prev, { ...s, id: generateId() }]);
  }, []);

  const removeStudent = useCallback((id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const importStudents = useCallback((list: Omit<Student, "id">[]) => {
    const newStudents = list.map((s) => ({ ...s, id: generateId() }));
    setStudents((prev) => [...prev, ...newStudents]);
  }, []);

  const addExpense = useCallback((e: Omit<Expense, "id" | "createdAt">) => {
    setExpenses((prev) => [...prev, { ...e, id: generateId(), createdAt: new Date().toISOString() }]);
  }, []);

  const removeExpense = useCallback((expenseId: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
  }, []);

  const updateSettings = useCallback((s: Partial<AccountSettings>) => {
    setSettings((prev) => ({ ...prev, ...s }));
  }, []);

  const loginAdmin = useCallback(
    (passcode: string) => {
      if (passcode === settings.adminPasscode) {
        setAdminLoggedIn(true);
        return true;
      }
      return false;
    },
    [settings.adminPasscode]
  );

  const logoutAdmin = useCallback(() => setAdminLoggedIn(false), []);

  const getStudentPaymentStatus = useCallback(
    (studentId: string, roundId: string): PaymentStatus | "unpaid" => {
      const relevantPayments = payments.filter(
        (p) => p.studentId === studentId && p.roundIds.includes(roundId)
      );
      if (relevantPayments.some((p) => p.status === "approved")) return "approved";
      if (relevantPayments.some((p) => p.status === "pending")) return "pending";
      return "unpaid";
    },
    [payments]
  );

  const getLatestRejectedPayment = useCallback(
    (studentId: string, roundId: string): Payment | undefined => {
      return payments
        .filter(
          (p) =>
            p.studentId === studentId &&
            p.roundIds.includes(roundId) &&
            p.status === "rejected"
        )
        .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime())[0];
    },
    [payments]
  );

  const getUnpaidRounds = useCallback(
    (studentId: string): FeeRound[] => {
      return rounds.filter((r) => {
        if (r.status === "closed") return false;
        const status = getStudentPaymentStatus(studentId, r.id);
        return status === "unpaid";
      });
    },
    [rounds, getStudentPaymentStatus]
  );

  const getPendingPayments = useCallback((): (Payment & { student: Student })[] => {
    return payments
      .filter((p) => p.status === "pending")
      .map((p) => {
        const student = students.find((s) => s.id === p.studentId);
        return student ? { ...p, student } : null;
      })
      .filter((x): x is Payment & { student: Student } => x !== null)
      .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
  }, [payments, students]);

  const getRoundStats = useCallback(
    (roundId: string) => {
      const activeStudents = students.filter((s) => s.isActive);
      let paid = 0,
        pending = 0,
        unpaid = 0;
      activeStudents.forEach((s) => {
        const status = getStudentPaymentStatus(s.id, roundId);
        if (status === "approved") paid++;
        else if (status === "pending") pending++;
        else unpaid++;
      });
      return { paid, pending, unpaid, total: activeStudents.length };
    },
    [students, getStudentPaymentStatus]
  );

  const getTotalIncome = useCallback(() => {
    const historicalIncome = historicalLedger.reduce((s, e) => s + e.income, 0);
    const paymentIncome = payments
      .filter((p) => p.status === "approved" && !p.isHistorical)
      .reduce((s, p) => s + p.totalAmount, 0);
    return historicalIncome + paymentIncome;
  }, [historicalLedger, payments]);

  const getTotalExpense = useCallback(() => {
    return expenses.reduce((s, e) => s + e.amount, 0);
  }, [expenses]);

  const getTotalBalance = useCallback(() => {
    return getTotalIncome() - getTotalExpense();
  }, [getTotalIncome, getTotalExpense]);

  const generateLineSummary = useCallback(
    (roundId: string) => {
      const round = rounds.find((r) => r.id === roundId);
      if (!round) return "";
      const stats = getRoundStats(roundId);
      const activeStudents = students.filter((s) => s.isActive);
      const paidList: string[] = [];
      const pendingList: string[] = [];
      const unpaidList: string[] = [];
      activeStudents.forEach((s) => {
        const status = getStudentPaymentStatus(s.id, roundId);
        const name = `${s.studentNo}.${s.nickname || s.firstName}`;
        if (status === "approved") paidList.push(name);
        else if (status === "pending") pendingList.push(name);
        else unpaidList.push(name);
      });
      let msg = `📢 สรุปยอดเงินห้อง: ${round.title} (${round.amount} บาท)\n`;
      msg += `💰 ยอดรวมที่ต้องเก็บ: ${(stats.total * round.amount).toLocaleString()} บาท | เก็บได้แล้ว: ${(stats.paid * round.amount).toLocaleString()} บาท\n\n`;
      msg += `✅ จ่ายแล้ว (${stats.paid} คน)\n`;
      if (stats.pending > 0) msg += `⏳ รอตรวจสอบ (${stats.pending} คน): ${pendingList.join(", ")}\n`;
      if (stats.unpaid > 0) msg += `❌ ยังไม่จ่าย (${stats.unpaid} คน): ${unpaidList.join(", ")}\n`;
      return msg;
    },
    [rounds, students, getRoundStats, getStudentPaymentStatus]
  );

  const value = useMemo(
    () => ({
      students,
      rounds,
      payments,
      expenses,
      settings,
      historicalLedger,
      isAdminLoggedIn,
      submitPayment,
      approvePayment,
      rejectPayment,
      markCashPayment,
      addRound,
      removeRound,
      toggleRoundStatus,
      addStudent,
      removeStudent,
      importStudents,
      addExpense,
      removeExpense,
      updateSettings,
      loginAdmin,
      logoutAdmin,
      resetDemoData,
      getStudentPaymentStatus,
      getLatestRejectedPayment,
      getUnpaidRounds,
      getPendingPayments,
      getRoundStats,
      getTotalBalance,
      getTotalIncome,
      getTotalExpense,
      checkDuplicateTransRef,
      generateLineSummary,
    }),
    [
      students,
      rounds,
      payments,
      expenses,
      settings,
      historicalLedger,
      isAdminLoggedIn,
      submitPayment,
      approvePayment,
      rejectPayment,
      markCashPayment,
      addRound,
      removeRound,
      toggleRoundStatus,
      addStudent,
      removeStudent,
      importStudents,
      addExpense,
      removeExpense,
      updateSettings,
      loginAdmin,
      logoutAdmin,
      resetDemoData,
      getStudentPaymentStatus,
      getLatestRejectedPayment,
      getUnpaidRounds,
      getPendingPayments,
      getRoundStats,
      getTotalBalance,
      getTotalIncome,
      getTotalExpense,
      checkDuplicateTransRef,
      generateLineSummary,
    ]
  );

  return <AppContext value={value}>{children}</AppContext>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
