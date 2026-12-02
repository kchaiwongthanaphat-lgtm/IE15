"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
  useMemo,
  useRef,
} from "react";
import {
  Student,
  FeeRound,
  Payment,
  Expense,
  AccountSettings,
  PaymentStatus,
  QrStatus,
  SlipOkStatus,
  SlipOkConfig,
  HistoricalLedgerEntry,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { INITIAL_SETTINGS } from "@/data/seed";

const ADMIN_SESSION_KEY = "class_fund_admin_pass_v1";

interface DbStudentRow {
  id: string;
  student_no: number;
  prefix: string;
  first_name: string;
  last_name: string;
  nickname: string;
  note: string | null;
  is_active: boolean;
}

interface DbRoundRow {
  id: string;
  title: string;
  amount: number | string;
  due_date: string;
  description: string | null;
  status: "open" | "closed";
  is_historical: boolean;
  created_at: string;
}

interface DbPaymentRow {
  id: string;
  student_id: string;
  round_ids: string[];
  total_amount: number | string;
  trans_ref: string | null;
  qr_status: QrStatus;
  detected_bank: string | null;
  detected_amount: number | string | null;
  slipok_status: SlipOkStatus | null;
  slipok_receiver_name: string | null;
  slipok_receiver_account: string | null;
  slipok_sender_name: string | null;
  slipok_message: string | null;
  slipok_checked_at: string | null;
  status: PaymentStatus;
  reject_reason: string | null;
  method: "transfer" | "cash";
  is_historical: boolean;
  paid_at: string;
  reviewed_at: string | null;
}

interface DbExpenseRow {
  id: string;
  title: string;
  amount: number | string;
  expense_date: string;
  category: string;
  receipt_url: string | null;
  note: string | null;
  created_at: string;
}

interface DbLedgerRow {
  id: string;
  title: string;
  income: number | string;
  expense: number | string;
  balance_after: number | string;
  date: string;
  note: string | null;
}

interface DbSettingsRow {
  bank_name: string;
  account_name: string;
  account_number: string;
  promptpay_id: string;
  qr_image_url: string;
  slipok_enabled: boolean | null;
  slipok_auto_approve: boolean | null;
  slipok_quota_exhausted_month: string | null;
}

function mapStudent(r: DbStudentRow): Student {
  return {
    id: r.id,
    studentNo: r.student_no,
    prefix: r.prefix,
    firstName: r.first_name,
    lastName: r.last_name,
    nickname: r.nickname,
    note: r.note ?? undefined,
    isActive: r.is_active,
  };
}

function mapRound(r: DbRoundRow): FeeRound {
  return {
    id: r.id,
    title: r.title,
    amount: Number(r.amount),
    dueDate: r.due_date,
    description: r.description ?? undefined,
    status: r.status,
    isHistorical: r.is_historical,
    createdAt: r.created_at,
  };
}

function normalizeRpcPayment(r: Record<string, unknown>): Payment {
  const detectedAmtRaw = r.detectedAmount;
  const detectedAmt =
    detectedAmtRaw != null && Number(detectedAmtRaw) > 0 ? Number(detectedAmtRaw) : undefined;
  return {
    id: String(r.id),
    studentId: String(r.studentId),
    roundIds: Array.isArray(r.roundIds) ? (r.roundIds as string[]) : [],
    totalAmount: Number(r.totalAmount ?? 0),
    slipUrl: typeof r.slipUrl === "string" && r.slipUrl ? r.slipUrl : undefined,
    transRef: typeof r.transRef === "string" && r.transRef ? r.transRef : undefined,
    qrRawPayload: typeof r.qrRawPayload === "string" && r.qrRawPayload ? r.qrRawPayload : undefined,
    qrStatus: (r.qrStatus as Payment["qrStatus"]) ?? "unreadable",
    detectedBank: typeof r.detectedBank === "string" && r.detectedBank ? r.detectedBank : undefined,
    detectedAmount: detectedAmt,
    slipokStatus: (typeof r.slipokStatus === "string" && r.slipokStatus
      ? r.slipokStatus
      : undefined) as SlipOkStatus | undefined,
    slipokReceiverName:
      typeof r.slipokReceiverName === "string" && r.slipokReceiverName
        ? r.slipokReceiverName
        : undefined,
    slipokReceiverAccount:
      typeof r.slipokReceiverAccount === "string" && r.slipokReceiverAccount
        ? r.slipokReceiverAccount
        : undefined,
    slipokSenderName:
      typeof r.slipokSenderName === "string" && r.slipokSenderName
        ? r.slipokSenderName
        : undefined,
    slipokMessage:
      typeof r.slipokMessage === "string" && r.slipokMessage ? r.slipokMessage : undefined,
    slipokCheckedAt:
      typeof r.slipokCheckedAt === "string" && r.slipokCheckedAt ? r.slipokCheckedAt : undefined,
    status: (r.status as Payment["status"]) ?? "pending",
    rejectReason: typeof r.rejectReason === "string" && r.rejectReason ? r.rejectReason : undefined,
    method: (r.method as Payment["method"]) ?? "transfer",
    isHistorical: Boolean(r.isHistorical),
    paidAt: String(r.paidAt ?? ""),
    reviewedAt: typeof r.reviewedAt === "string" && r.reviewedAt ? r.reviewedAt : undefined,
  };
}

function mapPayment(r: DbPaymentRow): Payment {
  return {
    id: r.id,
    studentId: r.student_id,
    roundIds: r.round_ids ?? [],
    totalAmount: Number(r.total_amount),
    transRef: r.trans_ref ?? undefined,
    qrStatus: r.qr_status,
    detectedBank: r.detected_bank ?? undefined,
    detectedAmount:
      r.detected_amount != null && Number(r.detected_amount) > 0
        ? Number(r.detected_amount)
        : undefined,
    slipokStatus: r.slipok_status ?? undefined,
    slipokReceiverName: r.slipok_receiver_name ?? undefined,
    slipokReceiverAccount: r.slipok_receiver_account ?? undefined,
    slipokSenderName: r.slipok_sender_name ?? undefined,
    slipokMessage: r.slipok_message ?? undefined,
    slipokCheckedAt: r.slipok_checked_at ?? undefined,
    status: r.status,
    rejectReason: r.reject_reason ?? undefined,
    method: r.method,
    isHistorical: r.is_historical,
    paidAt: r.paid_at,
    reviewedAt: r.reviewed_at ?? undefined,
  };
}

function mapExpense(r: DbExpenseRow): Expense {
  return {
    id: r.id,
    title: r.title,
    amount: Number(r.amount),
    expenseDate: r.expense_date,
    category: r.category,
    receiptUrl: r.receipt_url ?? undefined,
    note: r.note ?? undefined,
    createdAt: r.created_at,
  };
}

function mapLedger(r: DbLedgerRow): HistoricalLedgerEntry {
  return {
    id: r.id,
    title: r.title,
    income: Number(r.income),
    expense: Number(r.expense),
    balanceAfter: Number(r.balance_after),
    date: r.date,
    note: r.note ?? undefined,
  };
}

interface ActionResult {
  success: boolean;
  error?: string;
}

interface SubmitPaymentResult extends ActionResult {
  autoApproved?: boolean;
  slipokStatus?: string;
  slipokMessage?: string;
}

interface AppActions {
  refreshData: () => Promise<void>;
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
  }) => Promise<SubmitPaymentResult>;
  approvePayment: (paymentId: string) => Promise<ActionResult>;
  approvePaymentsBatch: (paymentIds: string[]) => Promise<ActionResult>;
  rejectPayment: (paymentId: string, reason: string) => Promise<ActionResult>;
  revertPayment: (paymentId: string) => Promise<ActionResult>;
  markCashPayment: (studentId: string, roundId: string) => Promise<ActionResult>;
  markCashPaymentsBatch: (studentIds: string[], roundId: string) => Promise<ActionResult>;
  addRound: (r: Omit<FeeRound, "id" | "createdAt">) => Promise<ActionResult>;
  updateRound: (r: {
    id: string;
    title: string;
    amount: number;
    dueDate: string;
    description?: string;
  }) => Promise<ActionResult>;
  removeRound: (roundId: string) => Promise<ActionResult>;
  toggleRoundStatus: (roundId: string) => Promise<ActionResult>;
  addStudent: (s: Omit<Student, "id">) => Promise<ActionResult>;
  updateStudent: (s: {
    id: string;
    studentNo: number;
    prefix: string;
    firstName: string;
    lastName: string;
    nickname: string;
    note?: string;
  }) => Promise<ActionResult>;
  removeStudent: (id: string) => Promise<ActionResult>;
  importStudents: (list: Omit<Student, "id">[]) => Promise<ActionResult>;
  addExpense: (e: Omit<Expense, "id" | "createdAt">) => Promise<ActionResult>;
  removeExpense: (expenseId: string) => Promise<ActionResult>;
  addLedgerEntry: (e: {
    title: string;
    income: number;
    expense: number;
    date: string;
    note?: string;
  }) => Promise<ActionResult>;
  removeLedgerEntry: (entryId: string) => Promise<ActionResult>;
  updateSettings: (
    s: Partial<AccountSettings> & { newPasscode?: string }
  ) => Promise<ActionResult>;
  getSlipOkConfig: () => Promise<SlipOkConfig | null>;
  saveSlipOkConfig: (cfg: {
    enabled: boolean;
    autoApprove: boolean;
    branchId?: string;
    apiKey?: string;
    resetQuota?: boolean;
  }) => Promise<ActionResult & { config?: SlipOkConfig }>;
  verifySlipWithSlipOk: (
    paymentId: string
  ) => Promise<ActionResult & { slipokStatus?: string; autoApproved?: boolean; message?: string }>;
  loginAdmin: (passcode: string) => Promise<boolean>;
  logoutAdmin: () => void;
  getStudentPaymentStatus: (studentId: string, roundId: string) => PaymentStatus | "unpaid";
  getStudentRoundPayment: (studentId: string, roundId: string) => Payment | undefined;
  getLatestRejectedPayment: (studentId: string, roundId: string) => Payment | undefined;
  getUnpaidRounds: (studentId: string) => FeeRound[];
  getPendingPayments: () => (Payment & { student: Student })[];
  getPaymentHistory: () => (Payment & { student: Student })[];
  getRoundStats: (roundId: string) => { paid: number; pending: number; unpaid: number; total: number };
  getTotalBalance: () => number;
  getTotalIncome: () => number;
  getTotalExpense: () => number;
  checkDuplicateTransRef: (ref: string) => Promise<boolean>;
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
  isDefaultPasscode: boolean;
  isLoading: boolean;
  syncError: string | null;
  lastSyncedAt: string | null;
}

const DEFAULT_SETTINGS: AccountSettings = {
  bankName: INITIAL_SETTINGS.bankName,
  accountName: INITIAL_SETTINGS.accountName,
  accountNumber: INITIAL_SETTINGS.accountNumber,
  promptpayId: INITIAL_SETTINGS.promptpayId,
  qrImageUrl: INITIAL_SETTINGS.qrImageUrl,
};

const AppContext = createContext<(AppState & AppActions) | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [rounds, setRounds] = useState<FeeRound[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [adminPendingSlips, setAdminPendingSlips] = useState<Payment[]>([]);
  const [adminHistorySlips, setAdminHistorySlips] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settings, setSettings] = useState<AccountSettings>(DEFAULT_SETTINGS);
  const [historicalLedger, setHistoricalLedger] = useState<HistoricalLedgerEntry[]>([]);
  const [isAdminLoggedIn, setAdminLoggedIn] = useState(false);
  const [isDefaultPasscode, setIsDefaultPasscode] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const adminPasscodeRef = useRef<string>("");

  const fetchAdminPendingSlips = useCallback(async (passcode: string) => {
    if (!passcode) return;
    const [pendingRes, historyRes] = await Promise.all([
      supabase.rpc("admin_get_pending_payments", { p_passcode: passcode }),
      supabase.rpc("admin_get_payment_history", { p_passcode: passcode, p_limit: 30 }),
    ]);

    if (pendingRes.error) {
      if (pendingRes.error.message.includes("INVALID_PASSCODE")) {
        adminPasscodeRef.current = "";
        setAdminLoggedIn(false);
        setAdminPendingSlips([]);
        setAdminHistorySlips([]);
        try {
          sessionStorage.removeItem(ADMIN_SESSION_KEY);
        } catch {
          /* noop */
        }
      } else {
        setSyncError(`โหลดรูปสลิปไม่สำเร็จ: ${pendingRes.error.message}`);
      }
      return;
    }
    if (Array.isArray(pendingRes.data)) {
      setAdminPendingSlips(
        (pendingRes.data as Record<string, unknown>[]).map(normalizeRpcPayment)
      );
    }
    if (!historyRes.error && Array.isArray(historyRes.data)) {
      setAdminHistorySlips(
        (historyRes.data as Record<string, unknown>[]).map(normalizeRpcPayment)
      );
    }
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [
        studentsRes,
        roundsRes,
        paymentsRes,
        expensesRes,
        ledgerRes,
        settingsRes,
        defaultPassRes,
      ] = await Promise.all([
        supabase
          .from("students")
          .select("id, student_no, prefix, first_name, last_name, nickname, note, is_active")
          .eq("is_active", true)
          .order("student_no", { ascending: true }),
        supabase
          .from("fee_rounds")
          .select("id, title, amount, due_date, description, status, is_historical, created_at")
          .eq("is_deleted", false)
          .order("created_at", { ascending: true }),
        supabase
          .from("payments")
          .select(
            "id, student_id, round_ids, total_amount, trans_ref, qr_status, detected_bank, detected_amount, slipok_status, slipok_receiver_name, slipok_receiver_account, slipok_sender_name, slipok_message, slipok_checked_at, status, reject_reason, method, is_historical, paid_at, reviewed_at"
          )
          .order("paid_at", { ascending: false }),
        supabase
          .from("expenses")
          .select("id, title, amount, expense_date, category, receipt_url, note, created_at")
          .eq("is_deleted", false)
          .order("expense_date", { ascending: false }),
        supabase
          .from("historical_ledger")
          .select("id, title, income, expense, balance_after, date, note")
          .eq("is_deleted", false)
          .order("date", { ascending: false }),
        supabase
          .from("account_settings")
          .select(
            "bank_name, account_name, account_number, promptpay_id, qr_image_url, slipok_enabled, slipok_auto_approve, slipok_quota_exhausted_month"
          )
          .eq("id", 1)
          .maybeSingle(),
        supabase.rpc("is_default_passcode"),
      ]);

      const firstError =
        studentsRes.error ||
        roundsRes.error ||
        paymentsRes.error ||
        expensesRes.error ||
        ledgerRes.error ||
        settingsRes.error;

      if (firstError) {
        setSyncError("ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาลองรีเฟรชอีกครั้ง");
        setIsLoading(false);
        return;
      }

      setStudents((studentsRes.data as DbStudentRow[] | null)?.map(mapStudent) ?? []);
      setRounds((roundsRes.data as DbRoundRow[] | null)?.map(mapRound) ?? []);
      setPayments((paymentsRes.data as DbPaymentRow[] | null)?.map(mapPayment) ?? []);
      setExpenses((expensesRes.data as DbExpenseRow[] | null)?.map(mapExpense) ?? []);
      setHistoricalLedger((ledgerRes.data as DbLedgerRow[] | null)?.map(mapLedger) ?? []);

      if (settingsRes.data) {
        const s = settingsRes.data as DbSettingsRow;
        setSettings({
          bankName: s.bank_name,
          accountName: s.account_name,
          accountNumber: s.account_number,
          promptpayId: s.promptpay_id,
          qrImageUrl: s.qr_image_url || "",
          slipokEnabled: Boolean(s.slipok_enabled),
          slipokAutoApprove: Boolean(s.slipok_auto_approve),
          slipokQuotaExhaustedMonth: s.slipok_quota_exhausted_month ?? null,
        });
      }

      if (typeof defaultPassRes.data === "boolean") {
        setIsDefaultPasscode(defaultPassRes.data);
      }

      if (adminPasscodeRef.current) {
        await fetchAdminPendingSlips(adminPasscodeRef.current);
      }

      setSyncError(null);
      setLastSyncedAt(new Date().toISOString());
    } catch {
      setSyncError("เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล");
    } finally {
      setIsLoading(false);
    }
  }, [fetchAdminPendingSlips]);

  // Initial load + restore admin session + Realtime subscription
  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;

    const init = async () => {
      try {
        const savedPass = sessionStorage.getItem(ADMIN_SESSION_KEY);
        if (savedPass) {
          const { data: ok } = await supabase.rpc("verify_admin_passcode", {
            p_passcode: savedPass,
          });
          if (active && ok === true) {
            adminPasscodeRef.current = savedPass;
            setAdminLoggedIn(true);
          } else {
            sessionStorage.removeItem(ADMIN_SESSION_KEY);
          }
        }
      } catch {
        /* ignore sessionStorage errors */
      }
      if (active) {
        await refreshData();
      }
    };

    void init();

    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        if (active) void refreshData();
      }, 250);
    };

    const channel = supabase
      .channel("class-fund-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "fee_rounds" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "expenses" }, scheduleRefresh)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "historical_ledger" },
        scheduleRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "account_settings" },
        scheduleRefresh
      )
      .subscribe();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible" && active) {
        scheduleRefresh();
      }
    };
    window.addEventListener("focus", scheduleRefresh);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      window.removeEventListener("focus", scheduleRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      void supabase.removeChannel(channel);
    };
  }, [refreshData]);

  const checkDuplicateTransRef = useCallback(
    async (ref: string) => {
      if (!ref) return false;
      if (payments.some((p) => p.transRef === ref && p.status !== "rejected")) {
        return true;
      }
      const { data, error } = await supabase.rpc("check_duplicate_trans_ref", {
        p_trans_ref: ref,
      });
      if (error) return false;
      return Boolean(data);
    },
    [payments]
  );

  const submitPayment = useCallback(
    async (p: Parameters<AppActions["submitPayment"]>[0]): Promise<SubmitPaymentResult> => {
      const { data, error } = await supabase.rpc("submit_payment", {
        p_student_id: p.studentId,
        p_round_ids: p.roundIds,
        p_slip_data_url: p.slipDataUrl || "",
        p_trans_ref: p.transRef ?? null,
        p_qr_raw_payload: p.qrRawPayload ?? null,
        p_qr_status: p.qrStatus,
        p_detected_bank: p.detectedBank ?? null,
        p_detected_amount: p.detectedAmount ?? null,
      });

      if (error) {
        return { success: false, error: "ไม่สามารถบันทึกสลิปได้ กรุณาลองใหม่อีกครั้ง" };
      }

      const res = data as { success?: boolean; error?: string; id?: string } | null;
      if (!res?.success) {
        return { success: false, error: res?.error || "เกิดข้อผิดพลาดในการส่งสลิป" };
      }

      let autoApproved = false;
      let slipokStatus: string | undefined;
      let slipokMessage: string | undefined;

      // Attempt automatic verification via SlipOK Edge Function (silent fallback to manual queue if disabled/quota full)
      if (settings.slipokEnabled && res.id) {
        try {
          const { data: fnData } = await supabase.functions.invoke("verify-slip", {
            body: { paymentId: res.id },
          });
          if (fnData && typeof fnData === "object") {
            const verifyRes = fnData as {
              autoApproved?: boolean;
              slipokStatus?: string;
              message?: string;
            };
            autoApproved = Boolean(verifyRes.autoApproved);
            slipokStatus = verifyRes.slipokStatus;
            slipokMessage = verifyRes.message;
          }
        } catch {
          /* Ignore Edge Function failure; falls back cleanly to manual admin verification */
        }
      }

      await refreshData();
      return { success: true, autoApproved, slipokStatus, slipokMessage };
    },
    [refreshData, settings.slipokEnabled]
  );

  const runAdminRpc = useCallback(
    async (fnName: string, params: Record<string, unknown>): Promise<ActionResult> => {
      const passcode = adminPasscodeRef.current;
      if (!passcode) {
        setAdminLoggedIn(false);
        return { success: false, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
      }
      const { error } = await supabase.rpc(fnName, {
        p_passcode: passcode,
        ...params,
      });
      if (error) {
        if (error.message.includes("INVALID_PASSCODE")) {
          adminPasscodeRef.current = "";
          setAdminLoggedIn(false);
          setAdminPendingSlips([]);
          try {
            sessionStorage.removeItem(ADMIN_SESSION_KEY);
          } catch {
            /* noop */
          }
          return { success: false, error: "รหัสผ่านแอดมินไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่" };
        }
        return { success: false, error: error.message || "เกิดข้อผิดพลาดในการบันทึกข้อมูล" };
      }
      await refreshData();
      return { success: true };
    },
    [refreshData]
  );

  const approvePayment = useCallback(
    (paymentId: string) => runAdminRpc("admin_approve_payment", { p_payment_id: paymentId }),
    [runAdminRpc]
  );

  const approvePaymentsBatch = useCallback(
    (paymentIds: string[]) =>
      runAdminRpc("admin_approve_payments_batch", { p_payment_ids: paymentIds }),
    [runAdminRpc]
  );

  const rejectPayment = useCallback(
    (paymentId: string, reason: string) =>
      runAdminRpc("admin_reject_payment", { p_payment_id: paymentId, p_reason: reason }),
    [runAdminRpc]
  );

  const revertPayment = useCallback(
    async (paymentId: string): Promise<ActionResult> => {
      const passcode = adminPasscodeRef.current;
      if (!passcode) {
        setAdminLoggedIn(false);
        return { success: false, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
      }
      const { data, error } = await supabase.rpc("admin_revert_payment", {
        p_passcode: passcode,
        p_payment_id: paymentId,
      });
      if (error) {
        if (error.message.includes("INVALID_PASSCODE")) {
          adminPasscodeRef.current = "";
          setAdminLoggedIn(false);
          setAdminPendingSlips([]);
          setAdminHistorySlips([]);
          try {
            sessionStorage.removeItem(ADMIN_SESSION_KEY);
          } catch {
            /* noop */
          }
          return { success: false, error: "รหัสผ่านแอดมินไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่" };
        }
        return { success: false, error: error.message || "ยกเลิกรายการไม่สำเร็จ" };
      }
      const res = data as { success?: boolean; error?: string } | null;
      if (!res?.success) {
        return { success: false, error: res?.error || "ยกเลิกรายการไม่สำเร็จ" };
      }
      await refreshData();
      return { success: true };
    },
    [refreshData]
  );

  const markCashPayment = useCallback(
    (studentId: string, roundId: string) =>
      runAdminRpc("admin_mark_cash_payment", { p_student_id: studentId, p_round_id: roundId }),
    [runAdminRpc]
  );

  const markCashPaymentsBatch = useCallback(
    (studentIds: string[], roundId: string) =>
      runAdminRpc("admin_mark_cash_payments_batch", {
        p_student_ids: studentIds,
        p_round_id: roundId,
      }),
    [runAdminRpc]
  );

  const addRound = useCallback(
    (r: Omit<FeeRound, "id" | "createdAt">) =>
      runAdminRpc("admin_add_round", {
        p_title: r.title,
        p_amount: r.amount,
        p_due_date: r.dueDate,
        p_description: r.description ?? null,
        p_status: r.status,
      }),
    [runAdminRpc]
  );

  const updateRound = useCallback(
    (r: { id: string; title: string; amount: number; dueDate: string; description?: string }) =>
      runAdminRpc("admin_update_round", {
        p_round_id: r.id,
        p_title: r.title,
        p_amount: r.amount,
        p_due_date: r.dueDate,
        p_description: r.description ?? null,
      }),
    [runAdminRpc]
  );

  const removeRound = useCallback(
    (roundId: string) => runAdminRpc("admin_remove_round", { p_round_id: roundId }),
    [runAdminRpc]
  );

  const toggleRoundStatus = useCallback(
    (roundId: string) => runAdminRpc("admin_toggle_round_status", { p_round_id: roundId }),
    [runAdminRpc]
  );

  const addStudent = useCallback(
    (s: Omit<Student, "id">) =>
      runAdminRpc("admin_add_student", {
        p_student_no: s.studentNo,
        p_prefix: s.prefix,
        p_first_name: s.firstName,
        p_last_name: s.lastName,
        p_nickname: s.nickname,
        p_note: s.note ?? null,
      }),
    [runAdminRpc]
  );

  const updateStudent = useCallback(
    (s: {
      id: string;
      studentNo: number;
      prefix: string;
      firstName: string;
      lastName: string;
      nickname: string;
      note?: string;
    }) =>
      runAdminRpc("admin_update_student", {
        p_student_id: s.id,
        p_student_no: s.studentNo,
        p_prefix: s.prefix,
        p_first_name: s.firstName,
        p_last_name: s.lastName,
        p_nickname: s.nickname,
        p_note: s.note ?? null,
      }),
    [runAdminRpc]
  );

  const removeStudent = useCallback(
    (id: string) => runAdminRpc("admin_remove_student", { p_student_id: id }),
    [runAdminRpc]
  );

  const importStudents = useCallback(
    (list: Omit<Student, "id">[]) =>
      runAdminRpc("admin_import_students", { p_students: list }),
    [runAdminRpc]
  );

  const addExpense = useCallback(
    (e: Omit<Expense, "id" | "createdAt">) =>
      runAdminRpc("admin_add_expense", {
        p_title: e.title,
        p_amount: e.amount,
        p_expense_date: e.expenseDate,
        p_category: e.category,
        p_receipt_url: e.receiptUrl ?? null,
      }),
    [runAdminRpc]
  );

  const removeExpense = useCallback(
    (expenseId: string) => runAdminRpc("admin_remove_expense", { p_expense_id: expenseId }),
    [runAdminRpc]
  );

  const addLedgerEntry = useCallback(
    (e: { title: string; income: number; expense: number; date: string; note?: string }) =>
      runAdminRpc("admin_add_ledger_entry", {
        p_title: e.title,
        p_income: e.income,
        p_expense: e.expense,
        p_date: e.date,
        p_note: e.note ?? null,
      }),
    [runAdminRpc]
  );

  const removeLedgerEntry = useCallback(
    (entryId: string) => runAdminRpc("admin_remove_ledger_entry", { p_entry_id: entryId }),
    [runAdminRpc]
  );

  const updateSettings = useCallback(
    async (s: Partial<AccountSettings> & { newPasscode?: string }): Promise<ActionResult> => {
      const res = await runAdminRpc("admin_update_settings", {
        p_bank_name: s.bankName ?? settings.bankName,
        p_account_name: s.accountName ?? settings.accountName,
        p_account_number: s.accountNumber ?? settings.accountNumber,
        p_promptpay_id: s.promptpayId ?? settings.promptpayId,
        p_qr_image_url: s.qrImageUrl ?? settings.qrImageUrl,
        p_new_passcode: s.newPasscode?.trim() || null,
      });

      if (res.success && s.newPasscode && s.newPasscode.trim()) {
        const nextPass = s.newPasscode.trim();
        adminPasscodeRef.current = nextPass;
        try {
          sessionStorage.setItem(ADMIN_SESSION_KEY, nextPass);
        } catch {
          /* noop */
        }
        await refreshData();
      }
      return res;
    },
    [runAdminRpc, settings, refreshData]
  );

  const getSlipOkConfig = useCallback(async (): Promise<SlipOkConfig | null> => {
    const passcode = adminPasscodeRef.current;
    if (!passcode) return null;
    const { data, error } = await supabase.rpc("admin_get_slipok_config", {
      p_passcode: passcode,
    });
    if (error || !data) return null;
    return data as SlipOkConfig;
  }, []);

  const saveSlipOkConfig = useCallback(
    async (cfg: {
      enabled: boolean;
      autoApprove: boolean;
      branchId?: string;
      apiKey?: string;
      resetQuota?: boolean;
    }): Promise<ActionResult & { config?: SlipOkConfig }> => {
      const passcode = adminPasscodeRef.current;
      if (!passcode) {
        return { success: false, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
      }
      const { data, error } = await supabase.rpc("admin_save_slipok_config", {
        p_passcode: passcode,
        p_enabled: cfg.enabled,
        p_auto_approve: cfg.autoApprove,
        p_branch_id: cfg.branchId ?? null,
        p_api_key: cfg.apiKey ?? null,
        p_reset_quota: cfg.resetQuota ?? false,
      });
      if (error) {
        return { success: false, error: error.message || "บันทึกการตั้งค่า SlipOK ไม่สำเร็จ" };
      }
      await refreshData();
      return { success: true, config: data as SlipOkConfig };
    },
    [refreshData]
  );

  const verifySlipWithSlipOk = useCallback(
    async (
      paymentId: string
    ): Promise<ActionResult & { slipokStatus?: string; autoApproved?: boolean; message?: string }> => {
      const passcode = adminPasscodeRef.current;
      if (!passcode) {
        return { success: false, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
      }
      const { data, error } = await supabase.functions.invoke("verify-slip", {
        body: { paymentId, passcode, force: true },
      });
      if (error) {
        return { success: false, error: error.message || "เรียก SlipOK ไม่สำเร็จ" };
      }
      const fnRes = (data || {}) as {
        ok?: boolean;
        slipokStatus?: string;
        autoApproved?: boolean;
        message?: string;
        error?: string;
      };
      await refreshData();
      if (fnRes.error === "UNAUTHORIZED") {
        return { success: false, error: "รหัสผ่านแอดมินไม่ถูกต้อง" };
      }
      return {
        success: true,
        slipokStatus: fnRes.slipokStatus,
        autoApproved: fnRes.autoApproved,
        message: fnRes.message,
      };
    },
    [refreshData]
  );

  const loginAdmin = useCallback(
    async (passcode: string): Promise<boolean> => {
      const trimmed = passcode.trim();
      if (!trimmed) return false;
      const { data, error } = await supabase.rpc("verify_admin_passcode", {
        p_passcode: trimmed,
      });
      if (error || data !== true) {
        return false;
      }
      adminPasscodeRef.current = trimmed;
      setAdminLoggedIn(true);
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, trimmed);
      } catch {
        /* noop */
      }
      await fetchAdminPendingSlips(trimmed);
      return true;
    },
    [fetchAdminPendingSlips]
  );

  const logoutAdmin = useCallback(() => {
    adminPasscodeRef.current = "";
    setAdminLoggedIn(false);
    setAdminPendingSlips([]);
    setAdminHistorySlips([]);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      /* noop */
    }
  }, []);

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

  const getStudentRoundPayment = useCallback(
    (studentId: string, roundId: string): Payment | undefined => {
      const relevant = payments.filter(
        (p) => p.studentId === studentId && p.roundIds.includes(roundId)
      );
      return (
        relevant.find((p) => p.status === "approved") ??
        relevant.find((p) => p.status === "pending")
      );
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
    const source = isAdminLoggedIn && adminPendingSlips.length > 0
      ? adminPendingSlips
      : payments.filter((p) => p.status === "pending");

    return source
      .map((p) => {
        const student = students.find((s) => s.id === p.studentId);
        return student ? { ...p, student } : null;
      })
      .filter((x): x is Payment & { student: Student } => x !== null)
      .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
  }, [isAdminLoggedIn, adminPendingSlips, payments, students]);

  const getPaymentHistory = useCallback((): (Payment & { student: Student })[] => {
    const source =
      isAdminLoggedIn && adminHistorySlips.length > 0
        ? adminHistorySlips
        : payments
            .filter((p) => !p.isHistorical && (p.status === "approved" || p.status === "rejected"))
            .slice(0, 30);

    return source
      .map((p) => {
        const student = students.find((s) => s.id === p.studentId);
        return student ? { ...p, student } : null;
      })
      .filter((x): x is Payment & { student: Student } => x !== null)
      .sort(
        (a, b) =>
          new Date(b.reviewedAt ?? b.paidAt).getTime() -
          new Date(a.reviewedAt ?? a.paidAt).getTime()
      );
  }, [isAdminLoggedIn, adminHistorySlips, payments, students]);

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
    const historicalExpense = historicalLedger.reduce((s, e) => s + e.expense, 0);
    const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);
    return historicalExpense + expenseTotal;
  }, [historicalLedger, expenses]);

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
      isDefaultPasscode,
      isLoading,
      syncError,
      lastSyncedAt,
      refreshData,
      submitPayment,
      approvePayment,
      approvePaymentsBatch,
      rejectPayment,
      revertPayment,
      markCashPayment,
      markCashPaymentsBatch,
      addRound,
      updateRound,
      removeRound,
      toggleRoundStatus,
      addStudent,
      updateStudent,
      removeStudent,
      importStudents,
      addExpense,
      removeExpense,
      addLedgerEntry,
      removeLedgerEntry,
      updateSettings,
      getSlipOkConfig,
      saveSlipOkConfig,
      verifySlipWithSlipOk,
      loginAdmin,
      logoutAdmin,
      getStudentPaymentStatus,
      getStudentRoundPayment,
      getLatestRejectedPayment,
      getUnpaidRounds,
      getPendingPayments,
      getPaymentHistory,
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
      isDefaultPasscode,
      isLoading,
      syncError,
      lastSyncedAt,
      refreshData,
      submitPayment,
      approvePayment,
      approvePaymentsBatch,
      rejectPayment,
      revertPayment,
      markCashPayment,
      markCashPaymentsBatch,
      addRound,
      updateRound,
      removeRound,
      toggleRoundStatus,
      addStudent,
      updateStudent,
      removeStudent,
      importStudents,
      addExpense,
      removeExpense,
      addLedgerEntry,
      removeLedgerEntry,
      updateSettings,
      getSlipOkConfig,
      saveSlipOkConfig,
      verifySlipWithSlipOk,
      loginAdmin,
      logoutAdmin,
      getStudentPaymentStatus,
      getStudentRoundPayment,
      getLatestRejectedPayment,
      getUnpaidRounds,
      getPendingPayments,
      getPaymentHistory,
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
