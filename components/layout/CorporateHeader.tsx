"use client";

import React from "react";
import LiveHeroBackground from "@/components/layout/LiveHeroBackground";
import UtilityBar from "@/components/layout/UtilityBar";
import NtpcLogo from "@/components/branding/NtpcLogo";
import NmlLogo from "@/components/branding/NmlLogo";
import { Zap } from "lucide-react";

interface CorporateHeaderProps {
  userSession?: {
    userId?: string;
    employeeId?: string;
    name?: string;
    email?: string;
    role?: string;
    department?: string;
  } | null;
  onOpenMobileSidebar?: () => void;
  fontScale?: "normal" | "large" | "x-large";
  onFontScaleChange?: (scale: "normal" | "large" | "x-large") => void;
  theme?: "light" | "dark";
  onThemeChange?: (theme: "light" | "dark") => void;
}

export default function CorporateHeader({
  userSession,
  onOpenMobileSidebar,
  fontScale = "normal",
  onFontScaleChange,
  theme = "light",
  onThemeChange,
}: CorporateHeaderProps) {
  return (
    <header className="relative w-full shadow-xl border-b border-[#003B73]/40 z-30">
      {/* 1. Live Video Wallpaper Background with Controlled PSU Overlay */}
      <LiveHeroBackground />

      {/* 2. Top Utility Bar (Thin Accessibility & User Controls) */}
      <div className="relative z-20">
        <UtilityBar
          userSession={userSession}
          onOpenMobileSidebar={onOpenMobileSidebar}
          fontScale={fontScale}
          onFontScaleChange={onFontScaleChange}
          theme={theme}
          onThemeChange={onThemeChange}
        />
      </div>

      {/* 3. Sleek Compact Main Corporate Header Row */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-4 text-white">
        {/* LEFT SIDE: Official NTPC Logo */}
        <div className="flex items-center gap-3 shrink-0">
          <NtpcLogo variant="blue" compact={true} className="transform hover:scale-105 transition-transform" />
        </div>

        {/* CENTER: CBCMP SUBSTATION ELECTRIC MANAGEMENT SYSTEM */}
        <div className="text-center flex-1 max-w-3xl px-2 space-y-0.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#005BAC]/50 backdrop-blur-xs border border-white/20 text-[10px] font-extrabold uppercase tracking-widest text-sky-200">
            <Zap className="w-3 h-3 text-amber-300 fill-amber-300" />
            PAGAR SUBSTATION • NTPC / NML ENTERPRISE
          </div>
          <h1 className="text-base sm:text-lg lg:text-xl font-black tracking-tight text-white drop-shadow-md uppercase leading-tight scada-heading-reveal">
            CBCMP SUBSTATION ELECTRIC MANAGEMENT SYSTEM
          </h1>
          <p className="text-[10px] sm:text-xs font-semibold text-sky-200 tracking-wider drop-shadow-xs hidden sm:block scada-shimmer-text">
            Electrical Inventory & Store Management Platform
          </p>
        </div>

        {/* RIGHT SIDE: Official NML Logo */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden xl:flex flex-col text-right border-r border-white/20 pr-3">
            <span className="font-extrabold text-xs text-white tracking-wider">NTPC MINING LIMITED</span>
            <span className="text-[10px] text-sky-300 font-semibold uppercase tracking-widest">Subsidiary Operations</span>
          </div>
          <NmlLogo variant="light" showText={false} className="transform hover:scale-105 transition-transform" />
        </div>
      </div>
    </header>
  );
}
