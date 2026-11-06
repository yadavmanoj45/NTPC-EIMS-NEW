"use client";

import React, { useState, useEffect } from "react";
import { Activity, Clock, Check } from "lucide-react";

interface SystemStatusIndicatorProps {
  compact?: boolean;
  showTimestamp?: boolean;
  className?: string;
}

export default function SystemStatusIndicator({
  compact = false,
  showTimestamp = true,
  className = "",
}: SystemStatusIndicatorProps) {
  const [status, setStatus] = useState<"OPERATIONAL" | "DEGRADED" | "DISCONNECTED">("OPERATIONAL");
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [displayText, setDisplayText] = useState<string>("SYSTEM INITIALIZING_");

  useEffect(() => {
    // Format timestamp in India locale standard
    const updateTime = () => {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(now);
      setLastUpdated(formatted);
    };

    updateTime();

    // Check actual API status
    const checkStatus = async () => {
      try {
        const res = await fetch("/api/auth/me", { method: "HEAD" });
        if (res.ok) {
          setStatus("OPERATIONAL");
        } else if (res.status === 401) {
          setStatus("OPERATIONAL"); // Auth endpoint reachable
        } else {
          setStatus("DEGRADED");
        }
      } catch (err) {
        setStatus("DISCONNECTED");
      }
    };

    checkStatus();
    const interval = setInterval(updateTime, 30000); // Refresh timestamp every 30s
    return () => clearInterval(interval);
  }, []);

  // Typewriter effect for system status text on mount
  useEffect(() => {
    const fullText = status === "OPERATIONAL" ? "SYSTEM OPERATIONAL_" : status === "DEGRADED" ? "SYSTEM DEGRADED_" : "CONNECTION LOST_";
    let index = 0;

    // Check reduced motion
    const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setDisplayText(fullText);
      return;
    }

    const timer = setInterval(() => {
      setDisplayText(fullText.slice(0, index + 1));
      index++;
      if (index >= fullText.length) {
        clearInterval(timer);
      }
    }, 40);

    return () => clearInterval(timer);
  }, [status]);

  const getStatusVisual = () => {
    switch (status) {
      case "OPERATIONAL":
        return {
          bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
          dot: "bg-emerald-500 animate-soft-emerald-pulse",
        };
      case "DEGRADED":
        return {
          bg: "bg-amber-500/10 text-amber-400 border-amber-500/30",
          dot: "bg-amber-500 animate-soft-amber-pulse",
        };
      case "DISCONNECTED":
        return {
          bg: "bg-red-500/10 text-red-400 border-red-500/30",
          dot: "bg-red-500",
        };
    }
  };

  const visual = getStatusVisual();

  if (compact) {
    return (
      <div className={`inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full border ${visual.bg} text-[10px] font-extrabold tracking-wider uppercase font-mono ${className}`}>
        <span className={`w-2 h-2 rounded-full ${visual.dot}`} />
        <span>{displayText}</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 text-xs font-semibold ${className}`}>
      <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border ${visual.bg} text-[11px] font-extrabold tracking-wider uppercase font-mono shadow-2xs`}>
        <span className={`w-2 h-2 rounded-full ${visual.dot}`} />
        <span>{displayText}</span>
      </div>

      {showTimestamp && lastUpdated && (
        <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700">
          <Check className="w-3 h-3 text-emerald-500" />
          <span>UPDATED • <strong className="text-slate-800 dark:text-slate-200">{lastUpdated}</strong></span>
        </div>
      )}
    </div>
  );
}
