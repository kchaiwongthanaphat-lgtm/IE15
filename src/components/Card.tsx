import { ReactNode } from "react";

export default function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/75 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-4 ${className}`}
    >
      {children}
    </div>
  );
}
