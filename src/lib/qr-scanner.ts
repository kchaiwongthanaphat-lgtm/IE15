import jsQR from 'jsqr';

export interface ParsedSlipQR {
  found: boolean;
  rawPayload?: string;
  transRef?: string;
  bankCode?: string;
  bankName?: string;
  amount?: number;
}

const THAI_BANK_CODES: Record<string, string> = {
  '002': 'ธนาคารกรุงเทพ (BBL)',
  '004': 'ธนาคารกสิกรไทย (KBANK)',
  '006': 'ธนาคารกรุงไทย (KTB)',
  '011': 'ธนาคารทหารไทยธนชาต (TTB)',
  '014': 'ธนาคารไทยพาณิชย์ (SCB)',
  '017': 'ซิตี้แบงก์ (CITI)',
  '020': 'สแตนดาร์ดชาร์เตอร์ด (SCBT)',
  '022': 'ธนาคารซีไอเอ็มบี ไทย (CIMB)',
  '024': 'ธนาคารยูโอบี (UOB)',
  '025': 'ธนาคารกรุงศรีอยุธยา (BAY)',
  '030': 'ธนาคารออมสิน (GSB)',
  '033': 'ธนาคารอาคารสงเคราะห์ (GHB)',
  '034': 'ธนาคารเพื่อการเกษตรฯ (BAAC)',
  '065': 'ธนาคารธนชาต (TBANK)',
  '067': 'ธนาคารทิสโก้ (TISCO)',
  '069': 'ธนาคารเกียรตินาคินภัทร (KKP)',
  '071': 'ธนาคารไทยเครดิต (TCRB)',
  '073': 'ธนาคารแลนด์ แอนด์ เฮ้าส์ (LHBANK)',
};

function parseTLV(str: string): Record<string, string> {
  const result: Record<string, string> = {};
  let index = 0;
  while (index + 4 <= str.length) {
    const tag = str.slice(index, index + 2);
    const lenStr = str.slice(index + 2, index + 4);
    const len = parseInt(lenStr, 10);
    if (isNaN(len) || len <= 0 || index + 4 + len > str.length) {
      break;
    }
    const value = str.slice(index + 4, index + 4 + len);
    result[tag] = value;
    index += 4 + len;
  }
  return result;
}

export function parseThaiSlipPayload(rawPayload: string): Omit<ParsedSlipQR, 'found'> {
  const trimmed = rawPayload.trim();
  const rootTlv = parseTLV(trimmed);

  let bankCode: string | undefined;
  let bankName: string | undefined;
  let transRef: string | undefined;
  let amount: number | undefined;

  // Standard BOT/ITMX Mini-QR format has Tag '00' containing nested TLV
  if (rootTlv['00']) {
    const subTlv = parseTLV(rootTlv['00']);
    if (subTlv['01']) {
      bankCode = subTlv['01'];
      bankName = THAI_BANK_CODES[bankCode] || `รหัสธนาคาร ${bankCode}`;
    }
    if (subTlv['02']) {
      transRef = subTlv['02'];
    }
  }

  // Fallback for PromptPay standard or custom payloads where Tag 54 carries amount
  if (rootTlv['54']) {
    const parsedAmt = parseFloat(rootTlv['54']);
    if (!isNaN(parsedAmt) && parsedAmt > 0) {
      amount = parsedAmt;
    }
  }

  // If no standard transRef found, fallback to a deterministic key from rawPayload
  if (!transRef) {
    transRef = trimmed.length > 64 ? trimmed.slice(0, 64) : trimmed;
  }

  return {
    rawPayload: trimmed,
    transRef,
    bankCode,
    bankName,
    amount,
  };
}

function tryDecodeRegion(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  scale = 1
): string | null {
  const targetW = Math.max(1, Math.round(sw * scale));
  const targetH = Math.max(1, Math.round(sh * scale));
  canvas.width = targetW;
  canvas.height = targetH;
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code ? code.data : null;
}

export async function scanSlipQRCode(imageSrc: string): Promise<ParsedSlipQR> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        resolve({ found: false });
        return;
      }

      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;

      // 1. Try full image scaled reasonably (up to 1600px max side)
      const maxDim = 1600;
      const baseScale = Math.min(1, maxDim / Math.max(w, h));
      let data = tryDecodeRegion(canvas, ctx, img, 0, 0, w, h, baseScale);

      // 2. If not found, try full image at native resolution (if previously downscaled)
      if (!data && baseScale < 1) {
        data = tryDecodeRegion(canvas, ctx, img, 0, 0, w, h, 1);
      }

      // 3. Try common Mini-QR crop regions on Thai banking slips (bottom half, bottom-right, middle-right)
      const regions = [
        // Bottom half
        { sx: 0, sy: h * 0.45, sw: w, sh: h * 0.55, scale: 1.5 },
        // Bottom-right quadrant (K+, SCB, KTB, BBL typical position)
        { sx: w * 0.4, sy: h * 0.45, sw: w * 0.6, sh: h * 0.55, scale: 2 },
        // Bottom-left quadrant
        { sx: 0, sy: h * 0.45, sw: w * 0.6, sh: h * 0.55, scale: 2 },
        // Center area
        { sx: w * 0.15, sy: h * 0.25, sw: w * 0.7, sh: h * 0.5, scale: 1.5 },
      ];

      for (const region of regions) {
        if (data) break;
        const safeScale = Math.min(region.scale, 1800 / Math.max(region.sw, region.sh));
        data = tryDecodeRegion(
          canvas,
          ctx,
          img,
          Math.floor(region.sx),
          Math.floor(region.sy),
          Math.floor(region.sw),
          Math.floor(region.sh),
          Math.max(1, safeScale)
        );
      }

      if (!data) {
        resolve({ found: false });
        return;
      }

      const parsed = parseThaiSlipPayload(data);
      resolve({
        found: true,
        ...parsed,
      });
    };

    img.onerror = () => {
      resolve({ found: false });
    };

    img.src = imageSrc;
  });
}
