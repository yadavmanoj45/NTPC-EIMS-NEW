"use client";

import { useEffect, useRef } from "react";

export interface CardTiltOptions {
  maxTilt?: number; // Maximum tilt angle in degrees (default: 3)
  scale?: number; // Scale factor on hover (default: 1.01)
  perspective?: number; // Perspective value in px (default: 1000)
  disabled?: boolean;
}

export function useCardTilt<T extends HTMLElement = HTMLDivElement>(options: CardTiltOptions = {}) {
  const { maxTilt = 3, scale = 1.01, perspective = 1000, disabled = false } = options;
  const cardRef = useRef<T | null>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || disabled) return;

    // Guardrail Check: Mobile Touch & Reduced Motion
    if (typeof window === "undefined") return;
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (isTouch || reducedMotion) return;

    let rafId: number | null = null;
    let targetRotateX = 0;
    let targetRotateY = 0;
    let targetScale = 1;
    let currentRotateX = 0;
    let currentRotateY = 0;
    let currentScale = 1;
    let isHovered = false;

    // Linear Interpolation (lerp) for smooth controlled spring physics
    const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor;

    const animate = () => {
      if (!el) return;

      // High damping lerp factor (0.15) ensures direct physical connection without bouncy overshoot
      currentRotateX = lerp(currentRotateX, targetRotateX, 0.15);
      currentRotateY = lerp(currentRotateY, targetRotateY, 0.15);
      currentScale = lerp(currentScale, targetScale, 0.15);

      el.style.transform = `perspective(${perspective}px) rotateX(${currentRotateX.toFixed(2)}deg) rotateY(${currentRotateY.toFixed(2)}deg) scale3d(${currentScale.toFixed(3)}, ${currentScale.toFixed(3)}, ${currentScale.toFixed(3)})`;

      // Continue animation loop if values haven't fully settled or user is hovering
      const diff = Math.abs(currentRotateX - targetRotateX) + Math.abs(currentRotateY - targetRotateY) + Math.abs(currentScale - targetScale);
      if (isHovered || diff > 0.01) {
        rafId = requestAnimationFrame(animate);
      } else {
        // Settle exactly at target when mouse leaves
        el.style.transform = `perspective(${perspective}px) rotateX(${targetRotateX}deg) rotateY(${targetRotateY}deg) scale3d(${targetScale}, ${targetScale}, ${targetScale})`;
        rafId = null;
      }
    };

    const startAnimationLoop = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(animate);
      }
    };

    const handleMouseEnter = () => {
      isHovered = true;
      targetScale = scale;
      el.style.willChange = "transform";
      startAnimationLoop();
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isHovered) return;

      const rect = el.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      const relativeY = e.clientY - rect.top;

      // Update inner light follow CSS custom properties
      el.style.setProperty("--mouse-x", `${relativeX}px`);
      el.style.setProperty("--mouse-y", `${relativeY}px`);

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Calculate tilt angles (clamped to maxTilt)
      const mouseX = relativeX - centerX;
      const mouseY = relativeY - centerY;

      // rotateY is positive when mouse is to the right
      // rotateX is negative when mouse is to the bottom
      const clampVal = Math.min(Math.max(maxTilt, 1), 4); // Absolute clamp max 4deg
      targetRotateY = (mouseX / centerX) * clampVal;
      targetRotateX = -(mouseY / centerY) * clampVal;

      startAnimationLoop();
    };

    const handleMouseLeave = () => {
      isHovered = false;
      targetRotateX = 0;
      targetRotateY = 0;
      targetScale = 1;
      startAnimationLoop();
      // Clean up will-change after settling
      setTimeout(() => {
        if (!isHovered && el) {
          el.style.willChange = "auto";
        }
      }, 300);
    };

    el.addEventListener("mouseenter", handleMouseEnter);
    el.addEventListener("mousemove", handleMouseMove, { passive: true });
    el.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      el.removeEventListener("mouseenter", handleMouseEnter);
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
      if (rafId) cancelAnimationFrame(rafId);
      if (el) el.style.transform = "";
    };
  }, [maxTilt, scale, perspective, disabled]);

  return cardRef;
}
