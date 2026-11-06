import React from "react";
import Image from "next/image";

interface NmlLogoProps {
  className?: string;
  variant?: "light" | "dark";
  showText?: boolean;
}

export default function NmlLogo({
  className = "",
  variant = "light",
  showText = true,
}: NmlLogoProps) {
  const isLight = variant === "light";

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Official NML Emblem Box Container - Tight & Proportional Sizing */}
      <div className="relative h-9 sm:h-10 w-auto rounded-lg bg-white px-2 py-0.5 shadow-sm border border-white/60 flex items-center justify-center flex-shrink-0 overflow-hidden transition-transform hover:scale-105">
        <Image
          src="/nml-logo.png"
          alt="NTPC Mining Limited (NML) Official Logo"
          width={150}
          height={60}
          className="object-contain h-7 sm:h-8 w-auto"
          priority
        />
      </div>

      {/* Subsidiary Text Branding */}
      {showText && (
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-black text-xs sm:text-sm tracking-wide leading-tight ${
                isLight ? "text-white drop-shadow-sm" : "text-[#002B5C]"
              }`}
            >
              NML ELECTRIC IMS
            </span>
          </div>
          <span
            className={`text-[9px] font-extrabold tracking-widest uppercase ${
              isLight ? "text-sky-300" : "text-[#005BAC]"
            }`}
          >
            NTPC Mining Limited • Subsidiary
          </span>
        </div>
      )}
    </div>
  );
}
