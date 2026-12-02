"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wallet, PieChart, ShieldCheck } from "lucide-react";
import { useApp } from "@/store/AppContext";

const NAV_ITEMS = [
  { href: "/", label: "จ่ายเงินห้อง", icon: Wallet },
  { href: "/transparency", label: "สรุปรวม", icon: PieChart },
  { href: "/admin", label: "เหรัญญิก", icon: ShieldCheck },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  const { getPendingPayments } = useApp();
  const pendingCount = getPendingPayments().length;

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    )
  );
  const ActiveIcon = NAV_ITEMS[activeIndex].icon;
  const activeItem = NAV_ITEMS[activeIndex];

  return (
    <nav
      aria-label="เมนูหลักด้านล่าง"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50 px-3 pb-3 pt-6 pointer-events-none"
    >
      <div className="relative h-16 pointer-events-auto">
        {/* Background bar with sliding curved U-notch */}
        <div
          className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none"
          style={{
            filter: "drop-shadow(0 8px 24px rgba(15, 23, 42, 0.10))",
          }}
        >
          <div
            className="absolute top-0 left-0 w-1/3 h-full transition-transform duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          >
            {/* Left solid bar wing */}
            <div
              className="absolute top-0 bottom-0 bg-white/95 backdrop-blur-md"
              style={{ right: "calc(50% + 43px)", width: "100vw" }}
            />
            {/* Concave curved notch SVG */}
            <svg
              viewBox="0 0 88 64"
              preserveAspectRatio="none"
              className="absolute top-0 left-1/2 -translate-x-1/2 w-[88px] h-full"
            >
              <path
                d="M 0,0 C 14,0 18,4 22,14 C 27,27 35,34 44,34 C 53,34 61,27 66,14 C 70,4 74,0 88,0 L 88,64 L 0,64 Z"
                fill="rgba(255, 255, 255, 0.96)"
              />
            </svg>
            {/* Right solid bar wing */}
            <div
              className="absolute top-0 bottom-0 bg-white/95 backdrop-blur-md"
              style={{ left: "calc(50% + 43px)", width: "100vw" }}
            />
          </div>
        </div>

        {/* Trailing liquid droplet bead (creates gooey water-drop glide feel) */}
        <div
          className="absolute -top-2 left-0 w-1/3 flex justify-center pointer-events-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <div className="w-4 h-4 rounded-full bg-indigo-400/35 blur-[1px]" />
        </div>

        {/* Floating circular droplet + active icon */}
        <div
          className="absolute -top-6 left-0 w-1/3 flex justify-center pointer-events-none transition-transform duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <div key={activeIndex} className="relative flex items-center justify-center">
            {/* Soft indigo water ripple on landing */}
            <span className="absolute w-[52px] h-[52px] rounded-full bg-indigo-400/25 animate-droplet-ripple" />
            <div className="relative w-[52px] h-[52px] rounded-full bg-white shadow-[0_8px_22px_rgba(79,70,229,0.24)] border border-indigo-100/90 flex items-center justify-center text-indigo-600 animate-droplet-squish">
              <ActiveIcon size={23} strokeWidth={2.3} />
              {activeItem.href === "/admin" && pendingCount > 0 && (
                <span className="absolute -top-1 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white">
                  {pendingCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Clickable 3-column tab items */}
        <div className="relative z-10 grid grid-cols-3 h-full">
          {NAV_ITEMS.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-end pb-2 pt-1 select-none group active:scale-95 transition-transform duration-150"
              >
                <div
                  className={`relative flex items-center justify-center transition-all duration-300 ${
                    isActive
                      ? "opacity-0 scale-50 -translate-y-2 h-5"
                      : "opacity-100 scale-100 translate-y-0 text-slate-400 group-hover:text-slate-600 mb-0.5"
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-slate-100/70 group-hover:bg-slate-200/70 flex items-center justify-center transition-colors">
                    <item.icon size={17} strokeWidth={1.9} />
                  </div>
                  {item.href === "/admin" && pendingCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                      {pendingCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] leading-tight transition-all duration-300 ${
                    isActive
                      ? "font-bold text-indigo-600 translate-y-0"
                      : "font-medium text-slate-400 group-hover:text-slate-600"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
