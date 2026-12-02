"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import Card from "@/components/Card";
import { useApp } from "@/store/AppContext";
import { AccountSettings, SlipOkConfig } from "@/types";
import { formatCurrency, formatThaiDate, formatThaiDateTime } from "@/lib/promptpay";
import { uploadMediaImage } from "@/lib/storage";
import { copyToClipboard } from "@/lib/clipboard";
import {
  exportRoundExcel,
  exportMonthlyExcel,
  collectAvailableMonths,
  formatThaiMonthLabel,
} from "@/lib/excel-export";
import {
  Lock,
  LogOut,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  Plus,
  ClipboardCopy,
  FileSpreadsheet,
  Users,
  Receipt,
  Settings,
  CreditCard,
  Banknote,
  QrCode,
  Image as ImageIcon,
  Trash2,
  Upload,
  Search,
  ChevronDown,
  ChevronUp,
  Loader2,
  Database,
  Pencil,
  RotateCcw,
  History,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  KeyRound,
  Link2,
  Check,
} from "lucide-react";

type Tab = "queue" | "rounds" | "members" | "expenses" | "settings";
type RoundPanel = "create" | "cash" | null;

function SettingsPanel({
  settings,
  onSave,
}: {
  settings: AccountSettings;
  onSave: (s: Partial<AccountSettings> & { newPasscode?: string }) => Promise<{
    success: boolean;
    error?: string;
  }>;
}) {
  const [bankName, setBankName] = useState(settings.bankName);
  const [accountName, setAccountName] = useState(settings.accountName);
  const [accountNumber, setAccountNumber] = useState(settings.accountNumber);
  const [promptpayId, setPromptpayId] = useState(settings.promptpayId);
  const [newPasscode, setNewPasscode] = useState("");
  const [qrPreview, setQrPreview] = useState(settings.qrImageUrl);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const qrFileRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg("");
    const res = await onSave({
      bankName,
      accountName,
      accountNumber,
      promptpayId,
      qrImageUrl: qrPreview,
      newPasscode: newPasscode.trim() || undefined,
    });
    setSaving(false);
    if (res.success) {
      setNewPasscode("");
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } else {
      setErrorMsg(res.error || "บันทึกการตั้งค่าไม่สำเร็จ");
    }
  };

  return (
    <Card>
      <div className="text-sm font-bold text-slate-800 mb-3">ตั้งค่าบัญชีรับเงิน & QR Code</div>
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อธนาคาร</label>
          <input
            type="text"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อบัญชี</label>
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">เลขที่บัญชี</label>
          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            เบอร์พร้อมเพย์ / เลขบัตร (ใช้สร้าง QR อัตโนมัติ)
          </label>
          <input
            type="text"
            value={promptpayId}
            onChange={(e) => setPromptpayId(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            เปลี่ยนรหัสผ่านแอดมิน (เว้นว่างหากไม่ต้องการเปลี่ยน)
          </label>
          <input
            type="password"
            inputMode="numeric"
            placeholder="กรอกรหัสผ่านใหม่..."
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono"
          />
        </div>
        <input
          ref={qrFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = async (ev) => {
              const uploaded = await uploadMediaImage(
                ev.target?.result as string,
                "qr",
                800,
                0.85
              );
              setQrPreview(uploaded.storedUrl);
            };
            reader.readAsDataURL(file);
          }}
        />
        <button
          onClick={() => qrFileRef.current?.click()}
          className="w-full py-2.5 border border-dashed border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors flex items-center justify-center gap-1.5"
        >
          <QrCode size={15} className="text-indigo-600" />
          {qrPreview ? "เปลี่ยนรูป QR Code" : "อัปโหลดรูป QR ธนาคารเอง (ไม่บังคับ)"}
        </button>
        {qrPreview && (
          <div className="flex flex-col items-center gap-1.5">
            <img
              src={qrPreview}
              alt="QR"
              className="w-40 h-40 object-contain rounded-xl border border-slate-200"
            />
            <button
              onClick={() => setQrPreview("")}
              className="text-xs text-rose-500 font-medium hover:underline"
            >
              ลบรูปนี้ (ใช้ PromptPay QR อัตโนมัติแทน)
            </button>
          </div>
        )}
        {errorMsg && (
          <p className="text-xs text-rose-600 font-medium">{errorMsg}</p>
        )}
        <button
          onClick={() => void handleSave()}
          disabled={saving}
          className="w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {saving ? (
            <>
              <Loader2 size={16} className="animate-spin" /> กำลังบันทึก...
            </>
          ) : saved ? (
            <>
              <CheckCircle2 size={16} /> บันทึกการตั้งค่าแล้ว!
            </>
          ) : (
            "บันทึกการตั้งค่า"
          )}
        </button>
      </div>
    </Card>
  );
}

function SlipOkSettingsCard({
  onLoad,
  onSave,
}: {
  onLoad: () => Promise<SlipOkConfig | null>;
  onSave: (cfg: {
    enabled: boolean;
    autoApprove: boolean;
    branchId?: string;
    apiKey?: string;
    resetQuota?: boolean;
  }) => Promise<{ success: boolean; error?: string; config?: SlipOkConfig }>;
}) {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [autoApprove, setAutoApprove] = useState(false);
  const [branchId, setBranchId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [quotaExhaustedMonth, setQuotaExhaustedMonth] = useState<string | null>(null);
  const [currentMonthBkk, setCurrentMonthBkk] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    const monthNow = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
    })
      .format(new Date())
      .slice(0, 7);

    void onLoad().then((cfg) => {
      if (cancelled) return;
      setCurrentMonthBkk(monthNow);
      if (cfg) {
        setEnabled(cfg.enabled);
        setAutoApprove(cfg.autoApprove);
        setBranchId(cfg.branchId || "");
        setHasApiKey(cfg.hasApiKey);
        setQuotaExhaustedMonth(cfg.quotaExhaustedMonth);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [onLoad]);

  const isQuotaFullThisMonth =
    Boolean(quotaExhaustedMonth) &&
    Boolean(currentMonthBkk) &&
    quotaExhaustedMonth === currentMonthBkk;

  const handleSave = async (resetQuota = false) => {
    setSaving(true);
    setErrMsg("");
    setSavedMsg("");
    const res = await onSave({
      enabled,
      autoApprove,
      branchId,
      apiKey: apiKey.trim() || undefined,
      resetQuota,
    });
    setSaving(false);
    if (!res.success) {
      setErrMsg(res.error || "บันทึกไม่สำเร็จ");
      return;
    }
    if (res.config) {
      setEnabled(res.config.enabled);
      setAutoApprove(res.config.autoApprove);
      setBranchId(res.config.branchId || "");
      setHasApiKey(res.config.hasApiKey);
      setQuotaExhaustedMonth(res.config.quotaExhaustedMonth);
    }
    setApiKey("");
    setSavedMsg(resetQuota ? "รีเซ็ตสถานะโควตาเรียบร้อยแล้ว" : "บันทึกการตั้งค่า SlipOK แล้ว!");
    setTimeout(() => setSavedMsg(""), 2500);
  };

  return (
    <Card>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <Sparkles size={16} />
          </span>
          <div>
            <div className="text-sm font-bold text-slate-800">ตรวจสลิปอัตโนมัติ (SlipOK)</div>
            <div className="text-[11px] text-slate-400">
              แพ็กเกจฟรี 100 สลิป/เดือน · สลับตรวจตาเปล่าอัตโนมัติเมื่อเต็มโควตา
            </div>
          </div>
        </div>
        {!loading && (
          <span
            className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
              !enabled
                ? "bg-slate-100 text-slate-500"
                : isQuotaFullThisMonth
                ? "bg-amber-100 text-amber-800"
                : branchId && hasApiKey
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {!enabled
              ? "ปิดอยู่"
              : isQuotaFullThisMonth
              ? "เกินโควตาเดือนนี้"
              : branchId && hasApiKey
              ? "พร้อมใช้งาน"
              : "รอใส่คีย์"}
          </span>
        )}
      </div>

      {loading ? (
        <div className="py-6 flex items-center justify-center text-xs text-slate-400 gap-2">
          <Loader2 size={15} className="animate-spin" /> กำลังโหลดการตั้งค่า SlipOK...
        </div>
      ) : (
        <div className="space-y-3">
          {isQuotaFullThisMonth && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle size={14} className="shrink-0" />
                โควตา SlipOK เดือนนี้ครบแล้ว — ระบบกำลังสลับไปตรวจด้วยตาเปล่าอัตโนมัติ
              </div>
              <button
                type="button"
                onClick={() => void handleSave(true)}
                disabled={saving}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 font-semibold text-[11px] hover:bg-amber-100/50"
              >
                <RefreshCw size={11} /> รีเซ็ตสถานะเพื่อลองเรียก SlipOK ใหม่
              </button>
            </div>
          )}

          {/* Toggle Enable */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-800">เปิดใช้งาน SlipOK ตรวจสลิป</div>
              <div className="text-[11px] text-slate-500">
                ตรวจยอดเงินจริง + ชื่อบัญชีผู้รับ + สลิปซ้ำกับธนาคารทันทีที่เพื่อนส่ง
              </div>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 rounded shrink-0"
            />
          </label>

          {/* Toggle Auto-Approve */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-800">
                อนุมัติอัตโนมัติเมื่อตรงทุกเงื่อนไข
              </div>
              <div className="text-[11px] text-slate-500">
                อนุมัติทันทีเฉพาะใบที่ยอดตรงและชื่อ/เลขบัญชีผู้รับตรงกับห้องเท่านั้น
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={(e) => setAutoApprove(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                SlipOK Branch ID
              </label>
              <input
                type="text"
                placeholder="เช่น 12345"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center justify-between">
                <span>SlipOK API Key (x-authorization)</span>
                {hasApiKey && (
                  <span className="text-[11px] text-emerald-600 font-semibold inline-flex items-center gap-1">
                    <KeyRound size={11} /> บันทึกไว้แล้ว
                  </span>
                )}
              </label>
              <input
                type="password"
                placeholder={
                  hasApiKey
                    ? "•••••••• (เว้นว่างไว้หากใช้คีย์เดิม)"
                    : "วาง API Key จากหน้า Dashboard ของ SlipOK"
                }
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="text-[11px] text-slate-500 bg-indigo-50/50 border border-indigo-100 rounded-xl p-2.5 leading-relaxed">
            วิธีตั้งค่า: สมัครแพ็กเกจฟรี (OK Basic 100 สลิป/เดือน) ที่{" "}
            <span className="font-semibold text-indigo-700">slipok.com</span> → สร้างสาขาแบบ{" "}
            <span className="font-semibold">API / LINE</span> → นำ{" "}
            <span className="font-mono">Branch ID</span> และ{" "}
            <span className="font-mono">API Key</span> มากรอกด้านบน (ระบบเก็บรหัสไว้ฝั่งเซิร์ฟเวอร์อย่างปลอดภัย)
          </div>

          {errMsg && <p className="text-xs text-rose-600 font-medium">{errMsg}</p>}
          {savedMsg && (
            <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle2 size={14} /> {savedMsg}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleSave(false)}
            disabled={saving}
            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold hover:opacity-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-60 shadow-xs"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" /> กำลังบันทึก...
              </>
            ) : (
              "บันทึกการตั้งค่า SlipOK"
            )}
          </button>
        </div>
      )}
    </Card>
  );
}

export default function AdminPage() {
  const app = useApp();
  const {
    isAdminLoggedIn,
    isDefaultPasscode,
    isLoading,
    lastSyncedAt,
    loginAdmin,
    logoutAdmin,
    rounds,
    students,
    payments,
    expenses,
    historicalLedger,
    settings,
    getPendingPayments,
    getPaymentHistory,
    getRoundStats,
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
    generateLineSummary,
    getStudentPaymentStatus,
  } = app;

  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("queue");
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [viewSlip, setViewSlip] = useState<string | null>(null);
  const [copiedRoundId, setCopiedRoundId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Rounds tab UI
  const [openRoundPanel, setOpenRoundPanel] = useState<RoundPanel>(null);
  const [newRoundTitle, setNewRoundTitle] = useState("");
  const [newRoundAmount, setNewRoundAmount] = useState("");
  const [newRoundDue, setNewRoundDue] = useState("");
  const [newRoundDesc, setNewRoundDesc] = useState("");
  const [roundToast, setRoundToast] = useState("");
  const [errorToast, setErrorToast] = useState("");
  const [confirmDeleteRoundId, setConfirmDeleteRoundId] = useState<string | null>(null);
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [editRoundTitle, setEditRoundTitle] = useState("");
  const [editRoundAmount, setEditRoundAmount] = useState("");
  const [editRoundDue, setEditRoundDue] = useState("");
  const [editRoundDesc, setEditRoundDesc] = useState("");

  // Approval history UI
  const [showHistory, setShowHistory] = useState(true);
  const [confirmRevertId, setConfirmRevertId] = useState<string | null>(null);
  const [currentMonthBkk, setCurrentMonthBkk] = useState("");

  useEffect(() => {
    const m = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
    })
      .format(new Date())
      .slice(0, 7);
    const id = setTimeout(() => setCurrentMonthBkk(m), 0);
    return () => clearTimeout(id);
  }, []);

  // Cash payment (multi-select batch)
  const [cashRoundId, setCashRoundId] = useState("");
  const [cashStudentSearch, setCashStudentSearch] = useState("");
  const [selectedCashStudentIds, setSelectedCashStudentIds] = useState<string[]>([]);

  // Batch slip approval
  const [selectedSlipIds, setSelectedSlipIds] = useState<string[]>([]);
  const [copiedMemberLinkId, setCopiedMemberLinkId] = useState<string | null>(null);

  // Members tab UI
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [newPrefix, setNewPrefix] = useState("นาย");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newNickname, setNewNickname] = useState("");
  const [newNote, setNewNote] = useState("");
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editStudentNo, setEditStudentNo] = useState("");
  const [editPrefix, setEditPrefix] = useState("นาย");
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editNickname, setEditNickname] = useState("");
  const [editNote, setEditNote] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);
  const [confirmDeleteExpenseId, setConfirmDeleteExpenseId] = useState<string | null>(null);
  const [confirmDeleteLedgerId, setConfirmDeleteLedgerId] = useState<string | null>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);

  // Expenses / Income form
  const [ledgerMode, setLedgerMode] = useState<"expense" | "income">("expense");
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState("");
  const [expCategory, setExpCategory] = useState("");
  const [expReceiptPreview, setExpReceiptPreview] = useState<string>("");
  const expFileRef = useRef<HTMLInputElement>(null);
  const [exportMonth, setExportMonth] = useState<string>("");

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
  const effectiveExportMonth = availableMonths.includes(exportMonth)
    ? exportMonth
    : availableMonths[0] ?? "";

  const pendingPayments = useMemo(() => getPendingPayments(), [getPendingPayments]);
  const paymentHistory = useMemo(() => getPaymentHistory(), [getPaymentHistory]);

  const showToast = (msg: string) => {
    setRoundToast(msg);
    setTimeout(() => setRoundToast(""), 2500);
  };

  const showError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(""), 3500);
  };

  const handleLogin = async () => {
    if (!passcode.trim() || isLoggingIn) return;
    setIsLoggingIn(true);
    const ok = await loginAdmin(passcode);
    setIsLoggingIn(false);
    if (!ok) {
      setLoginError(true);
    } else {
      setPasscode("");
    }
  };

  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = (ev.target?.result as string) || "";
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const maxNo = students.reduce((max, s) => Math.max(max, s.studentNo), 0);
      let nextNo = maxNo + 1;

      const parsed = lines
        .filter((line) => !line.startsWith("คำนำหน้า") && !line.startsWith(","))
        .map((line) => {
          const cols = line.split(",").map((c) => c.trim());
          if (cols.length < 2 || !cols[1]) return null;
          return {
            studentNo: nextNo++,
            prefix: cols[0] || "",
            firstName: cols[1] || "",
            lastName: cols[2] || "",
            nickname: cols[3] || cols[1] || "",
            note: cols[4] || undefined,
            isActive: true,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (parsed.length > 0) {
        setBusyKey("import");
        const res = await importStudents(parsed);
        setBusyKey(null);
        setImportMsg(
          res.success
            ? `นำเข้าสมาชิกเพิ่ม ${parsed.length} คนเรียบร้อย`
            : res.error || "นำเข้าไม่สำเร็จ"
        );
        setTimeout(() => setImportMsg(""), 3000);
      } else {
        setImportMsg("ไม่พบข้อมูลรายชื่อที่ถูกต้องในไฟล์ CSV");
        setTimeout(() => setImportMsg(""), 3000);
      }
      if (csvFileRef.current) csvFileRef.current.value = "";
    };
    reader.readAsText(file);
  };

  // ============ LOGIN SCREEN ============
  if (!isAdminLoggedIn) {
    return (
      <div className="min-h-screen pb-24 flex flex-col items-center justify-center px-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-7 w-full">
          <div className="text-center mb-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100/80 flex items-center justify-center mb-3 shadow-xs">
              <Lock size={28} className="text-indigo-600" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">เข้าสู่ระบบเหรัญญิก</h2>
            <p className="text-xs text-slate-500 mt-1">
              กรอกรหัสผ่านเพื่อตรวจสลิปและจัดการรอบเก็บเงิน
            </p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                รหัสผ่าน{isDefaultPasscode ? " (ค่าเริ่มต้น: 123456)" : ""}
              </label>
              <input
                type="password"
                inputMode="numeric"
                placeholder="••••••"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setLoginError(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleLogin();
                }}
                className={`w-full text-center text-xl tracking-[0.4em] py-3.5 border rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                  loginError ? "border-rose-400 bg-rose-50/40" : "border-slate-200"
                }`}
              />
            </div>
            {loginError && (
              <p className="text-xs text-rose-600 font-medium text-center">
                รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่
              </p>
            )}
            <button
              onClick={() => void handleLogin()}
              disabled={isLoggingIn || isLoading}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-2xl font-semibold hover:opacity-95 transition-all shadow-[0_4px_14px_rgba(79,70,229,0.25)] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> กำลังตรวจสอบ...
                </>
              ) : (
                "เข้าสู่ระบบ"
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "queue", label: "ตรวจสลิป", icon: CreditCard },
    { id: "rounds", label: "รอบเก็บเงิน", icon: Banknote },
    { id: "members", label: "สมาชิก", icon: Users },
    { id: "expenses", label: "รับ-จ่าย", icon: Receipt },
    { id: "settings", label: "ตั้งค่า", icon: Settings },
  ];

  const filteredMembers = students
    .filter((s) => s.isActive)
    .filter((s) => {
      if (!memberSearch.trim()) return true;
      const q = memberSearch.trim().toLowerCase();
      return (
        s.studentNo.toString().includes(q) ||
        s.firstName.toLowerCase().includes(q) ||
        s.lastName.toLowerCase().includes(q) ||
        s.nickname.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.studentNo - b.studentNo);

  return (
    <div className="min-h-screen pb-24">
      {/* Admin Top Header */}
      <div className="bg-white/90 backdrop-blur-md border-b border-slate-200/75 shadow-[0_2px_12px_rgba(15,23,42,0.03)] px-4 pt-5 pb-3.5 sticky top-0 z-20">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-[0_4px_12px_rgba(79,70,229,0.25)] shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">แอดมิน</h1>
              <p className="text-[11px] text-slate-500">
                รอตรวจ {pendingPayments.length} สลิป · {rounds.length} รอบเก็บเงิน
              </p>
            </div>
          </div>
          <button
            onClick={logoutAdmin}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/80 text-xs font-semibold text-slate-600 transition-colors border border-slate-200/60"
          >
            <LogOut size={14} /> ออก
          </button>
        </div>

        {/* Clean Tab Bar */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_2px_8px_rgba(79,70,229,0.25)]"
                  : "bg-slate-100/90 text-slate-600 hover:bg-slate-200/80"
              }`}
            >
              <tab.icon size={13} />
              {tab.label}
              {tab.id === "queue" && pendingPayments.length > 0 && (
                <span
                  className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === "queue" ? "bg-white text-indigo-600" : "bg-rose-500 text-white"
                  }`}
                >
                  {pendingPayments.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div key={activeTab} className="px-4 py-4 space-y-4 animate-slide-up">
        {errorToast && (
          <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3.5 py-2.5 rounded-2xl flex items-center gap-2">
            <AlertTriangle size={15} /> {errorToast}
          </div>
        )}
        {roundToast && (
          <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-2xl flex items-center gap-2">
            <CheckCircle2 size={15} /> {roundToast}
          </div>
        )}

        {/* ========== TAB 1: APPROVAL QUEUE ========== */}
        {activeTab === "queue" && (
          <>
            {settings.slipokEnabled &&
              settings.slipokQuotaExhaustedMonth &&
              currentMonthBkk &&
              settings.slipokQuotaExhaustedMonth === currentMonthBkk && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">โควตา SlipOK เดือนนี้เต็มแล้ว</div>
                    <div className="text-amber-800 mt-0.5">
                      ระบบสลับกลับมาโหมดตรวจสลิปด้วยตาเปล่าให้อัตโนมัติ และจะเริ่มใช้ SlipOK ใหม่อัตโนมัติในเดือนถัดไป
                    </div>
                  </div>
                </div>
              )}

            {pendingPayments.length === 0 ? (
              <Card className="text-center py-12">
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 flex items-center justify-center mb-3">
                  <CheckCircle2 size={34} className="text-emerald-500" />
                </div>
                <p className="text-base font-bold text-slate-800">ไม่มีสลิปรอตรวจสอบ</p>
                <p className="text-xs text-slate-400 mt-1">
                  เมื่อเพื่อนส่งสลิปเข้ามา รายการจะปรากฏที่นี่ทันทีแบบเรียลไทม์
                </p>
              </Card>
            ) : (
              <>
                {(() => {
                  const activeSelected = selectedSlipIds.filter((id) =>
                    pendingPayments.some((p) => p.id === id)
                  );
                  const readableIds = pendingPayments
                    .filter((p) => p.qrStatus === "readable")
                    .map((p) => p.id);
                  const allSelected =
                    pendingPayments.length > 0 && activeSelected.length === pendingPayments.length;

                  return (
                    <Card className="p-3! bg-slate-50/80 border-slate-200/80">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={allSelected}
                              onChange={() =>
                                setSelectedSlipIds(
                                  allSelected ? [] : pendingPayments.map((p) => p.id)
                                )
                              }
                              className="w-4 h-4 accent-indigo-600 rounded"
                            />
                            เลือกทั้งหมด ({pendingPayments.length})
                          </label>
                          {readableIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedSlipIds(readableIds)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-[11px] font-semibold hover:bg-emerald-50 transition-colors"
                            >
                              เลือกที่ QR ผ่าน ({readableIds.length})
                            </button>
                          )}
                        </div>

                        {activeSelected.length > 0 && (
                          <button
                            type="button"
                            disabled={busyKey === "batch-approve"}
                            onClick={async () => {
                              setBusyKey("batch-approve");
                              const res = await approvePaymentsBatch(activeSelected);
                              setBusyKey(null);
                              if (!res.success) {
                                showError(res.error || "อนุมัติแบบชุดไม่สำเร็จ");
                                return;
                              }
                              const count = activeSelected.length;
                              setSelectedSlipIds([]);
                              showToast(`อนุมัติสลิป ${count} รายการเรียบร้อยแล้ว`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
                          >
                            {busyKey === "batch-approve" ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={13} />
                            )}
                            อนุมัติที่เลือก ({activeSelected.length} ใบ)
                          </button>
                        )}
                      </div>
                    </Card>
                  );
                })()}

                {pendingPayments.map((p) => {
                  const roundNames = p.roundIds
                    .map((rid) => rounds.find((r) => r.id === rid)?.title)
                    .filter(Boolean)
                    .join(", ");
                  const isBusy = busyKey === p.id;
                  const isChecked = selectedSlipIds.includes(p.id);

                  return (
                    <Card
                      key={p.id}
                      className={isChecked ? "ring-2 ring-indigo-500/40 border-indigo-300" : ""}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setSelectedSlipIds((prev) =>
                                prev.includes(p.id)
                                  ? prev.filter((id) => id !== p.id)
                                  : [...prev, p.id]
                              )
                            }
                            aria-label={`เลือกสลิปของ ${p.student.firstName}`}
                            className="w-4 h-4 accent-indigo-600 rounded shrink-0"
                          />
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 font-bold text-sm flex items-center justify-center">
                            {p.student.studentNo}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {p.student.firstName} {p.student.lastName}
                            </div>
                            <div className="text-xs text-slate-500">{p.student.nickname}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-bold text-indigo-600">
                            {formatCurrency(p.totalAmount)} ฿
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatThaiDateTime(p.paidAt)}
                          </div>
                        </div>
                      </div>

                    <div className="text-xs font-medium text-slate-600 bg-slate-50 px-3 py-1.5 rounded-xl mb-2.5">
                      รายการ: <span className="font-bold text-slate-800">{roundNames}</span>
                    </div>

                    {/* QR Status */}
                    <div className="mb-3 space-y-1.5">
                      {p.qrStatus === "readable" ? (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl">
                          <CheckCircle2 size={15} className="shrink-0" />
                          <span>
                            QR ผ่าน (ไม่ซ้ำ)
                            {p.detectedBank ? ` · ${p.detectedBank}` : ""}
                            {p.detectedAmount != null && p.detectedAmount > 0
                              ? ` · ยอด ${formatCurrency(p.detectedAmount)} ฿`
                              : ""}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
                          <AlertTriangle size={15} className="shrink-0" />
                          <span>อ่าน QR ไม่ได้ — โปรดตรวจรูปสลิปด้วยตาเปล่า</span>
                        </div>
                      )}
                      {p.detectedAmount != null &&
                        p.detectedAmount > 0 &&
                        Math.abs(p.detectedAmount - p.totalAmount) > 0.01 && (
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
                            <AlertTriangle size={15} className="shrink-0" />
                            <span>
                              ยอดเงินใน QR ({formatCurrency(p.detectedAmount)} ฿) ไม่ตรงกับยอดแจ้ง (
                              {formatCurrency(p.totalAmount)} ฿)
                            </span>
                          </div>
                        )}

                      {/* SlipOK Verification Result */}
                      {p.slipokStatus && (
                        <div
                          className={`text-xs p-2.5 rounded-xl border space-y-1 ${
                            p.slipokStatus === "verified_match"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : p.slipokStatus === "amount_mismatch" ||
                                p.slipokStatus === "receiver_mismatch" ||
                                p.slipokStatus === "duplicate"
                              ? "bg-rose-50 border-rose-200 text-rose-800"
                              : "bg-amber-50 border-amber-200 text-amber-800"
                          }`}
                        >
                          <div className="font-semibold flex items-center gap-1.5">
                            {p.slipokStatus === "verified_match" ? (
                              <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                            ) : (
                              <AlertTriangle size={14} className="shrink-0" />
                            )}
                            <span>{p.slipokMessage || "ตรวจสอบผ่าน SlipOK แล้ว"}</span>
                          </div>
                          {(p.slipokReceiverName || p.slipokReceiverAccount || p.slipokSenderName) && (
                            <div className="text-[11px] opacity-90 pl-5 space-y-0.5">
                              {p.slipokReceiverName && (
                                <div>
                                  ผู้รับ: <span className="font-semibold">{p.slipokReceiverName}</span>
                                  {p.slipokReceiverAccount ? ` (${p.slipokReceiverAccount})` : ""}
                                </div>
                              )}
                              {p.slipokSenderName && <div>ผู้โอน: {p.slipokSenderName}</div>}
                            </div>
                          )}
                        </div>
                      )}

                      {settings.slipokEnabled && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busyKey === `slipok-${p.id}`}
                            onClick={async () => {
                              setBusyKey(`slipok-${p.id}`);
                              const res = await verifySlipWithSlipOk(p.id);
                              setBusyKey(null);
                              if (!res.success) {
                                showError(res.error || "ตรวจผ่าน SlipOK ไม่สำเร็จ");
                              } else if (res.autoApproved) {
                                showToast("SlipOK ยืนยันตรงทุกเงื่อนไข — อนุมัติยอดอัตโนมัติแล้ว");
                              } else if (res.message) {
                                showToast(res.message);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-[11px] font-semibold transition-colors disabled:opacity-50"
                          >
                            {busyKey === `slipok-${p.id}` ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Sparkles size={12} />
                            )}
                            {p.slipokStatus ? "เช็ก SlipOK อีกครั้ง" : "เช็กผ่าน SlipOK"}
                          </button>
                        </div>
                      )}
                    </div>

                    {p.slipUrl && (
                      <button
                        onClick={() => setViewSlip(p.slipUrl!)}
                        className="w-full mb-3 relative group rounded-2xl overflow-hidden border border-slate-200 bg-slate-50"
                      >
                        <img
                          src={p.slipUrl}
                          alt="สลิป"
                          className="w-full max-h-60 object-contain"
                        />
                        <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-medium flex items-center gap-1">
                          <Eye size={12} /> กดเพื่อขยาย
                        </div>
                      </button>
                    )}

                    {rejectId === p.id ? (
                      <div className="space-y-2 bg-rose-50/50 p-3 rounded-2xl border border-rose-200">
                        <input
                          type="text"
                          placeholder="ระบุเหตุผลที่ปฏิเสธ เช่น ยอดไม่ตรง, สลิปผิดใบ"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-200"
                        />
                        <div className="flex gap-2">
                          <button
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyKey(p.id);
                              const res = await rejectPayment(p.id, rejectReason);
                              setBusyKey(null);
                              if (!res.success) {
                                showError(res.error || "ปฏิเสธไม่สำเร็จ");
                                return;
                              }
                              setRejectId(null);
                              setRejectReason("");
                            }}
                            className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl text-sm font-semibold disabled:opacity-60"
                          >
                            {isBusy ? "กำลังบันทึก..." : "ยืนยันปฏิเสธ"}
                          </button>
                          <button
                            onClick={() => {
                              setRejectId(null);
                              setRejectReason("");
                            }}
                            className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2.5">
                        <button
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyKey(p.id);
                            const res = await approvePayment(p.id);
                            setBusyKey(null);
                            if (!res.success) showError(res.error || "อนุมัติไม่สำเร็จ");
                          }}
                          className="flex-1 py-3 bg-emerald-600 text-white rounded-2xl text-sm font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 size={17} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={17} />
                          )}
                          อนุมัติยอดนี้
                        </button>
                        <button
                          disabled={isBusy}
                          onClick={() => setRejectId(p.id)}
                          className="flex-1 py-3 bg-rose-50 text-rose-600 border border-rose-200 rounded-2xl text-sm font-semibold hover:bg-rose-100 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <XCircle size={17} /> ปฏิเสธ
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
              </>
            )}

            {/* Approval & Rejection History */}
            <Card>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center justify-between w-full"
              >
                <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <History size={16} className="text-indigo-600" />
                  ประวัติการตรวจสลิป &amp; เงินสดล่าสุด ({paymentHistory.length})
                </div>
                <ChevronDown
                  size={18}
                  className={`text-slate-400 transition-transform ${
                    showHistory ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showHistory && (
                <div className="mt-3 divide-y divide-slate-100">
                  {paymentHistory.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-5">
                      ยังไม่มีประวัติรายการที่อนุมัติหรือปฏิเสธ
                    </p>
                  ) : (
                    paymentHistory.map((p) => {
                      const roundNames = p.roundIds
                        .map((rid) => rounds.find((r) => r.id === rid)?.title)
                        .filter(Boolean)
                        .join(", ");
                      const isConfirmingRevert = confirmRevertId === p.id;
                      const isBusy = busyKey === `revert-${p.id}`;

                      return (
                        <div key={p.id} className="py-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center shrink-0">
                                {p.student.studentNo}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-800 truncate">
                                  {p.student.firstName} {p.student.lastName}{" "}
                                  <span className="text-xs font-normal text-slate-400">
                                    ({p.student.nickname})
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {roundNames || "รอบเก็บเงิน"} ·{" "}
                                  {p.method === "cash" ? "เงินสด" : "โอนเงิน"} ·{" "}
                                  {formatCurrency(p.totalAmount)} ฿ ·{" "}
                                  {formatThaiDateTime(p.reviewedAt || p.paidAt)}
                                </div>
                                {p.status === "rejected" && p.rejectReason && (
                                  <div className="text-[11px] text-rose-600 font-medium mt-0.5">
                                    เหตุผล: {p.rejectReason}
                                  </div>
                                )}
                              </div>
                            </div>

                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                                p.status === "approved"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
                            >
                              {p.status === "approved" ? "อนุมัติแล้ว" : "ถูกปฏิเสธ"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {p.slipUrl && (
                              <button
                                onClick={() => setViewSlip(p.slipUrl!)}
                                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye size={13} /> ดูสลิป
                              </button>
                            )}
                            {isConfirmingRevert ? (
                              <div className="flex items-center gap-1.5 flex-1 justify-end animate-fade-in">
                                <span className="text-[11px] text-amber-800 font-medium">
                                  {p.method === "cash"
                                    ? "ยกเลิกรับเงินสด?"
                                    : "ส่งกลับคิวรอตรวจ?"}
                                </span>
                                <button
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyKey(`revert-${p.id}`);
                                    const res = await revertPayment(p.id);
                                    setBusyKey(null);
                                    if (!res.success) {
                                      showError(res.error || "ยกเลิกรายการไม่สำเร็จ");
                                    } else {
                                      showToast(
                                        p.method === "cash"
                                          ? "ยกเลิกรายการเงินสดแล้ว"
                                          : "ย้ายสลิปกลับไปคิวรอตรวจแล้ว"
                                      );
                                    }
                                    setConfirmRevertId(null);
                                  }}
                                  className="px-2.5 py-1 bg-amber-600 text-white rounded-lg text-[11px] font-semibold disabled:opacity-50"
                                >
                                  {isBusy ? "กำลังทำ..." : "ยืนยัน"}
                                </button>
                                <button
                                  onClick={() => setConfirmRevertId(null)}
                                  className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-medium"
                                >
                                  ไม่
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setConfirmRevertId(p.id)}
                                className="ml-auto px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <RotateCcw size={12} />
                                {p.method === "cash" ? "ยกเลิกเงินสด" : "ยกเลิก / ตรวจใหม่"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </Card>
          </>
        )}

        {/* ========== TAB 2: ROUNDS ========== */}
        {activeTab === "rounds" && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() =>
                  setOpenRoundPanel(openRoundPanel === "create" ? null : "create")
                }
                className={`py-3 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all border ${
                  openRoundPanel === "create"
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                    : "bg-white text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                }`}
              >
                <Plus size={16} /> สร้างรอบเก็บเงินใหม่
              </button>
              <button
                onClick={() => {
                  const next = openRoundPanel === "cash" ? null : "cash";
                  setOpenRoundPanel(next);
                  if (next === "cash" && !cashRoundId) {
                    const firstOpen = rounds.find((r) => r.status === "open");
                    if (firstOpen) setCashRoundId(firstOpen.id);
                  }
                }}
                className={`py-3 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all border ${
                  openRoundPanel === "cash"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                }`}
              >
                <Banknote size={16} /> รับเงินสดหน้าห้อง
              </button>
            </div>

            {/* Panel 1: Create Round */}
            {openRoundPanel === "create" && (
              <div className="animate-slide-up">
              <Card className="border-indigo-200 bg-indigo-50/20">
                <div className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center">
                    <Plus size={14} />
                  </span>
                  สร้างรอบเก็บเงินใหม่
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      ชื่อรอบเก็บเงิน *
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น เงินเก็บมกราคม หรือ ค่าชีทสอบ"
                      value={newRoundTitle}
                      onChange={(e) => setNewRoundTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        ยอดต่อคน (บาท) *
                      </label>
                      <input
                        type="number"
                        placeholder="100"
                        value={newRoundAmount}
                        onChange={(e) => setNewRoundAmount(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        วันครบกำหนด
                      </label>
                      <input
                        type="date"
                        value={newRoundDue}
                        onChange={(e) => setNewRoundDue(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      รายละเอียดเพิ่มเติม (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น เก็บค่าเอกสารประกอบการเรียน"
                      value={newRoundDesc}
                      onChange={(e) => setNewRoundDesc(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <button
                    onClick={async () => {
                      const amt = parseFloat(newRoundAmount);
                      if (!newRoundTitle.trim() || isNaN(amt) || amt <= 0) return;
                      setBusyKey("create-round");
                      const res = await addRound({
                        title: newRoundTitle.trim(),
                        amount: amt,
                        dueDate: newRoundDue || new Date().toISOString().slice(0, 10),
                        description: newRoundDesc.trim() || undefined,
                        status: "open",
                      });
                      setBusyKey(null);
                      if (!res.success) {
                        showError(res.error || "สร้างรอบไม่สำเร็จ");
                        return;
                      }
                      setNewRoundTitle("");
                      setNewRoundAmount("");
                      setNewRoundDue("");
                      setNewRoundDesc("");
                      setOpenRoundPanel(null);
                      showToast("สร้างรอบเก็บเงินใหม่เรียบร้อยแล้ว");
                    }}
                    disabled={
                      busyKey === "create-round" ||
                      !newRoundTitle.trim() ||
                      !newRoundAmount ||
                      parseFloat(newRoundAmount) <= 0
                    }
                    className="w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-40"
                  >
                    {busyKey === "create-round" ? "กำลังบันทึก..." : "บันทึกรอบเก็บเงิน"}
                  </button>
                </div>
              </Card>
              </div>
            )}

            {/* Panel 2: Cash Payment (Multi-select Batch) */}
            {openRoundPanel === "cash" && (
              <div className="animate-slide-up">
              <Card className="border-emerald-200 bg-emerald-50/20">
                <div className="text-sm font-bold text-slate-800 mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <Banknote size={14} />
                    </span>
                    บันทึกเพื่อนจ่ายเงินสด (เลือกได้หลายคน)
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      1. เลือกรอบที่จ่าย
                    </label>
                    <select
                      value={cashRoundId}
                      onChange={(e) => {
                        setCashRoundId(e.target.value);
                        setSelectedCashStudentIds([]);
                      }}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="">-- เลือกรอบเก็บเงิน --</option>
                      {rounds
                        .filter((r) => r.status === "open")
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title} ({formatCurrency(r.amount)} ฿)
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      2. เลือกเพื่อนที่จ่ายเงินสด (พิมพ์ค้นหาหรือติ๊กหลายคนพร้อมกัน)
                    </label>
                    <input
                      type="text"
                      placeholder="พิมพ์เลขที่, ชื่อจริง หรือชื่อเล่น (หรือเว้นว่างเพื่อดูทั้งหมด)"
                      value={cashStudentSearch}
                      onChange={(e) => setCashStudentSearch(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  {cashRoundId && (() => {
                    const selectedCashRound = rounds.find((r) => r.id === cashRoundId);
                    const q = cashStudentSearch.trim().toLowerCase();
                    const unpaidCandidates = students
                      .filter(
                        (s) =>
                          s.isActive &&
                          getStudentPaymentStatus(s.id, cashRoundId) === "unpaid" &&
                          (!q ||
                            s.studentNo.toString().includes(q) ||
                            s.firstName.toLowerCase().includes(q) ||
                            s.lastName.toLowerCase().includes(q) ||
                            s.nickname.toLowerCase().includes(q))
                      )
                      .sort((a, b) => a.studentNo - b.studentNo);

                    const validSelected = selectedCashStudentIds.filter((id) =>
                      students.some(
                        (s) =>
                          s.id === id &&
                          s.isActive &&
                          getStudentPaymentStatus(s.id, cashRoundId) === "unpaid"
                      )
                    );
                    const allVisibleSelected =
                      unpaidCandidates.length > 0 &&
                      unpaidCandidates.every((s) => validSelected.includes(s.id));

                    return (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs px-0.5">
                          <span className="text-slate-500">
                            ค้างจ่าย {unpaidCandidates.length} คน
                          </span>
                          <div className="flex items-center gap-2">
                            {unpaidCandidates.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (allVisibleSelected) {
                                    const visibleSet = new Set(unpaidCandidates.map((s) => s.id));
                                    setSelectedCashStudentIds((prev) =>
                                      prev.filter((id) => !visibleSet.has(id))
                                    );
                                  } else {
                                    setSelectedCashStudentIds((prev) =>
                                      Array.from(
                                        new Set([...prev, ...unpaidCandidates.map((s) => s.id)])
                                      )
                                    );
                                  }
                                }}
                                className="text-emerald-700 font-semibold hover:underline"
                              >
                                {allVisibleSelected ? "ยกเลิกที่แสดง" : "เลือกทั้งหมดที่แสดง"}
                              </button>
                            )}
                            {validSelected.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedCashStudentIds([])}
                                className="text-slate-400 hover:text-slate-600"
                              >
                                ล้าง ({validSelected.length})
                              </button>
                            )}
                          </div>
                        </div>

                        {unpaidCandidates.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-4 bg-white rounded-xl border border-slate-200/70">
                            {q ? "ไม่พบเพื่อนที่ค้างจ่ายตามคำค้นหา" : "รอบนี้ไม่มีเพื่อนค้างจ่ายแล้ว"}
                          </p>
                        ) : (
                          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                            {unpaidCandidates.map((s) => {
                              const checked = validSelected.includes(s.id);
                              return (
                                <div
                                  key={s.id}
                                  className={`px-3 py-2 bg-white border rounded-xl text-sm flex items-center justify-between gap-2 transition-colors ${
                                    checked
                                      ? "border-emerald-400 bg-emerald-50/40"
                                      : "border-slate-200 hover:border-emerald-300"
                                  }`}
                                >
                                  <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer select-none">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setSelectedCashStudentIds((prev) =>
                                          prev.includes(s.id)
                                            ? prev.filter((id) => id !== s.id)
                                            : [...prev, s.id]
                                        )
                                      }
                                      className="w-4 h-4 accent-emerald-600 rounded shrink-0"
                                    />
                                    <span className="truncate font-medium text-slate-800">
                                      {s.studentNo}. {s.firstName} {s.lastName} ({s.nickname})
                                    </span>
                                  </label>
                                  <button
                                    type="button"
                                    disabled={busyKey === `cash-${s.id}`}
                                    onClick={async () => {
                                      setBusyKey(`cash-${s.id}`);
                                      const res = await markCashPayment(s.id, cashRoundId);
                                      setBusyKey(null);
                                      if (!res.success) {
                                        showError(res.error || "บันทึกเงินสดไม่สำเร็จ");
                                        return;
                                      }
                                      setSelectedCashStudentIds((prev) =>
                                        prev.filter((id) => id !== s.id)
                                      );
                                      showToast(
                                        `บันทึก ${s.firstName} (${s.nickname}) จ่ายเงินสดเรียบร้อย`
                                      );
                                    }}
                                    className="text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg shrink-0 disabled:opacity-50"
                                  >
                                    {busyKey === `cash-${s.id}` ? "กำลังทำ..." : "+ ทันที"}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {validSelected.length > 0 && (
                          <button
                            type="button"
                            disabled={busyKey === "batch-cash"}
                            onClick={async () => {
                              setBusyKey("batch-cash");
                              const res = await markCashPaymentsBatch(validSelected, cashRoundId);
                              setBusyKey(null);
                              if (!res.success) {
                                showError(res.error || "บันทึกจ่ายเงินสดหลายคนไม่สำเร็จ");
                                return;
                              }
                              const count = validSelected.length;
                              setSelectedCashStudentIds([]);
                              showToast(`บันทึกจ่ายเงินสด ${count} คนเรียบร้อยแล้ว`);
                            }}
                            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            {busyKey === "batch-cash" ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={16} />
                            )}
                            บันทึกจ่ายเงินสดที่เลือก ({validSelected.length} คน
                            {selectedCashRound
                              ? ` · รวม ${formatCurrency(
                                  validSelected.length * selectedCashRound.amount
                                )} ฿`
                              : ""}
                            )
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </Card>
              </div>
            )}

            {/* Section Title */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                รายการรอบเก็บเงินทั้งหมด ({rounds.length})
              </span>
              <span className="text-[11px] text-slate-400">กดที่ป้ายสถานะเพื่อเปิด/ปิดรับเงิน</span>
            </div>

            {/* Round Cards */}
            {rounds.map((r) => {
              const st = getRoundStats(r.id);
              const pct = st.total > 0 ? Math.round((st.paid / st.total) * 100) : 0;
              const isConfirmingDelete = confirmDeleteRoundId === r.id;

              return (
                <Card key={r.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-bold text-slate-900 truncate">{r.title}</span>
                        {r.isHistorical && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium shrink-0">
                            ย้อนหลัง
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <span className="font-semibold text-indigo-600">
                          {formatCurrency(r.amount)} ฿/คน
                        </span>{" "}
                        · ครบกำหนด {formatThaiDate(r.dueDate)}
                      </div>
                      {r.description && (
                        <div className="text-xs text-slate-400 mt-1">{r.description}</div>
                      )}
                    </div>
                    <button
                      disabled={busyKey === `toggle-${r.id}`}
                      onClick={async () => {
                        setBusyKey(`toggle-${r.id}`);
                        const res = await toggleRoundStatus(r.id);
                        setBusyKey(null);
                        if (!res.success) showError(res.error || "เปลี่ยนสถานะไม่สำเร็จ");
                      }}
                      className={`text-xs px-3 py-1 rounded-full font-semibold shrink-0 transition-colors disabled:opacity-50 ${
                        r.status === "open"
                          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {r.status === "open" ? "● เปิดรับเงิน" : "ปิดรอบแล้ว"}
                    </button>
                  </div>

                  {/* Mini progress */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>
                        จ่ายแล้ว <strong className="text-emerald-600">{st.paid}</strong> · รอตรวจ{" "}
                        <strong className="text-amber-600">{st.pending}</strong> · ค้าง{" "}
                        <strong className="text-rose-600">{st.unpaid}</strong> / {st.total} คน
                      </span>
                      <span className="font-bold text-slate-700">{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Quick Actions directly on the Round Card */}
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={async () => {
                        const ok = await copyToClipboard(generateLineSummary(r.id));
                        if (ok) {
                          setCopiedRoundId(r.id);
                          setTimeout(() => setCopiedRoundId(null), 2000);
                        }
                      }}
                      className="flex-1 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ClipboardCopy size={13} />
                      {copiedRoundId === r.id ? "คัดลอกแล้ว!" : "คัดลอกส่ง LINE"}
                    </button>
                    <button
                      disabled={busyKey === `xlsx-${r.id}`}
                      onClick={async () => {
                        setBusyKey(`xlsx-${r.id}`);
                        try {
                          await exportRoundExcel({
                            round: r,
                            rounds,
                            students,
                            payments,
                            expenses,
                            historicalLedger,
                          });
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                      className="py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      title="ดาวน์โหลดไฟล์ Excel (.xlsx)"
                    >
                      <FileSpreadsheet size={13} />
                      {busyKey === `xlsx-${r.id}` ? "กำลังสร้าง..." : "Excel"}
                    </button>
                    <button
                      onClick={() => {
                        if (editingRoundId === r.id) {
                          setEditingRoundId(null);
                        } else {
                          setEditingRoundId(r.id);
                          setEditRoundTitle(r.title);
                          setEditRoundAmount(String(r.amount));
                          setEditRoundDue(r.dueDate || "");
                          setEditRoundDesc(r.description || "");
                          setConfirmDeleteRoundId(null);
                        }
                      }}
                      className={`p-2 rounded-xl transition-colors ${
                        editingRoundId === r.id
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                      }`}
                      title="แก้ไขรอบเก็บเงิน"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => {
                        setConfirmDeleteRoundId(isConfirmingDelete ? null : r.id);
                        setEditingRoundId(null);
                      }}
                      className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-colors"
                      title="ลบรอบเก็บเงิน"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {editingRoundId === r.id && (
                    <div className="mt-3 p-3.5 bg-indigo-50/40 border border-indigo-200 rounded-2xl space-y-2.5 animate-slide-up">
                      <div className="text-xs font-bold text-indigo-800">แก้ไขข้อมูลรอบเก็บเงิน</div>
                      <input
                        type="text"
                        placeholder="ชื่อรอบเก็บเงิน *"
                        value={editRoundTitle}
                        onChange={(e) => setEditRoundTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          placeholder="ยอดต่อคน (บาท) *"
                          value={editRoundAmount}
                          onChange={(e) => setEditRoundAmount(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                        />
                        <input
                          type="date"
                          value={editRoundDue}
                          onChange={(e) => setEditRoundDue(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
                        value={editRoundDesc}
                        onChange={(e) => setEditRoundDesc(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          disabled={
                            busyKey === `edit-round-${r.id}` ||
                            !editRoundTitle.trim() ||
                            !editRoundAmount ||
                            parseFloat(editRoundAmount) <= 0
                          }
                          onClick={async () => {
                            const amt = parseFloat(editRoundAmount);
                            if (!editRoundTitle.trim() || isNaN(amt) || amt <= 0) return;
                            setBusyKey(`edit-round-${r.id}`);
                            const res = await updateRound({
                              id: r.id,
                              title: editRoundTitle.trim(),
                              amount: amt,
                              dueDate: editRoundDue || r.dueDate,
                              description: editRoundDesc.trim() || undefined,
                            });
                            setBusyKey(null);
                            if (!res.success) {
                              showError(res.error || "แก้ไขรอบไม่สำเร็จ");
                              return;
                            }
                            setEditingRoundId(null);
                            showToast(`แก้ไขรอบ "${editRoundTitle.trim()}" เรียบร้อย`);
                          }}
                          className="flex-1 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {busyKey === `edit-round-${r.id}` ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                        </button>
                        <button
                          onClick={() => setEditingRoundId(null)}
                          className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-medium"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    </div>
                  )}

                  {isConfirmingDelete && (
                    <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-2">
                      <span className="text-xs text-rose-700 font-semibold">
                        ยืนยันลบรอบ &quot;{r.title}&quot;?
                      </span>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          disabled={busyKey === `del-round-${r.id}`}
                          onClick={async () => {
                            setBusyKey(`del-round-${r.id}`);
                            const res = await removeRound(r.id);
                            setBusyKey(null);
                            if (!res.success) {
                              showError(res.error || "ลบรอบไม่สำเร็จ");
                              return;
                            }
                            setConfirmDeleteRoundId(null);
                            if (cashRoundId === r.id) setCashRoundId("");
                            showToast(`ลบรอบ "${r.title}" เรียบร้อย`);
                          }}
                          className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
                        >
                          {busyKey === `del-round-${r.id}` ? "กำลังลบ..." : "ลบเลย"}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteRoundId(null)}
                          className="px-3 py-1.5 bg-white text-slate-600 rounded-lg text-xs font-medium border border-slate-200"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </>
        )}

        {/* ========== TAB 3: MEMBERS ========== */}
        {activeTab === "members" && (
          <>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddMember(!showAddMember)}
                className="flex-1 py-2.5 px-3 bg-white border border-indigo-200 text-indigo-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-indigo-50"
              >
                <Plus size={15} /> เพิ่มสมาชิกใหม่
                {showAddMember ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleCsvImport}
              />
              <button
                disabled={busyKey === "import"}
                onClick={() => csvFileRef.current?.click()}
                className="py-2.5 px-4 bg-white border border-slate-200 text-slate-700 rounded-2xl text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 disabled:opacity-50"
              >
                <Upload size={14} /> Import CSV
              </button>
            </div>

            {importMsg && (
              <div className="text-xs font-medium bg-indigo-50 border border-indigo-200 text-indigo-700 px-3.5 py-2.5 rounded-xl">
                {importMsg}
              </div>
            )}

            {showAddMember && (
              <div className="animate-slide-up">
              <Card>
                <div className="text-sm font-bold text-slate-800 mb-3">เพิ่มรายชื่อนักเรียน</div>
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <select
                      value={newPrefix}
                      onChange={(e) => setNewPrefix(e.target.value)}
                      className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                    >
                      <option value="นาย">นาย</option>
                      <option value="นางสาว">นางสาว</option>
                    </select>
                    <input
                      type="text"
                      placeholder="ชื่อจริง *"
                      value={newFirstName}
                      onChange={(e) => setNewFirstName(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm"
                    />
                    <input
                      type="text"
                      placeholder="นามสกุล"
                      value={newLastName}
                      onChange={(e) => setNewLastName(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="ชื่อเล่น"
                      value={newNickname}
                      onChange={(e) => setNewNickname(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm"
                    />
                    <input
                      type="text"
                      placeholder="หมายเหตุ (เช่น เจ้าของบัญชีห้อง)"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                  <button
                    onClick={async () => {
                      if (!newFirstName.trim()) return;
                      const maxNo = students.reduce((max, s) => Math.max(max, s.studentNo), 0);
                      setBusyKey("add-student");
                      const res = await addStudent({
                        studentNo: maxNo + 1,
                        prefix: newPrefix,
                        firstName: newFirstName.trim(),
                        lastName: newLastName.trim(),
                        nickname: newNickname.trim() || newFirstName.trim(),
                        note: newNote.trim() || undefined,
                        isActive: true,
                      });
                      setBusyKey(null);
                      if (!res.success) {
                        showError(res.error || "เพิ่มสมาชิกไม่สำเร็จ");
                        return;
                      }
                      setNewFirstName("");
                      setNewLastName("");
                      setNewNickname("");
                      setNewNote("");
                      setShowAddMember(false);
                    }}
                    disabled={busyKey === "add-student" || !newFirstName.trim()}
                    className="w-full py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-40"
                  >
                    {busyKey === "add-student" ? "กำลังบันทึก..." : "บันทึกสมาชิก"}
                  </button>
                </div>
              </Card>
              </div>
            )}

            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-bold text-slate-800">
                  รายชื่อสมาชิก ({filteredMembers.length} คน)
                </div>
              </div>
              <div className="relative mb-3">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="ค้นหารายชื่อ..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div className="divide-y divide-slate-100 max-h-[55vh] overflow-y-auto">
                {filteredMembers.map((s) => (
                  <div key={s.id} className="py-2.5 px-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center shrink-0">
                          {s.studentNo}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-800 truncate">
                            {s.firstName} {s.lastName}
                            {s.note && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/70">
                                {s.note}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {s.nickname}
                          </div>
                        </div>
                      </div>
                      {confirmDeleteStudentId === s.id ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            disabled={busyKey === `del-std-${s.id}`}
                            onClick={async () => {
                              setBusyKey(`del-std-${s.id}`);
                              const res = await removeStudent(s.id);
                              setBusyKey(null);
                              if (!res.success) showError(res.error || "ลบสมาชิกไม่สำเร็จ");
                              setConfirmDeleteStudentId(null);
                            }}
                            className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[11px] font-semibold disabled:opacity-50"
                          >
                            ลบ
                          </button>
                          <button
                            onClick={() => setConfirmDeleteStudentId(null)}
                            className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-medium"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const url = `${window.location.origin}/?student=${s.id}`;
                              const ok = await copyToClipboard(url);
                              if (ok) {
                                setCopiedMemberLinkId(s.id);
                                showToast(`คัดลอกลิงก์จ่ายเงินของ ${s.nickname || s.firstName} แล้ว`);
                                setTimeout(() => setCopiedMemberLinkId(null), 1800);
                              }
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${
                              copiedMemberLinkId === s.id
                                ? "bg-emerald-50 text-emerald-600"
                                : "text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                            }`}
                            title="คัดลอกลิงก์ทวงเงินเฉพาะบุคคล"
                          >
                            {copiedMemberLinkId === s.id ? <Check size={14} /> : <Link2 size={14} />}
                          </button>
                          <button
                            onClick={() => {
                              if (editingStudentId === s.id) {
                                setEditingStudentId(null);
                              } else {
                                setEditingStudentId(s.id);
                                setEditStudentNo(String(s.studentNo));
                                setEditPrefix(s.prefix || "นาย");
                                setEditFirstName(s.firstName);
                                setEditLastName(s.lastName);
                                setEditNickname(s.nickname);
                                setEditNote(s.note || "");
                                setConfirmDeleteStudentId(null);
                              }
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${
                              editingStudentId === s.id
                                ? "bg-indigo-600 text-white"
                                : "text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                            }`}
                            title="แก้ไขข้อมูลสมาชิก"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => {
                              setConfirmDeleteStudentId(s.id);
                              setEditingStudentId(null);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                            title="ลบสมาชิก"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {editingStudentId === s.id && (
                      <div className="mt-2.5 p-3 bg-indigo-50/40 border border-indigo-200 rounded-2xl space-y-2 animate-slide-up">
                        <div className="flex gap-2">
                          <input
                            type="number"
                            placeholder="เลขที่"
                            value={editStudentNo}
                            onChange={(e) => setEditStudentNo(e.target.value)}
                            className="w-16 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-center"
                          />
                          <select
                            value={editPrefix}
                            onChange={(e) => setEditPrefix(e.target.value)}
                            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                          >
                            <option value="นาย">นาย</option>
                            <option value="นางสาว">นางสาว</option>
                          </select>
                          <input
                            type="text"
                            placeholder="ชื่อเล่น"
                            value={editNickname}
                            onChange={(e) => setEditNickname(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="ชื่อจริง *"
                            value={editFirstName}
                            onChange={(e) => setEditFirstName(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                          <input
                            type="text"
                            placeholder="นามสกุล"
                            value={editLastName}
                            onChange={(e) => setEditLastName(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                        <input
                          type="text"
                          placeholder="หมายเหตุ (ถ้ามี)"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            disabled={busyKey === `edit-std-${s.id}` || !editFirstName.trim()}
                            onClick={async () => {
                              if (!editFirstName.trim()) return;
                              const no = parseInt(editStudentNo, 10);
                              setBusyKey(`edit-std-${s.id}`);
                              const res = await updateStudent({
                                id: s.id,
                                studentNo: isNaN(no) ? s.studentNo : no,
                                prefix: editPrefix,
                                firstName: editFirstName.trim(),
                                lastName: editLastName.trim(),
                                nickname: editNickname.trim() || editFirstName.trim(),
                                note: editNote.trim() || undefined,
                              });
                              setBusyKey(null);
                              if (!res.success) {
                                showError(res.error || "แก้ไขข้อมูลไม่สำเร็จ");
                                return;
                              }
                              setEditingStudentId(null);
                            }}
                            className="flex-1 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {busyKey === `edit-std-${s.id}` ? "กำลังบันทึก..." : "บันทึก"}
                          </button>
                          <button
                            onClick={() => setEditingStudentId(null)}
                            className="px-3.5 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-medium"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}

        {/* ========== TAB 4: INCOME & EXPENSES ========== */}
        {activeTab === "expenses" && (
          <>
            {availableMonths.length > 0 && (
              <Card>
                <div className="text-xs font-bold text-slate-600 mb-2 flex items-center gap-1.5">
                  <FileSpreadsheet size={14} className="text-emerald-600" />
                  ดาวน์โหลดสรุปบัญชีรายเดือน (Excel .xlsx)
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={effectiveExportMonth}
                    onChange={(e) => setExportMonth(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700"
                  >
                    {availableMonths.map((ym) => (
                      <option key={ym} value={ym}>
                        {formatThaiMonthLabel(ym)}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={busyKey === "export-month" || !effectiveExportMonth}
                    onClick={async () => {
                      if (!effectiveExportMonth) return;
                      setBusyKey("export-month");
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
                        setBusyKey(null);
                      }
                    }}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <FileSpreadsheet size={14} />
                    {busyKey === "export-month" ? "กำลังโหลด..." : "โหลด Excel"}
                  </button>
                </div>
              </Card>
            )}

            <Card>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl mb-4">
                <button
                  onClick={() => setLedgerMode("expense")}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    ledgerMode === "expense"
                      ? "bg-white text-rose-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  − บันทึกรายจ่าย
                </button>
                <button
                  onClick={() => setLedgerMode("income")}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    ledgerMode === "income"
                      ? "bg-white text-emerald-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  + รายรับ / ยอดยกมา
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {ledgerMode === "expense" ? "ชื่อรายการที่เบิกจ่าย *" : "ชื่อรายการรายรับ / ยอดยกมา *"}
                  </label>
                  <input
                    type="text"
                    placeholder={
                      ledgerMode === "expense"
                        ? "เช่น ค่ากระดาษ A4 / ค่าอุปกรณ์จัดบอร์ด"
                        : "เช่น ยอดเงินยกมาในบัญชี / เงินสนับสนุน"
                    }
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      จำนวนเงิน (บาท) *
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      วันที่ทำรายการ
                    </label>
                    <input
                      type="date"
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                </div>

                {ledgerMode === "expense" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        หมวดหมู่
                      </label>
                      <input
                        type="text"
                        placeholder="เช่น อุปกรณ์, เอกสาร, กิจกรรม"
                        value={expCategory}
                        onChange={(e) => setExpCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
                      />
                    </div>
                    <input
                      ref={expFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = async (ev) => {
                          const uploaded = await uploadMediaImage(
                            ev.target?.result as string,
                            "receipts",
                            840,
                            0.72
                          );
                          setExpReceiptPreview(uploaded.storedUrl);
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                    <button
                      onClick={() => expFileRef.current?.click()}
                      className="w-full py-2.5 border border-dashed border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ImageIcon size={15} className="text-indigo-600" />
                      {expReceiptPreview ? "เปลี่ยนรูปใบเสร็จ" : "แนบรูปใบเสร็จ (ไม่บังคับ)"}
                    </button>
                    {expReceiptPreview && (
                      <img
                        src={expReceiptPreview}
                        alt="ใบเสร็จ"
                        className="w-full max-h-40 object-contain rounded-xl border border-slate-200"
                      />
                    )}
                  </>
                )}

                <button
                  onClick={async () => {
                    const amt = parseFloat(expAmount);
                    if (!expTitle.trim() || isNaN(amt) || amt <= 0) return;
                    setBusyKey("add-exp");
                    const dateVal = expDate || new Date().toISOString().slice(0, 10);
                    const res =
                      ledgerMode === "expense"
                        ? await addExpense({
                            title: expTitle.trim(),
                            amount: amt,
                            expenseDate: dateVal,
                            category: expCategory.trim() || "ทั่วไป",
                            receiptUrl: expReceiptPreview || undefined,
                          })
                        : await addLedgerEntry({
                            title: expTitle.trim(),
                            income: amt,
                            expense: 0,
                            date: dateVal,
                          });
                    setBusyKey(null);
                    if (!res.success) {
                      showError(res.error || "บันทึกไม่สำเร็จ");
                      return;
                    }
                    setExpTitle("");
                    setExpAmount("");
                    setExpDate("");
                    setExpCategory("");
                    setExpReceiptPreview("");
                  }}
                  disabled={
                    busyKey === "add-exp" ||
                    !expTitle.trim() ||
                    !expAmount ||
                    parseFloat(expAmount) <= 0
                  }
                  className={`w-full py-3 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-40 ${
                    ledgerMode === "expense"
                      ? "bg-indigo-600 hover:bg-indigo-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {busyKey === "add-exp"
                    ? "กำลังบันทึก..."
                    : ledgerMode === "expense"
                    ? "บันทึกรายจ่าย"
                    : "บันทึกรายรับ / ยอดยกมา"}
                </button>
              </div>
            </Card>

            {(expenses.length > 0 || historicalLedger.length > 0) && (
              <Card>
                <div className="text-sm font-bold text-slate-800 mb-2">
                  รายการบัญชีที่บันทึกไว้ ({expenses.length + historicalLedger.length})
                </div>
                <div className="divide-y divide-slate-100">
                  {expenses.map((exp) => (
                    <div key={exp.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="text-sm font-semibold text-slate-800">{exp.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {formatThaiDate(exp.expenseDate)} · {exp.category}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-rose-600">
                          -{formatCurrency(exp.amount)} ฿
                        </span>
                        {exp.receiptUrl && (
                          <button
                            onClick={() => setViewSlip(exp.receiptUrl!)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200"
                            title="ดูใบเสร็จ"
                          >
                            <Eye size={14} className="text-slate-600" />
                          </button>
                        )}
                        {confirmDeleteExpenseId === exp.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              disabled={busyKey === `del-exp-${exp.id}`}
                              onClick={async () => {
                                setBusyKey(`del-exp-${exp.id}`);
                                const res = await removeExpense(exp.id);
                                setBusyKey(null);
                                if (!res.success) showError(res.error || "ลบรายจ่ายไม่สำเร็จ");
                                setConfirmDeleteExpenseId(null);
                              }}
                              className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[11px] font-semibold disabled:opacity-50"
                            >
                              ลบ
                            </button>
                            <button
                              onClick={() => setConfirmDeleteExpenseId(null)}
                              className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-medium"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteExpenseId(exp.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="ลบรายจ่าย"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {historicalLedger.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="text-sm font-semibold text-slate-800">{entry.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {formatThaiDate(entry.date)} · บัญชียอดยกมา/รายรับอื่น
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {entry.income > 0 && (
                          <span className="text-sm font-bold text-emerald-600">
                            +{formatCurrency(entry.income)} ฿
                          </span>
                        )}
                        {entry.expense > 0 && (
                          <span className="text-sm font-bold text-rose-600">
                            -{formatCurrency(entry.expense)} ฿
                          </span>
                        )}
                        {confirmDeleteLedgerId === entry.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              disabled={busyKey === `del-led-${entry.id}`}
                              onClick={async () => {
                                setBusyKey(`del-led-${entry.id}`);
                                const res = await removeLedgerEntry(entry.id);
                                setBusyKey(null);
                                if (!res.success) showError(res.error || "ลบรายการไม่สำเร็จ");
                                setConfirmDeleteLedgerId(null);
                              }}
                              className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[11px] font-semibold disabled:opacity-50"
                            >
                              ลบ
                            </button>
                            <button
                              onClick={() => setConfirmDeleteLedgerId(null)}
                              className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-medium"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteLedgerId(entry.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="ลบรายการ"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}

        {/* ========== TAB 5: SETTINGS ========== */}
        {activeTab === "settings" && (
          <>
            <SettingsPanel
              key={JSON.stringify(settings)}
              settings={settings}
              onSave={updateSettings}
            />

            <SlipOkSettingsCard
              onLoad={getSlipOkConfig}
              onSave={saveSlipOkConfig}
            />

            <Card>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-1">
                <Database size={16} className="text-emerald-600" />
                สถานะฐานข้อมูลกลาง (Supabase)
              </div>
              <p className="text-xs text-slate-500">
                เชื่อมต่อฐานข้อมูลออนไลน์เรียบร้อย ข้อมูลสมาชิก {students.length} คน และทุกรอบเก็บเงินจะซิงค์ร่วมกันทุกเครื่องแบบเรียลไทม์
              </p>
              {lastSyncedAt && (
                <p className="text-[11px] text-emerald-700 font-medium mt-2">
                  ● ซิงค์ล่าสุด: {formatThaiDateTime(lastSyncedAt)}
                </p>
              )}
            </Card>
          </>
        )}
      </div>

      {viewSlip && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setViewSlip(null)}
        >
          <img
            src={viewSlip}
            alt="สลิป"
            className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-xl animate-scale-in"
          />
        </div>
      )}
    </div>
  );
}
