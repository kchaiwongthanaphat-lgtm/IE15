function crc16(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function formatTag(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

export function generatePromptPayPayload(target: string, amount?: number): string {
  const cleanTarget = target.replace(/[^0-9]/g, '');
  let targetTag = '';

  if (cleanTarget.length >= 13) {
    // National ID / Tax ID
    targetTag = formatTag('02', cleanTarget.slice(0, 13));
  } else {
    // Mobile number -> 0066 + 9 digits (strip leading 0)
    const formattedPhone = cleanTarget.startsWith('0')
      ? `0066${cleanTarget.slice(1)}`
      : cleanTarget.startsWith('66')
      ? `00${cleanTarget}`
      : `0066${cleanTarget}`;
    targetTag = formatTag('01', formattedPhone);
  }

  const merchantInfo = formatTag('00', 'A000000677010111') + targetTag;

  let payload =
    formatTag('00', '01') +
    formatTag('01', amount && amount > 0 ? '12' : '11') +
    formatTag('29', merchantInfo) +
    formatTag('58', 'TH') +
    formatTag('53', '764');

  if (amount && amount > 0) {
    payload += formatTag('54', amount.toFixed(2));
  }

  payload += '6304';
  const checksum = crc16(payload);
  return payload + checksum;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatThaiDate(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatThaiDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleString('th-TH', {
    year: '2-digit',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
