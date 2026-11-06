"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";

interface LiveHeroBackgroundProps {
  videoSrc?: string;
  fallbackImageSrc?: string;
  className?: string;
}

export default function LiveHeroBackground({
  videoSrc = "/videos/ntpc-live-wallpaper.mp4",
  fallbackImageSrc = "/substation-wallpaper.png",
  className = "",
}: LiveHeroBackgroundProps) {
  const [videoError, setVideoError] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    // Check for user prefers-reduced-motion accessibility setting
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener?.("change", handleChange);
    return () => mediaQuery.removeEventListener?.("change", handleChange);
  }, []);

  return (
    <div
      className={`absolute inset-0 z-0 overflow-hidden pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {/* 1. Live Video Background (If supported & reduced motion disabled) */}
      {!videoError && !prefersReducedMotion ? (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center transform scale-105 transition-opacity duration-700"
        >
          <source src={videoSrc} type="video/mp4" />
          <source src="/substation-wallpaper.png" type="image/png" />
        </video>
      ) : null}

      {/* 2. Static Wallpaper Image Fallback (When video fails or reduced motion enabled) */}
      {(videoError || prefersReducedMotion) && (
        <Image
          src={fallbackImageSrc}
          alt="NTPC Electrical Substation Infrastructure"
          fill
          priority
          className="object-cover object-center transform scale-105 animate-subtle-zoom"
        />
      )}

      {/* 3. Official PSU Enterprise Dark Blue Overlay for Readable High Contrast */}
      <div className="absolute inset-0 bg-[#002B5C]/75 bg-gradient-to-tr from-[#002B5C]/90 via-[#003B73]/80 to-[#005BAC]/60 backdrop-brightness-95" />

      {/* 4. Subtle Radial Grid Pattern for Technical PSU Aesthetics */}
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#FFFFFF_1px,transparent_1px)] [background-size:24px_24px]" />
    </div>
  );
}
