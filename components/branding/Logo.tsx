import React from "react";
import Image from "next/image";

interface Props {
  variant?: "dark" | "light";
  collapsed?: boolean;
}

export default function Logo({ variant = "dark", collapsed = false }: Props) {
  const isDark = variant === "dark";

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative h-8 w-auto rounded-md bg-white px-1.5 py-0.5 shadow-xs border border-white/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
        <Image
          src="/nml-logo.png"
          alt="NTPC Mining Limited (NML) Logo"
          width={120}
          height={50}
          className="object-contain h-6 w-auto"
          priority
        />
      </div>

      {!collapsed && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className={`font-black text-xs tracking-wide ${isDark ? "text-white" : "text-slate-900"}`}>
              NML ELECTRIC IMS
            </span>
          </div>
          <span className={`text-[8.5px] font-bold tracking-wider uppercase ${isDark ? "text-cyan-400" : "text-cyan-600"}`}>
            NTPC MINING LIMITED
          </span>
        </div>
      )}
    </div>
  );
}
