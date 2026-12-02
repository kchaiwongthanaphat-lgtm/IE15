import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { AppProvider } from "@/store/AppContext";
import BottomNav from "@/components/BottomNav";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#4f46e5",
};

export const metadata: Metadata = {
  title: "ระบบเก็บเงินห้อง | Class Fund Manager",
  description: "ระบบบริหารจัดการเงินห้อง ตรวจสอบสถานะการชำระเงิน โปร่งใส ตรวจสอบได้",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" data-scroll-behavior="smooth" className={`${notoSansThai.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <div className="min-h-screen w-full max-w-md mx-auto bg-slate-50 shadow-[0_0_40px_rgba(15,23,42,0.06)] relative">
          <AppProvider>
            {children}
            <BottomNav />
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
