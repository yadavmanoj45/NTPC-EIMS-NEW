"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/components/layout/Sidebar";
import CorporateHeader from "@/components/layout/CorporateHeader";
import TopHeader from "@/components/layout/TopHeader";
import ScadaCursorSystem from "@/components/ui/ScadaCursorSystem";
import PageTransition from "@/components/ui/PageTransition";

interface AppShellProps {
  children: React.ReactNode;
  userSession?: {
    userId: string;
    employeeId: string;
    name: string;
    email: string;
    role: string;
    department: string;
  } | null;
}

export default function AppShell({ children, userSession }: AppShellProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [fontScale, setFontScale] = useState<"normal" | "large" | "x-large">("normal");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Read saved theme from localStorage on initial render
  useEffect(() => {
    const savedTheme = localStorage.getItem("nml_theme") as "light" | "dark" | null;
    if (
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)
    ) {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    } else {
      setTheme("light");
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const handleThemeChange = (newTheme: "light" | "dark") => {
    setTheme(newTheme);
    localStorage.setItem("nml_theme", newTheme);
    if (newTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  // Determine dynamic font scaling class
  const getFontScaleClass = () => {
    if (fontScale === "large") return "text-[15px]";
    if (fontScale === "x-large") return "text-[16px]";
    return "text-sm";
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        theme === "dark"
          ? "bg-slate-950 text-slate-100 dark"
          : "bg-slate-100 text-slate-800"
      } flex font-sans antialiased ${getFontScaleClass()}`}
    >
      {/* Global SCADA Desktop Cursor System */}
      <ScadaCursorSystem />

      {/* 1. Dark Enterprise Sidebar */}
      <Sidebar
        userRole={userSession?.role}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        theme={theme}
      />

      {/* 2. Main Content & Corporate Shell Workspace */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Full PSU Corporate Header with Live Wallpaper Background */}
        <CorporateHeader
          userSession={userSession}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          fontScale={fontScale}
          onFontScaleChange={setFontScale}
          theme={theme}
          onThemeChange={handleThemeChange}
        />

        {/* Top Header Breadcrumb & Search Navigation */}
        <TopHeader
          userSession={userSession}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          theme={theme}
        />

        {/* Enterprise Page Main Workspace Container */}
        <main id="main-content" className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
