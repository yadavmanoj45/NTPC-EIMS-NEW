import React from "react";

interface NtpcLogoProps {
  className?: string;
  variant?: "blue" | "white";
  compact?: boolean;
}

export default function NtpcLogo({
  className = "",
  variant = "blue",
  compact = false,
}: NtpcLogoProps) {
  const isBlue = variant === "blue";

  if (compact) {
    return (
      <div className={`flex items-center gap-2 select-none ${className}`}>
        <div
          className={`${
            isBlue
              ? "bg-[#005BAC] text-white border-white/80 shadow-md"
              : "bg-white text-[#005BAC] border-[#005BAC]/30 shadow-sm"
          } px-3.5 py-1 rounded-xl border text-center flex flex-col items-center justify-center transition-all hover:shadow-lg`}
        >
          <div className="font-black text-[11px] tracking-widest leading-none font-sans">
            एनटीपीसी
          </div>
          <div className="font-black text-base tracking-widest italic leading-none uppercase font-sans mt-0.5">
            NTPC
          </div>
        </div>
        <div className="hidden lg:flex flex-col text-left text-white">
          <span className="text-[10px] font-black uppercase tracking-wider leading-tight text-white drop-shadow-xs">
            A Maharatna Company
          </span>
          <span className="text-[9px] font-semibold text-sky-200">Government of India</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      {/* Official NTPC Logo Box Container */}
      <div
        className={`${
          isBlue
            ? "bg-[#005BAC] text-white border-white/90 shadow-xl"
            : "bg-white text-[#005BAC] border-[#005BAC]/30 shadow-md"
        } px-5 py-2 rounded-2xl border-2 text-center flex flex-col items-center justify-center transition-all duration-200 hover:shadow-2xl`}
      >
        {/* Hindi NTPC Name */}
        <div className="font-black text-lg sm:text-xl tracking-widest leading-none font-sans drop-shadow-sm">
          एनटीपीसी
        </div>
        {/* English NTPC Name */}
        <div className="font-black text-xl sm:text-2xl tracking-widest italic leading-tight uppercase font-sans drop-shadow-sm mt-0.5">
          NTPC
        </div>
      </div>
      {/* Official Tagline */}
      <span className="text-white text-[10px] sm:text-[11px] font-bold tracking-wider mt-1.5 drop-shadow-md uppercase">
        A Maharatna Company
      </span>
    </div>
  );
}
