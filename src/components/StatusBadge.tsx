import { PaymentStatus } from "@/types";

const CONFIG: Record<
  PaymentStatus | "unpaid",
  { label: string; bg: string; text: string; dot: string }
> = {
  approved: {
    label: "จ่ายแล้ว",
    bg: "bg-emerald-50 border border-emerald-200",
    text: "text-emerald-700",
    dot: "bg-emerald-500",
  },
  pending: {
    label: "รอตรวจ",
    bg: "bg-amber-50 border border-amber-200",
    text: "text-amber-700",
    dot: "bg-amber-500",
  },
  rejected: {
    label: "ถูกปฏิเสธ",
    bg: "bg-rose-50 border border-rose-200",
    text: "text-rose-700",
    dot: "bg-rose-500",
  },
  unpaid: {
    label: "ค้างจ่าย",
    bg: "bg-rose-50/70 border border-rose-200/70",
    text: "text-rose-600",
    dot: "bg-rose-400",
  },
};

export default function StatusBadge({ status }: { status: PaymentStatus | "unpaid" }) {
  const c = CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${c.bg} ${c.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
}
