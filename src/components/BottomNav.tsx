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
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50 px-0 pb-0 pt-7 pointer-events-none"
    >
      <div className="relative h-[66px] pointer-events-auto">
        {/* Full-width edge-to-edge solid white bar with mathematically concentric U-notch */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            filter: "drop-shadow(0 -4px 14px rgba(15, 23, 42, 0.07))",
          }}
        >
          <div className="relative w-full h-full overflow-hidden">
            <div
              className="absolute top-0 left-0 w-1/3 h-full transition-transform duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            >
              {/* Left solid bar wing (flush left, overlaps SVG edge cleanly in solid white) */}
              <div
                className="absolute top-0 bottom-0 bg-white"
                style={{ right: "calc(50% + 41px)", width: "100vw" }}
              />
              {/* Exact concentric circular cradle (R_circle=27, gap=5, R_notch=32, cy=2, r_fillet=8) */}
              <svg
                viewBox="0 0 84 66"
                preserveAspectRatio="none"
                className="absolute top-0 left-1/2 -translate-x-1/2 w-[84px] h-full"
              >
                <path
                  d="M 0,0 L 2.45,0 A 8 8 0 0 1 10.36,6.80 A 32 32 0 0 0 73.64,6.80 A 8 8 0 0 1 81.55,0 L 84,0 L 84,66 L 0,66 Z"
                  fill="#ffffff"
                />
              </svg>
              {/* Right solid bar wing (flush right, overlaps SVG edge cleanly in solid white) */}
              <div
                className="absolute top-0 bottom-0 bg-white"
                style={{ left: "calc(50% + 41px)", width: "100vw" }}
              />
            </div>
          </div>
        </div>

        {/* Trailing liquid water droplet bead (visible only mid-slide, disappears when settled) */}
        <div
          className="absolute -top-1 left-0 w-1/3 flex justify-center pointer-events-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <div key={activeIndex} className="w-4 h-3 rounded-full bg-indigo-400/50 blur-[1px] animate-droplet-trail" />
        </div>

        {/* Floating circular droplet + active icon (54x54 centered at y=2, 5px concentric gap inside notch) */}
        <div
          className="absolute -top-[25px] left-0 w-1/3 flex justify-center pointer-events-none transition-transform duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <div key={activeIndex} className="relative flex items-center justify-center">
            {/* Soft indigo water ripple on landing */}
            <span className="absolute w-[54px] h-[54px] rounded-full bg-indigo-400/25 animate-droplet-ripple" />
            <div className="relative w-[54px] h-[54px] rounded-full bg-white shadow-[0_6px_18px_rgba(15,23,42,0.12)] border border-slate-100/90 flex items-center justify-center text-indigo-600 animate-droplet-squish">
              <ActiveIcon size={23} strokeWidth={2.2} />
              {activeItem.href === "/admin" && pendingCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white">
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
                className="flex flex-col items-center justify-end pb-2 pt-1.5 select-none group active:scale-95 transition-transform duration-150"
              >
                <div
                  className={`relative flex items-center justify-center transition-all duration-300 ${
                    isActive
                      ? "opacity-0 scale-50 -translate-y-2 h-5"
                      : "opacity-100 scale-100 translate-y-0 text-slate-400 group-hover:text-slate-600 mb-0.5"
                  }`}
                >
                  <div className="w-8 h-8 rounded-full group-hover:bg-slate-100/70 flex items-center justify-center transition-colors">
                    <item.icon size={20} strokeWidth={1.85} />
                  </div>
                  {item.href === "/admin" && pendingCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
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
      {/* Safe-area fill for mobile devices so background stays flush to bottom edge */}
      <div className="h-[env(safe-area-inset-bottom)] bg-white w-full pointer-events-auto" />
    </nav>
  );
}
