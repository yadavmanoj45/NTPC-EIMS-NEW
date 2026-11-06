"use client";

import React from "react";
import { useCardTilt } from "@/lib/hooks/useCardTilt";
import { useMouseParallax } from "@/lib/hooks/useMouseParallax";

interface MotionCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  maxTilt?: number;
  scale?: number;
  enableParallax?: boolean;
  enableEdgeLight?: boolean;
  disabled?: boolean;
}

export default function MotionCard({
  children,
  className = "",
  maxTilt = 3,
  scale = 1.01,
  enableParallax = true,
  enableEdgeLight = true,
  disabled = false,
  style,
  ...props
}: MotionCardProps) {
  const tiltRef = useCardTilt<HTMLDivElement>({ maxTilt, scale, disabled });
  const parallaxRef = useMouseParallax<HTMLDivElement>({ disabled: !enableParallax || disabled });

  // Merge refs
  const setRef = (node: HTMLDivElement | null) => {
    (tiltRef as any).current = node;
    (parallaxRef as any).current = node;
  };

  return (
    <div
      ref={setRef}
      className={`relative rounded-xl border transition-shadow duration-200 scada-light-follow ${
        enableEdgeLight ? "scada-card-edge-glow" : ""
      } ${className}`}
      style={{
        transformStyle: "preserve-3d",
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}
