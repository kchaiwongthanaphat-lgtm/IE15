"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wallet, PieChart, ShieldCheck } from "lucide-react";
import { useApp } from "@/store/AppContext";

const NAV_ITEMS = [
  { href: "/", label: "จ่ายเงินห้อง", icon: Wallet },
  { href: "/transparency", label: "สรุปรวม", icon: PieChart },
  { href: "/admin", label: "เหรัญญิก", icon: ShieldCheck },
];

export default function BottomNav() {
  const pathname = usePathname();
  const { getPendingPayments } = useApp();
  const pendingCount = getPendingPayments().length;

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
      <div className="flex items-center justify-around h-16 px-2">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-2xl transition-all duration-200 active:scale-95 ${
                isActive
                  ? "text-indigo-600"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div
                className={`px-4 py-1 rounded-full transition-colors relative ${
                  isActive ? "bg-indigo-50" : ""
                }`}
              >
                <item.icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                {item.href === "/admin" && pendingCount > 0 && (
                  <span className="absolute -top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                    {pendingCount}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] ${
                  isActive ? "font-bold text-indigo-600" : "font-medium"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
