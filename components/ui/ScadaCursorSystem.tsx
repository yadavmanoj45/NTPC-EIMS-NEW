"use client";

import React, { useEffect } from "react";

export default function ScadaCursorSystem() {
  useEffect(() => {
    // Only run on non-touch desktop devices without prefers-reduced-motion
    if (typeof window === "undefined") return;

    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (isTouch || reducedMotion) return;

    let rafId: number;
    let clientX = -500;
    let clientY = -500;

    const updateCssVars = () => {
      document.documentElement.style.setProperty("--cursor-x", `${clientX}px`);
      document.documentElement.style.setProperty("--cursor-y", `${clientY}px`);
    };

    const handleMouseMove = (e: MouseEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateCssVars);

      // Handle card light-follow elements
      const target = e.target as HTMLElement | null;
      if (target) {
        const card = target.closest(".scada-light-follow") as HTMLElement | null;
        if (card) {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          card.style.setProperty("--mouse-x", `${x}px`);
          card.style.setProperty("--mouse-y", `${y}px`);
        }
      }
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return <div className="scada-cursor-spotlight hidden lg:block pointer-events-none" aria-hidden="true" />;
}
