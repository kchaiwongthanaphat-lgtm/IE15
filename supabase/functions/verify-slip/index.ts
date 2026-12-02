import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const THAI_BANK_CODES: Record<string, string> = {
  "002": "ธนาคารกรุงเทพ (BBL)",
  "004": "ธนาคารกสิกรไทย (KBANK)",
  "006": "ธนาคารกรุงไทย (KTB)",
  "011": "ธนาคารทหารไทยธนชาต (TTB)",
  "014": "ธนาคารไทยพาณิชย์ (SCB)",
  "017": "ซิตี้แบงก์ (CITI)",
  "020": "สแตนดาร์ดชาร์เตอร์ด (SCBT)",
  "022": "ธนาคารซีไอเอ็มบี ไทย (CIMB)",
  "024": "ธนาคารยูโอบี (UOB)",
  "025": "ธนาคารกรุงศรีอยุธยา (BAY)",
  "030": "ธนาคารออมสิน (GSB)",
  "033": "ธนาคารอาคารสงเคราะห์ (GHB)",
  "034": "ธนาคารเพื่อการเกษตรฯ (BAAC)",
  "065": "ธนาคารธนชาต (TBANK)",
  "067": "ธนาคารทิสโก้ (TISCO)",
  "069": "ธนาคารเกียรตินาคินภัทร (KKP)",
  "071": "ธนาคารไทยเครดิต (TCRB)",
  "073": "ธนาคารแลนด์ แอนด์ เฮ้าส์ (LHBANK)",
};

function jsonRes(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getBangkokMonth(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date())
    .slice(0, 7);
}

function digitsOnly(val: string | null | undefined): string {
  return (val || "").replace(/\D/g, "");
}

function matchMaskedAccount(
  slipAccount: string | null | undefined,
  configuredAccount: string | null | undefined,
  configuredPromptPay: string | null | undefined
): boolean {
  if (!slipAccount) return false;
  const targets = [digitsOnly(configuredAccount), digitsOnly(configuredPromptPay)].filter(
    (d) => d.length >= 4
  );
  if (targets.length === 0) return false;

  // Contiguous visible digit chunks of length >= 3 (e.g. "xxx-x-x3109-x" -> ["3109"])
  const chunks = slipAccount.match(/\d{3,}/g) || [];
  if (chunks.length > 0) {
    for (const target of targets) {
      if (chunks.every((c) => target.includes(c))) {
        return true;
      }
    }
  }

  // Fallback pattern where 'x'/'*' match any single digit
  const cleaned = slipAccount.toLowerCase().replace(/[^0-9x*]/g, "");
  if (cleaned.length >= 6 && /\d{3,}/.test(cleaned)) {
    const regexStr = "^" + cleaned.replace(/[x*]/g, "\\d") + "$";
    try {
      const re = new RegExp(regexStr);
      if (targets.some((t) => re.test(t))) {
        return true;
      }
    } catch {
      /* ignore */
    }
  }

  return false;
}

function normalizeName(name: string | null | undefined): string {
  return (name || "")
    .toLowerCase()
    .replace(/^(นางสาว|น\.ส\.|นาย|นาง|ด\.ช\.|ด\.ญ\.|mr\.|mrs\.|ms\.|k\.|คุณ)\s*/gi, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchReceiverName(
  slipNames: (string | null | undefined)[],
  configuredName: string | null | undefined
): boolean {
  const targetNorm = normalizeName(configuredName);
  if (targetNorm.length < 2) return false;
  const targetTokens = targetNorm.split(" ").filter((t) => t.length >= 2);
  const firstToken = targetTokens[0];
  if (!firstToken) return false;

  for (const raw of slipNames) {
    const candNorm = normalizeName(raw);
    if (candNorm.length < 2) continue;
    const candFirst = candNorm.split(" ")[0] || "";
    if (
      candNorm.includes(firstToken) ||
      (candFirst.length >= 2 && targetNorm.includes(candFirst))
    ) {
      return true;
    }
  }
  return false;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const b64 = match[2];
  const binStr = atob(b64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  return { blob: new Blob([bytes], { type: mime }), ext };
}

function isQuotaError(httpStatus: number, code: unknown, msg: string): boolean {
  if (httpStatus === 402 || httpStatus === 429) return true;
  if (Number(code) === 1004) return true;
  const lower = msg.toLowerCase();
  return (
    lower.includes("โควต้า") ||
    lower.includes("โควตา") ||
    lower.includes("เกิน") ||
    lower.includes("quota") ||
    lower.includes("credit") ||
    lower.includes("package") ||
    lower.includes("หมดอายุ") ||
    lower.includes("limit")
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      paymentId?: string;
      passcode?: string;
      force?: boolean;
    };

    const paymentId = body.paymentId?.trim();
    if (!paymentId) {
      return jsonRes({ ok: false, error: "MISSING_PAYMENT_ID" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const force = Boolean(body.force);
    if (force) {
      const { data: ok, error: authErr } = await supabase.rpc("verify_admin_passcode", {
        p_passcode: body.passcode || "",
      });
      if (authErr || ok !== true) {
        return jsonRes({ ok: false, error: "UNAUTHORIZED" }, 401);
      }
    }

    const [{ data: payment }, { data: slip }, { data: settings }, { data: credRows }] =
      await Promise.all([
        supabase
          .from("payments")
          .select(
            "id, student_id, round_ids, total_amount, trans_ref, qr_status, detected_bank, detected_amount, status, method, is_historical, slipok_status"
          )
          .eq("id", paymentId)
          .maybeSingle(),
        supabase
          .from("payment_slips")
          .select("slip_data_url, qr_raw_payload")
          .eq("payment_id", paymentId)
          .maybeSingle(),
        supabase
          .from("account_settings")
          .select(
            "account_name, account_number, promptpay_id, slipok_enabled, slipok_auto_approve, slipok_quota_exhausted_month"
          )
          .eq("id", 1)
          .maybeSingle(),
        supabase.rpc("internal_get_slipok_credentials"),
      ]);

    if (!payment || payment.is_historical || payment.method !== "transfer") {
      return jsonRes({ ok: false, skipped: true, reason: "INVALID_PAYMENT" });
    }

    if (!force && (payment.status !== "pending" || payment.slipok_status !== null)) {
      return jsonRes({
        ok: true,
        skipped: true,
        slipokStatus: payment.slipok_status,
      });
    }

    const creds = Array.isArray(credRows) ? credRows[0] : credRows;
    const branchId = (creds?.branch_id || "").trim();
    const apiKey = (creds?.api_key || "").trim();

    if (!settings?.slipok_enabled || !branchId || !apiKey) {
      return jsonRes({ ok: true, skipped: true, slipokStatus: "skipped" });
    }

    const currentMonth = getBangkokMonth();
    if (!force && settings.slipok_quota_exhausted_month === currentMonth) {
      const message = "โควตา SlipOK เดือนนี้ครบแล้ว สลับเป็นตรวจด้วยตาเปล่าอัตโนมัติ";
      await supabase
        .from("payments")
        .update({
          slipok_status: "fallback_quota",
          slipok_message: message,
          slipok_checked_at: new Date().toISOString(),
        })
        .eq("id", paymentId);
      return jsonRes({ ok: true, slipokStatus: "fallback_quota", message });
    }

    const qrPayload = slip?.qr_raw_payload?.trim();
    const slipDataUrl = slip?.slip_data_url?.trim();
    if (!qrPayload && !slipDataUrl) {
      await supabase
        .from("payments")
        .update({
          slipok_status: "unreadable_qr",
          slipok_message: "ไม่พบข้อมูล QR หรือรูปสลิปสำหรับตรวจสอบ",
          slipok_checked_at: new Date().toISOString(),
        })
        .eq("id", paymentId);
      return jsonRes({ ok: true, slipokStatus: "unreadable_qr" });
    }

    const endpoint = `https://api.slipok.com/api/line/apikey/${encodeURIComponent(branchId)}`;
    let slipokRes: Response;

    if (qrPayload) {
      slipokRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "x-authorization": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ data: qrPayload }),
      });
    } else if (/^https?:\/\//i.test(slipDataUrl || "")) {
      slipokRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "x-authorization": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: slipDataUrl }),
      });
    } else {
      const img = dataUrlToBlob(slipDataUrl!);
      if (!img) {
        await supabase
          .from("payments")
          .update({
            slipok_status: "unreadable_qr",
            slipok_message: "รูปแบบรูปภาพไม่รองรับสำหรับการตรวจอัตโนมัติ",
            slipok_checked_at: new Date().toISOString(),
          })
          .eq("id", paymentId);
        return jsonRes({ ok: true, slipokStatus: "unreadable_qr" });
      }
      const form = new FormData();
      form.append("files", img.blob, `slip.${img.ext}`);
      slipokRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "x-authorization": apiKey,
        },
        body: form,
      });
    }

    const rawJson = (await slipokRes.json().catch(() => ({}))) as Record<string, unknown>;
    const errMsg = String(rawJson.message || "");
    const errCode = rawJson.code;

    if (!slipokRes.ok || rawJson.success !== true || !rawJson.data) {
      const nowIso = new Date().toISOString();

      if (isQuotaError(slipokRes.status, errCode, errMsg)) {
        const message =
          errMsg || "โควตา SlipOK เดือนนี้ครบแล้ว สลับเป็นตรวจด้วยตาเปล่าอัตโนมัติ";
        await Promise.all([
          supabase
            .from("account_settings")
            .update({ slipok_quota_exhausted_month: currentMonth, updated_at: nowIso })
            .eq("id", 1),
          supabase
            .from("payments")
            .update({
              slipok_status: "fallback_quota",
              slipok_message: message,
              slipok_checked_at: nowIso,
            })
            .eq("id", paymentId),
        ]);
        return jsonRes({ ok: true, slipokStatus: "fallback_quota", message });
      }

      if (Number(errCode) === 1007 || Number(errCode) === 1008) {
        const message = errMsg || "ไม่พบ QR สำหรับตรวจสลิปในรูปภาพนี้";
        await supabase
          .from("payments")
          .update({
            slipok_status: "unreadable_qr",
            slipok_message: message,
            slipok_checked_at: nowIso,
          })
          .eq("id", paymentId);
        return jsonRes({ ok: true, slipokStatus: "unreadable_qr", message });
      }

      if (Number(errCode) === 1012) {
        const message = errMsg || "SlipOK แจ้งว่าสลิปนี้เคยถูกส่งมาก่อน";
        await supabase
          .from("payments")
          .update({
            slipok_status: "duplicate",
            slipok_message: message,
            slipok_checked_at: nowIso,
          })
          .eq("id", paymentId);
        return jsonRes({ ok: true, slipokStatus: "duplicate", message });
      }

      const fallbackMessage = errMsg || `ตรวจผ่าน SlipOK ไม่สำเร็จ (HTTP ${slipokRes.status})`;
      await supabase
        .from("payments")
        .update({
          slipok_status: "fallback_error",
          slipok_message: fallbackMessage,
          slipok_checked_at: nowIso,
        })
        .eq("id", paymentId);
      return jsonRes({ ok: true, slipokStatus: "fallback_error", message: fallbackMessage });
    }

    // Success response from SlipOK
    const d = rawJson.data as Record<string, unknown>;
    const sender = (d.sender || {}) as Record<string, unknown>;
    const receiver = (d.receiver || {}) as Record<string, unknown>;
    const receiverAcc = (receiver.account || {}) as Record<string, unknown>;
    const receiverProxy = (receiver.proxy || {}) as Record<string, unknown>;

    const slipAmount = Number(d.amount ?? d.paidLocalAmount ?? 0);
    const apiTransRef = typeof d.transRef === "string" && d.transRef ? d.transRef : null;
    const sendingBankCode = typeof d.sendingBank === "string" ? d.sendingBank : "";
    const resolvedBank =
      payment.detected_bank ||
      (sendingBankCode ? THAI_BANK_CODES[sendingBankCode] || `รหัสธนาคาร ${sendingBankCode}` : null);

    const senderName =
      String(sender.displayName || sender.name || "").trim() || null;
    const receiverName =
      String(receiver.displayName || receiver.name || "").trim() || null;
    const receiverAccount =
      String(receiverAcc.value || receiverProxy.value || "").trim() || null;

    // 1. Check duplicate transRef against other non-rejected payments
    let isDuplicate = false;
    if (apiTransRef) {
      const { data: dupRows } = await supabase
        .from("payments")
        .select("id")
        .eq("trans_ref", apiTransRef)
        .neq("status", "rejected")
        .neq("id", paymentId)
        .limit(1);
      isDuplicate = Array.isArray(dupRows) && dupRows.length > 0;
    }

    // 2. Check amount
    const expectedAmount = Number(payment.total_amount);
    const amountMatched = slipAmount > 0 && Math.abs(slipAmount - expectedAmount) <= 0.01;

    // 3. Check receiver account / proxy / displayName
    const accountMatched =
      matchMaskedAccount(
        String(receiverAcc.value || ""),
        settings.account_number,
        settings.promptpay_id
      ) ||
      matchMaskedAccount(
        String(receiverProxy.value || ""),
        settings.account_number,
        settings.promptpay_id
      );

    const nameMatched = matchReceiverName(
      [receiver.displayName as string, receiver.name as string],
      settings.account_name
    );

    const receiverMatched = accountMatched || nameMatched;

    let slipokStatus = "verified_match";
    let slipokMessage = "ตรวจกับธนาคารผ่าน SlipOK สำเร็จ: ยอดเงินและบัญชีผู้รับตรงกัน";

    if (isDuplicate) {
      slipokStatus = "duplicate";
      slipokMessage = "พบเลขที่อ้างอิงสลิปซ้ำในระบบ";
    } else if (!amountMatched) {
      slipokStatus = "amount_mismatch";
      slipokMessage = `ยอดในสลิป (${slipAmount.toLocaleString()} ฿) ไม่ตรงกับยอดแจ้ง (${expectedAmount.toLocaleString()} ฿)`;
    } else if (!receiverMatched) {
      slipokStatus = "receiver_mismatch";
      slipokMessage = `บัญชีผู้รับในสลิป (${receiverName || receiverAccount || "ไม่ระบุ"}) ไม่ตรงกับบัญชีห้อง`;
    }

    const nowIso = new Date().toISOString();
    const shouldAutoApprove =
      slipokStatus === "verified_match" &&
      Boolean(settings.slipok_auto_approve) &&
      payment.status === "pending";

    const updatePayload: Record<string, unknown> = {
      qr_status: "readable",
      detected_bank: resolvedBank,
      detected_amount: slipAmount > 0 ? slipAmount : payment.detected_amount,
      slipok_status: slipokStatus,
      slipok_receiver_name: receiverName,
      slipok_receiver_account: receiverAccount,
      slipok_sender_name: senderName,
      slipok_message: slipokMessage,
      slipok_checked_at: nowIso,
    };

    if (!payment.trans_ref && apiTransRef && !isDuplicate) {
      updatePayload.trans_ref = apiTransRef;
    }
    if (shouldAutoApprove) {
      updatePayload.status = "approved";
      updatePayload.reviewed_at = nowIso;
    }

    // Clear quota-exhausted flag if a forced/new-month call succeeded
    if (settings.slipok_quota_exhausted_month) {
      await supabase
        .from("account_settings")
        .update({ slipok_quota_exhausted_month: null, updated_at: nowIso })
        .eq("id", 1);
    }

    await supabase.from("payments").update(updatePayload).eq("id", paymentId);

    return jsonRes({
      ok: true,
      slipokStatus,
      autoApproved: shouldAutoApprove,
      amount: slipAmount,
      receiverName,
      receiverAccount,
      message: slipokMessage,
    });
  } catch (err) {
    return jsonRes(
      {
        ok: false,
        slipokStatus: "fallback_error",
        error: err instanceof Error ? err.message : "UNKNOWN_ERROR",
      },
      200
    );
  }
});
