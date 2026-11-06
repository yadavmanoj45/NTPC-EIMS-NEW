"use client";

import { useEffect, useRef } from "react";

export interface ParallaxOptions {
  layer1Max?: number; // Card movement (1-3px)
  layer2Max?: number; // Icon movement (2-5px)
  layer3Max?: number; // Decorative element movement (3-6px)
  disabled?: boolean;
}

export function useMouseParallax<T extends HTMLElement = HTMLDivElement>(options: ParallaxOptions = {}) {
  const { layer1Max = 2, layer2Max = 4, layer3Max = 6, disabled = false } = options;
  const containerRef = useRef<T | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return;

    if (typeof window === "undefined") return;
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (isTouch || reducedMotion) return;

    let rafId: number | null = null;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let isHovered = false;

    const layer1Els = el.querySelectorAll<HTMLElement>("[data-parallax-layer='1']");
    const layer2Els = el.querySelectorAll<HTMLElement>("[data-parallax-layer='2']");
    const layer3Els = el.querySelectorAll<HTMLElement>("[data-parallax-layer='3']");

    const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor;

    const animate = () => {
      if (!el) return;

      currentX = lerp(currentX, targetX, 0.12);
      currentY = lerp(currentY, targetY, 0.12);

      // Layer 1 (Card / Surface)
      const l1X = (currentX * layer1Max).toFixed(2);
      const l1Y = (currentY * layer1Max).toFixed(2);
      layer1Els.forEach((item) => {
        item.style.transform = `translate3d(${l1X}px, ${l1Y}px, 0)`;
      });

      // Layer 2 (Icons)
      const l2X = (currentX * layer2Max).toFixed(2);
      const l2Y = (currentY * layer2Max).toFixed(2);
      layer2Els.forEach((item) => {
        item.style.transform = `translate3d(${l2X}px, ${l2Y}px, 0)`;
      });

      // Layer 3 (Decorative)
      const l3X = (currentX * layer3Max).toFixed(2);
      const l3Y = (currentY * layer3Max).toFixed(2);
      layer3Els.forEach((item) => {
        item.style.transform = `translate3d(${l3X}px, ${l3Y}px, 0)`;
      });

      const diff = Math.abs(currentX - targetX) + Math.abs(currentY - targetY);
      if (isHovered || diff > 0.01) {
        rafId = requestAnimationFrame(animate);
      } else {
        // Reset transforms
        layer1Els.forEach((item) => (item.style.transform = ""));
        layer2Els.forEach((item) => (item.style.transform = ""));
        layer3Els.forEach((item) => (item.style.transform = ""));
        rafId = null;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      const relativeY = e.clientY - rect.top;

      // Normalized coordinates from -1 to 1 relative to center
      targetX = ((relativeX - rect.width / 2) / (rect.width / 2));
      targetY = ((relativeY - rect.height / 2) / (rect.height / 2));

      // Clamp target values to [-1, 1]
      targetX = Math.min(Math.max(targetX, -1), 1);
      targetY = Math.min(Math.max(targetY, -1), 1);

      if (!isHovered) {
        isHovered = true;
        if (!rafId) rafId = requestAnimationFrame(animate);
      }
    };

    const handleMouseLeave = () => {
      isHovered = false;
      targetX = 0;
      targetY = 0;
      if (!rafId) rafId = requestAnimationFrame(animate);
    };

    el.addEventListener("mousemove", handleMouseMove, { passive: true });
    el.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [layer1Max, layer2Max, layer3Max, disabled]);

  return containerRef;
}
