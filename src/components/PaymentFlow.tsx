"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import QRCode from "qrcode";
import { Student, FeeRound, PaymentStatus } from "@/types";
import { useApp } from "@/store/AppContext";
import Card from "@/components/Card";
import StatusBadge from "@/components/StatusBadge";
import {
  ArrowLeft,
  Copy,
  Download,
  Upload,
  Check,
  AlertTriangle,
  XCircle,
  Loader2,
  CheckCircle2,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import {
  formatCurrency,
  formatThaiDate,
  generatePromptPayPayload,
  getBangkokTodayYmd,
  getDueDateInfo,
} from "@/lib/promptpay";
import { scanSlipQRCode, ParsedSlipQR } from "@/lib/qr-scanner";
import { uploadMediaImage } from "@/lib/storage";
import { copyToClipboard } from "@/lib/clipboard";

interface Props {
  student: Student;
  unpaidRounds: FeeRound[];
  allRoundStatuses: { round: FeeRound; status: PaymentStatus | "unpaid" }[];
  onBack: () => void;
}

const STEPS = [
  { id: "select", label: "1. เลือกรอบ" },
  { id: "pay", label: "2. โอนเงิน" },
  { id: "upload", label: "3. แนบสลิป" },
] as const;

export default function PaymentFlow({
  student,
  unpaidRounds,
  allRoundStatuses,
  onBack,
}: Props) {
  const { settings, submitPayment, checkDuplicateTransRef, getLatestRejectedPayment } = useApp();
  const [selectedRoundIds, setSelectedRoundIds] = useState<string[]>(() =>
    unpaidRounds.length === 1 ? [unpaidRounds[0].id] : []
  );
  const [step, setStep] = useState<"select" | "pay" | "upload" | "done">("select");
  const [slipPreview, setSlipPreview] = useState<string | null>(null);
  const [storedSlipUrl, setStoredSlipUrl] = useState<string | null>(null);
  const [todayYmd, setTodayYmd] = useState("");
  const [qrResult, setQrResult] = useState<ParsedSlipQR | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [doneAutoApproved, setDoneAutoApproved] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [generatedQrUrl, setGeneratedQrUrl] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  const totalAmount = unpaidRounds
    .filter((r) => selectedRoundIds.includes(r.id))
    .reduce((sum, r) => sum + r.amount, 0);

  useEffect(() => {
    const id = setTimeout(() => setTodayYmd(getBangkokTodayYmd()), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (settings.qrImageUrl || !settings.promptpayId) {
      return;
    }
    let cancelled = false;
    const payload = generatePromptPayPayload(
      settings.promptpayId,
      totalAmount > 0 ? totalAmount : undefined
    );
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setGeneratedQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [settings.qrImageUrl, settings.promptpayId, totalAmount]);

  const activeQrSrc = settings.qrImageUrl || (settings.promptpayId ? generatedQrUrl : "");

  const toggleRound = (id: string) => {
    setSelectedRoundIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    setSelectedRoundIds(unpaidRounds.map((r) => r.id));
  };

  const handleCopyAccount = async () => {
    const ok = await copyToClipboard(settings.accountNumber.replace(/-/g, ""));
    if (ok) {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  const handleSaveQr = () => {
    if (!activeQrSrc) return;
    const link = document.createElement("a");
    link.href = activeQrSrc;
    link.download = `QR-เงินห้อง-${totalAmount || "PromptPay"}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsScanning(true);
      setSubmitError(null);
      setQrResult(null);

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const rawDataUrl = ev.target?.result as string;
        try {
          const result = await scanSlipQRCode(rawDataUrl);
          setQrResult(result);
          if (
            result.found &&
            result.transRef &&
            (await checkDuplicateTransRef(result.transRef))
          ) {
            setSubmitError("สลิปนี้เคยถูกส่งแล้ว ไม่สามารถส่งซ้ำได้");
          }
        } catch {
          setQrResult({ found: false });
        }
        const uploaded = await uploadMediaImage(rawDataUrl, "slips", 840, 0.72);
        setSlipPreview(uploaded.previewUrl);
        setStoredSlipUrl(uploaded.storedUrl);
        setIsScanning(false);
      };
      reader.readAsDataURL(file);
    },
    [checkDuplicateTransRef]
  );

  const handleSubmit = async () => {
    if (!slipPreview || submitError || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const result = await submitPayment({
        studentId: student.id,
        roundIds: selectedRoundIds,
        totalAmount,
        slipDataUrl: storedSlipUrl || slipPreview,
        transRef: qrResult?.transRef,
        qrRawPayload: qrResult?.rawPayload,
        qrStatus: qrResult?.found ? "readable" : "unreadable",
        detectedBank: qrResult?.bankName,
        detectedAmount: qrResult?.amount,
      });

      if (result.success) {
        setDoneAutoApproved(Boolean(result.autoApproved));
        setStep("done");
      } else {
        setSubmitError(result.error || "เกิดข้อผิดพลาด");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === "done") {
    return (
      <div className="min-h-screen pb-24 flex flex-col items-center justify-center px-6 animate-fade-in">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-7 w-full text-center animate-scale-in">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 flex items-center justify-center mb-4">
            <CheckCircle2 size={44} className="text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">
            {doneAutoApproved ? "ตรวจสลิปผ่าน & ชำระเงินสำเร็จ!" : "ส่งสลิปเรียบร้อย!"}
          </h2>
          <p className="text-sm text-slate-500 mb-4">
            {student.firstName} {student.lastName} ({student.nickname}) · ยอด {formatCurrency(totalAmount)} ฿
          </p>
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl mb-6 border ${
              doneAutoApproved
                ? "bg-emerald-50 border-emerald-200"
                : "bg-amber-50 border-amber-200"
            }`}
          >
            <span
              className={`text-xs font-medium ${
                doneAutoApproved ? "text-emerald-800" : "text-amber-800"
              }`}
            >
              สถานะตอนนี้:
            </span>
            <StatusBadge status={doneAutoApproved ? "approved" : "pending"} />
          </div>
          <p className="text-xs text-slate-400 leading-relaxed mb-6">
            {doneAutoApproved
              ? "ระบบตรวจสอบยอดเงินและบัญชีผู้รับกับธนาคารตรงกันแล้ว และอัปเดตสถานะเป็นจ่ายครบเรียบร้อย"
              : "เหรัญญิกจะตรวจสอบสลิปและกดอนุมัติให้เร็วที่สุด สามารถเช็คสถานะได้ที่หน้าสรุปรวม"}
          </p>
          <button
            onClick={onBack}
            className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    );
  }

  const currentStepIdx = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen pb-24">
      {/* Top Bar */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            onClick={onBack}
            className="p-2 -ml-1 hover:bg-slate-100 rounded-xl transition-colors text-slate-600"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              เลขที่ {student.studentNo} · {student.firstName} {student.lastName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              ({student.nickname})
            </div>
          </div>
        </div>

        {/* Stepper */}
        {unpaidRounds.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 px-4 pb-3">
            {STEPS.map((s, idx) => {
              const active = idx === currentStepIdx;
              const passed = idx < currentStepIdx;
              return (
                <div key={s.id} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full transition-all ${
                      active
                        ? "bg-indigo-600"
                        : passed
                        ? "bg-emerald-500"
                        : "bg-slate-200"
                    }`}
                  />
                  <div
                    className={`text-[11px] font-semibold text-center ${
                      active
                        ? "text-indigo-600"
                        : passed
                        ? "text-emerald-600"
                        : "text-slate-400"
                    }`}
                  >
                    {s.label}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div key={step} className="px-4 py-4 space-y-4 animate-slide-up">
        {/* STEP 1: SELECT ROUNDS */}
        {step === "select" && (
          <>
            {allRoundStatuses.length > 0 && (
              <Card>
                <div className="text-xs font-bold text-slate-500 mb-2.5">
                  ภาพรวมสถานะของคุณ
                </div>
                <div className="space-y-2">
                  {allRoundStatuses.map(({ round, status }) => {
                    const rejected =
                      status === "unpaid"
                        ? getLatestRejectedPayment(student.id, round.id)
                        : undefined;
                    return (
                      <div key={round.id} className="space-y-1.5">
                        <div className="flex items-center justify-between py-1">
                          <div>
                            <div className="text-sm font-semibold text-slate-800">
                              {round.title}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              ยอด {formatCurrency(round.amount)} ฿ · ครบกำหนด {formatThaiDate(round.dueDate)}
                            </div>
                          </div>
                          <StatusBadge status={status} />
                        </div>
                        {rejected && (
                          <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl flex items-start gap-2">
                            <AlertTriangle size={14} className="shrink-0 mt-0.5 text-rose-600" />
                            <span>
                              สลิปก่อนหน้าถูกปฏิเสธ
                              {rejected.rejectReason ? `: ${rejected.rejectReason}` : ""} — กรุณาส่งใหม่
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {unpaidRounds.length === 0 ? (
              <Card className="text-center py-10">
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 flex items-center justify-center mb-3">
                  <CheckCircle2 size={36} className="text-emerald-500" />
                </div>
                <p className="text-base font-bold text-slate-800">ไม่มีรายการค้างชำระ</p>
                <p className="text-xs text-slate-500 mt-1">
                  คุณจ่ายครบหรือส่งสลิปรอตรวจสอบครบแล้ว
                </p>
                <button
                  onClick={onBack}
                  className="mt-5 px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors"
                >
                  กลับไปหน้ารายชื่อ
                </button>
              </Card>
            ) : (
              <Card>
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold text-slate-800">
                    เลือกรายการที่จะโอน
                  </div>
                  {unpaidRounds.length > 1 && (
                    <button
                      onClick={selectAll}
                      className="text-xs text-indigo-600 font-semibold hover:underline"
                    >
                      เลือกทั้งหมด ({unpaidRounds.length})
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {unpaidRounds.map((r) => {
                    const checked = selectedRoundIds.includes(r.id);
                    return (
                      <label
                        key={r.id}
                        className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                          checked
                            ? "border-indigo-500 bg-indigo-50/50 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRound(r.id)}
                          className="w-5 h-5 rounded-md accent-indigo-600"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-slate-900">{r.title}</span>
                            {(() => {
                              const dueInfo = getDueDateInfo(r.dueDate, todayYmd);
                              if (!dueInfo) return null;
                              return (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    dueInfo.tone === "overdue"
                                      ? "bg-rose-100 text-rose-700"
                                      : dueInfo.tone === "today"
                                      ? "bg-orange-100 text-orange-700"
                                      : dueInfo.tone === "soon"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  {dueInfo.label}
                                </span>
                              );
                            })()}
                          </div>
                          {r.description && (
                            <div className="text-xs text-slate-500 mt-0.5">{r.description}</div>
                          )}
                        </div>
                        <div className="text-base font-bold text-indigo-600 shrink-0">
                          {formatCurrency(r.amount)} ฿
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-slate-500">ยอดรวมที่ต้องโอน</span>
                    <span className="text-2xl font-bold text-indigo-600">
                      {formatCurrency(totalAmount)} ฿
                    </span>
                  </div>
                  <button
                    onClick={() => setStep("pay")}
                    disabled={selectedRoundIds.length === 0}
                    className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-semibold hover:bg-indigo-700 transition-all active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                  >
                    ถัดไป: ดูช่องทางโอนเงิน →
                  </button>
                </div>
              </Card>
            )}
          </>
        )}

        {/* STEP 2: PAY - PromptPay Styled Card */}
        {step === "pay" && (
          <>
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              {/* Bank / PromptPay Header Strip */}
              <div className="bg-[#003d6a] text-white px-5 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode size={18} />
                  <span className="text-sm font-bold tracking-wide">Thai QR Payment</span>
                </div>
                <span className="text-xs bg-white/15 px-2.5 py-0.5 rounded-full font-semibold">
                  ยอด {formatCurrency(totalAmount)} ฿
                </span>
              </div>

              <div className="p-5 flex flex-col items-center">
                {activeQrSrc ? (
                  <>
                    <div className="p-3 bg-white rounded-2xl border-2 border-slate-100 shadow-xs">
                      <img
                        src={activeQrSrc}
                        alt="QR Code รับเงิน"
                        className="w-52 h-52 object-contain"
                      />
                    </div>
                    <div className="mt-2 text-xs font-medium text-slate-500">
                      {!settings.qrImageUrl
                        ? `สแกนจ่ายพร้อมเพย์ (ระบุยอด ${formatCurrency(totalAmount)} ฿ อัตโนมัติ)`
                        : "สแกนเพื่อโอนเข้าบัญชีห้อง"}
                    </div>
                  </>
                ) : (
                  <div className="w-52 h-52 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center">
                    <QrCode size={48} className="text-slate-300 mb-2" />
                    <p className="text-xs text-slate-400 text-center px-4">
                      แอดมินยังไม่ได้ตั้งค่า QR Code
                    </p>
                  </div>
                )}

                {/* Quick Action Buttons for QR & Account */}
                <div className="grid grid-cols-2 gap-2.5 w-full mt-4">
                  <button
                    onClick={handleSaveQr}
                    disabled={!activeQrSrc}
                    className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
                  >
                    <Download size={14} className="text-indigo-600" />
                    บันทึกรูป QR
                  </button>
                  <button
                    onClick={handleCopyAccount}
                    className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {copySuccess ? (
                      <>
                        <Check size={14} className="text-emerald-600" />
                        <span className="text-emerald-700">คัดลอกเลขแล้ว!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} className="text-indigo-600" />
                        คัดลอกเลขบัญชี
                      </>
                    )}
                  </button>
                </div>

                {/* Account Info Box */}
                <div className="w-full mt-4 bg-slate-50 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">ธนาคาร</span>
                    <span className="font-semibold text-slate-800">{settings.bankName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ชื่อบัญชี</span>
                    <span className="font-semibold text-slate-800">{settings.accountName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">เลขบัญชี</span>
                    <span className="font-mono font-bold text-slate-900">{settings.accountNumber}</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => setStep("upload")}
              className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-semibold hover:bg-indigo-700 transition-all active:scale-[0.99] shadow-sm"
            >
              โอนเงินแล้ว → แนบสลิป
            </button>
            <button
              onClick={() => setStep("select")}
              className="w-full py-2.5 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              ← ย้อนกลับไปเลือกรายการ
            </button>
          </>
        )}

        {/* STEP 3: UPLOAD SLIP */}
        {step === "upload" && (
          <>
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="text-sm font-bold text-slate-800">อัปโหลดสลิปโอนเงิน</div>
                  <div className="text-xs text-slate-500">
                    ยอดที่ต้องโอน: <strong className="text-indigo-600">{formatCurrency(totalAmount)} ฿</strong>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full font-semibold">
                  <ShieldCheck size={13} /> ตรวจ QR อัตโนมัติ
                </span>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />

              {!slipPreview ? (
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full py-12 border-2 border-dashed border-indigo-200 bg-indigo-50/30 rounded-2xl flex flex-col items-center gap-2.5 hover:border-indigo-400 hover:bg-indigo-50/60 transition-all"
                >
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center">
                    <Upload size={22} className="text-indigo-600" />
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-semibold text-slate-700">
                      แตะเพื่อเลือกรูปสลิป
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      ระบบจะสแกน Mini-QR เพื่อป้องกันสลิปซ้ำให้อัตโนมัติ
                    </div>
                  </div>
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="relative bg-slate-50 rounded-2xl p-2 border border-slate-200">
                    <img
                      src={slipPreview}
                      alt="สลิป"
                      className="w-full max-h-72 object-contain rounded-xl"
                    />
                    <button
                      onClick={() => {
                        setSlipPreview(null);
                        setStoredSlipUrl(null);
                        setQrResult(null);
                        setSubmitError(null);
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                      className="absolute top-3 right-3 px-2.5 py-1 bg-white/95 backdrop-blur rounded-full shadow-sm hover:bg-white text-xs font-semibold text-rose-600 flex items-center gap-1 border border-rose-100"
                    >
                      <XCircle size={14} /> เปลี่ยนรูป
                    </button>
                  </div>

                  {isScanning ? (
                    <div className="flex items-center gap-2.5 p-3.5 bg-indigo-50 border border-indigo-100 rounded-2xl">
                      <Loader2 size={18} className="animate-spin text-indigo-600" />
                      <span className="text-sm font-medium text-indigo-700">
                        กำลังสแกน Mini-QR บนสลิป...
                      </span>
                    </div>
                  ) : qrResult ? (
                    submitError ? (
                      <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl">
                        <XCircle size={18} className="text-rose-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-rose-700">{submitError}</p>
                          <p className="text-xs text-rose-600 mt-0.5">
                            กรุณาใช้สลิปใบอื่นหรือตรวจสอบว่าเคยส่งไปแล้วหรือไม่
                          </p>
                        </div>
                      </div>
                    ) : qrResult.found ? (
                      <div className="space-y-2">
                        <div className="flex items-start gap-2.5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl">
                          <CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" />
                          <div>
                            <p className="text-sm font-bold text-emerald-700">
                              อ่าน QR Code สำเร็จ (ไม่ซ้ำ)
                            </p>
                            {qrResult.bankName && (
                              <p className="text-xs text-emerald-700 mt-0.5">
                                ธนาคาร: {qrResult.bankName}
                              </p>
                            )}
                            {qrResult.amount != null && qrResult.amount > 0 && (
                              <p className="text-xs text-emerald-700 font-semibold">
                                ยอดเงินใน QR: {formatCurrency(qrResult.amount)} ฿
                              </p>
                            )}
                            {qrResult.transRef && (
                              <p className="text-[11px] text-emerald-600 font-mono mt-0.5">
                                Ref: {qrResult.transRef.slice(0, 22)}
                              </p>
                            )}
                          </div>
                        </div>
                        {qrResult.amount != null &&
                          qrResult.amount > 0 &&
                          Math.abs(qrResult.amount - totalAmount) > 0.01 && (
                            <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-2xl">
                              <AlertTriangle size={16} className="text-amber-600 mt-0.5 shrink-0" />
                              <p className="text-xs text-amber-800">
                                ยอดเงินใน QR ({formatCurrency(qrResult.amount)} ฿) ไม่ตรงกับยอดที่เลือก ({formatCurrency(totalAmount)} ฿) กรุณาตรวจสอบสลิปก่อนกดยืนยัน
                              </p>
                            </div>
                          )}
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl">
                        <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-amber-800">
                            ไม่พบ Mini-QR หรือรูปไม่ชัด
                          </p>
                          <p className="text-xs text-amber-700 mt-0.5">
                            ยังสามารถกดส่งได้ โดยระบบจะแจ้งให้เหรัญญิกตรวจรูปสลิปด้วยตาเปล่า
                          </p>
                        </div>
                      </div>
                    )
                  ) : null}
                </div>
              )}
            </Card>

            {slipPreview && !isScanning && !submitError && (
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full py-3.5 bg-emerald-600 text-white rounded-2xl font-semibold hover:bg-emerald-700 transition-all active:scale-[0.99] flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    กำลังส่งสลิป...
                  </>
                ) : (
                  <>
                    <Check size={18} />
                    ยืนยันส่งสลิป ({formatCurrency(totalAmount)} ฿)
                  </>
                )}
              </button>
            )}
            <button
              onClick={() => setStep("pay")}
              className="w-full py-2.5 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              ← ย้อนกลับไปดู QR
            </button>
          </>
        )}
      </div>
    </div>
  );
}
