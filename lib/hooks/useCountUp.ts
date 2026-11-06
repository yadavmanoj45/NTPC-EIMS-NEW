"use client";

import { useState, useEffect } from "react";

export function useCountUp(targetValue: number, durationMs: number = 800): number {
  const [count, setCount] = useState<number>(0);

  useEffect(() => {
    // Check prefers-reduced-motion accessibility
    const prefersReducedMotion = typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || targetValue <= 0) {
      setCount(targetValue);
      return;
    }

    let startTimestamp: number | null = null;
    const startValue = 0;
    let animationFrameId: number;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / durationMs, 1);

      // Smooth easeOutCubic curve
      const easeOutProgress = 1 - Math.pow(1 - progress, 3);
      const currentCount = Math.floor(startValue + (targetValue - startValue) * easeOutProgress);

      setCount(currentCount);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setCount(targetValue);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [targetValue, durationMs]);

  return count;
}
