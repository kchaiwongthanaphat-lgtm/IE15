export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type QrStatus = 'readable' | 'unreadable' | 'bypassed';
export type PaymentMethod = 'transfer' | 'cash';
export type RoundStatus = 'open' | 'closed';

export interface Student {
  id: string;
  studentNo: number;
  prefix: string;
  firstName: string;
  lastName: string;
  nickname: string;
  note?: string;
  isActive: boolean;
}

export interface FeeRound {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  description?: string;
  status: RoundStatus;
  isHistorical?: boolean;
  createdAt: string;
}

export interface Payment {
  id: string;
  studentId: string;
  roundIds: string[];
  totalAmount: number;
  slipUrl?: string;
  transRef?: string;
  qrRawPayload?: string;
  qrStatus: QrStatus;
  detectedBank?: string;
  detectedAmount?: number;
  status: PaymentStatus;
  rejectReason?: string;
  method: PaymentMethod;
  isHistorical?: boolean;
  paidAt: string;
  reviewedAt?: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  expenseDate: string;
  category: string;
  receiptUrl?: string;
  note?: string;
  createdAt: string;
}

export interface HistoricalLedgerEntry {
  id: string;
  title: string;
  income: number;
  expense: number;
  balanceAfter: number;
  date: string;
  note?: string;
}

export interface AccountSettings {
  bankName: string;
  accountName: string;
  accountNumber: string;
  promptpayId: string;
  qrImageUrl: string;
  adminPasscode: string;
}
