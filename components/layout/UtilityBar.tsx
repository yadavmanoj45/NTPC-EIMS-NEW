"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  User,
  AlertTriangle,
  CheckCircle,
  Zap,
  LogOut,
  ShieldCheck,
  ChevronDown,
  Menu,
  Sun,
  Moon,
  CheckCheck,
  RotateCcw,
  ArrowRightLeft,
  FileText,
  ClipboardCheck,
  Clock,
  ExternalLink,
} from "lucide-react";

interface UtilityBarProps {
  userSession?: {
    userId?: string;
    employeeId?: string;
    name?: string;
    email?: string;
    role?: string;
    department?: string;
  } | null;
  onOpenMobileSidebar?: () => void;
  fontScale?: "normal" | "large" | "x-large";
  onFontScaleChange?: (scale: "normal" | "large" | "x-large") => void;
  theme?: "light" | "dark";
  onThemeChange?: (theme: "light" | "dark") => void;
}

export default function UtilityBar({
  userSession,
  onOpenMobileSidebar,
  fontScale = "normal",
  onFontScaleChange,
  theme = "light",
  onThemeChange,
}: UtilityBarProps) {
  const router = useRouter();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<"ALL" | "UNREAD" | "PENDING">("ALL");

  const loadNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data || []);
        setUnreadCount(data.data?.filter((n: any) => !n.isRead).length || 0);
      }
    } catch (err) {
      // Silent catch for notifications
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkAllAsRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark notifications as read", err);
    }
  };

  const handleNotificationClick = async (n: any) => {
    if (!n.isRead) {
      try {
        await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: n.id }),
        });
        setNotifications((prev) =>
          prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.error("Failed to mark notification read", err);
      }
    }

    setNotificationsOpen(false);

    // Dynamic routing target
    let targetUrl = "/dashboard";
    const entity = (n.entity || "").toUpperCase();
    const title = (n.title || "").toUpperCase();

    if (entity.includes("RETURN") || title.includes("RETURN")) {
      targetUrl = "/returns";
    } else if (entity.includes("TRANSFER") || title.includes("TRANSFER")) {
      targetUrl = "/transfers";
    } else if (entity.includes("REQUEST") || title.includes("REQUEST")) {
      targetUrl = "/requests";
    } else if (entity.includes("VERIFICATION") || title.includes("VERIFICATION")) {
      targetUrl = "/verifications";
    } else if (n.type === "LOW_STOCK" || entity.includes("ITEM")) {
      targetUrl = "/inventory";
    } else if (n.type === "PENDING_APPROVAL" && userSession?.role === "ADMIN") {
      targetUrl = "/admin/approvals";
    }

    router.push(targetUrl);
  };

  const getNotificationIcon = (n: any) => {
    const entity = (n.entity || "").toUpperCase();
    const title = (n.title || "").toUpperCase();

    if (entity.includes("RETURN") || title.includes("RETURN")) {
      return <RotateCcw className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
    }
    if (entity.includes("TRANSFER") || title.includes("TRANSFER")) {
      return <ArrowRightLeft className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />;
    }
    if (entity.includes("REQUEST") || title.includes("REQUEST")) {
      return <FileText className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />;
    }
    if (entity.includes("VERIFICATION") || title.includes("VERIFICATION")) {
      return <ClipboardCheck className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />;
    }
    if (n.type === "LOW_STOCK") {
      return <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />;
    }
    if (n.type === "PENDING_APPROVAL") {
      return <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
    }
    return <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />;
  };

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === "UNREAD") return !n.isRead;
    if (activeTab === "PENDING") {
      return !n.isRead || n.type === "PENDING_APPROVAL" || (n.title || "").toUpperCase().includes("PENDING");
    }
    return true;
  });

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } catch (e) {
      window.location.href = "/login";
    }
  };

  return (
    <div className="w-full bg-[#001D3D]/90 backdrop-blur-md border-b border-white/15 px-4 sm:px-6 py-2 text-white text-xs flex items-center justify-between gap-4 z-30 select-none">
      {/* Left: Skip Link & Mobile Toggle & Corporate Slogan */}
      <div className="flex items-center gap-3">
        {/* Skip to Main Content (Accessibility) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:px-3 focus:py-1 focus:bg-amber-400 focus:text-slate-900 font-bold rounded"
        >
          Skip to Main Content
        </a>

        {/* Mobile Sidebar Hamburger Toggle */}
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          aria-label="Toggle Navigation Drawer"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* PSU Corporate Slogan */}
        <div className="hidden md:flex items-center gap-2 text-sky-200 text-[11px] font-semibold tracking-wider">
          <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
          <span>NTPC Electrical Infrastructure Platform</span>
          <span className="text-white/30">•</span>
          <span className="text-white/80 font-normal">Powering a Sustainable Tomorrow</span>
        </div>
      </div>

      {/* Right: Theme Toggle + Accessibility Font Scaler + Notifications + User Profile Badge */}
      <div className="flex items-center gap-3 sm:gap-4 ml-auto">
        {/* Dynamic Theme Mode Switcher Button */}
        <button
          onClick={() => onThemeChange?.(theme === "light" ? "dark" : "light")}
          className="p-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white relative transition-colors flex items-center gap-1.5 cursor-pointer"
          title={theme === "light" ? "Switch to PSU Dark Theme" : "Switch to Corporate Light Theme"}
          aria-label="Toggle Theme Mode"
        >
          {theme === "light" ? (
            <>
              <Moon className="w-3.5 h-3.5 text-cyan-300 fill-cyan-300" />
              <span className="hidden sm:inline text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">
                Dark Mode
              </span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span className="hidden sm:inline text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                Light Mode
              </span>
            </>
          )}
        </button>

        {/* Accessibility Font Size Scaling Controls (A-, A, A+) */}
        <div className="hidden sm:flex items-center bg-white/10 rounded-lg p-0.5 border border-white/20 text-[11px] font-bold">
          <button
            onClick={() => onFontScaleChange?.("normal")}
            className={`px-2 py-0.5 rounded transition-all ${
              fontScale === "normal"
                ? "bg-[#005BAC] text-white shadow-xs"
                : "text-white/70 hover:text-white"
            }`}
            title="Standard Text Size (A)"
          >
            A
          </button>
          <button
            onClick={() => onFontScaleChange?.("large")}
            className={`px-2 py-0.5 rounded transition-all ${
              fontScale === "large"
                ? "bg-[#005BAC] text-white shadow-xs"
                : "text-white/70 hover:text-white"
            }`}
            title="Large Text Size (A+)"
          >
            A+
          </button>
          <button
            onClick={() => onFontScaleChange?.("x-large")}
            className={`px-2 py-0.5 rounded transition-all ${
              fontScale === "x-large"
                ? "bg-[#005BAC] text-white shadow-xs"
                : "text-white/70 hover:text-white"
            }`}
            title="Extra Large Text Size (A++)"
          >
            A++
          </button>
        </div>

        {/* Portal Maharatna Badge */}
        <span className="hidden xl:flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
          <ShieldCheck className="w-3 h-3 text-amber-300" />
          Maharatna PSU
        </span>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setProfileOpen(false);
              if (!notificationsOpen) loadNotifications();
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white relative transition-colors cursor-pointer"
            title="System Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white font-black text-[9px] rounded-full flex items-center justify-center border-2 border-[#001D3D]">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-[440px] bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in duration-150">
              {/* Header Title Bar */}
              <div className="p-3 bg-[#002B5C] text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    System Notifications
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <>
                      <span className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">
                        {unreadCount} New
                      </span>
                      <button
                        onClick={handleMarkAllAsRead}
                        className="text-[10px] bg-white/10 hover:bg-white/20 text-amber-300 px-2 py-0.5 rounded flex items-center gap-1 transition-colors cursor-pointer"
                        title="Mark all notifications as read"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span>Mark Read</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Section Tabs Bar */}
              <div className="flex items-center gap-1.5 bg-[#001D3D] px-3 py-1.5 border-t border-white/10 text-[11px] font-semibold">
                <button
                  onClick={() => setActiveTab("ALL")}
                  className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer ${
                    activeTab === "ALL"
                      ? "bg-[#005BAC] text-white font-bold shadow-xs"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  All ({notifications.length})
                </button>
                <button
                  onClick={() => setActiveTab("UNREAD")}
                  className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer ${
                    activeTab === "UNREAD"
                      ? "bg-[#005BAC] text-white font-bold shadow-xs"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Unread ({unreadCount})
                </button>
                <button
                  onClick={() => setActiveTab("PENDING")}
                  className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer ${
                    activeTab === "PENDING"
                      ? "bg-[#005BAC] text-white font-bold shadow-xs"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Pending Section
                </button>
              </div>

              {/* Notifications Scrollable List */}
              <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 text-xs">
                {filteredNotifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 italic flex flex-col items-center gap-1.5">
                    <CheckCircle className="w-7 h-7 text-emerald-500/50 mb-1" />
                    <span className="font-semibold text-slate-700">No notifications found</span>
                    <span className="text-[11px]">There are no notifications matching the selected tab.</span>
                  </div>
                ) : (
                  filteredNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleNotificationClick(n)}
                      className={`p-3.5 transition-colors cursor-pointer flex items-start gap-3 group ${
                        !n.isRead
                          ? "bg-sky-50/80 border-l-4 border-l-[#005BAC] hover:bg-sky-100/70"
                          : "bg-white hover:bg-slate-50 border-l-4 border-l-transparent"
                      }`}
                    >
                      {getNotificationIcon(n)}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p
                            className={`text-xs ${
                              !n.isRead
                                ? "font-bold text-slate-900"
                                : "font-semibold text-slate-700"
                            }`}
                          >
                            {n.title}
                          </p>
                          {!n.isRead && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#005BAC] shrink-0"
                              title="Unread notification"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-snug break-words">
                          {n.message}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-slate-100 text-[10px] text-slate-400 font-mono">
                          <span>
                            {n.createdAt
                              ? new Date(n.createdAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                          </span>
                          <span className="text-[#005BAC] font-sans font-bold group-hover:underline">
                            Open Section →
                          </span>
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#005BAC] transition-colors shrink-0 self-center opacity-70 group-hover:opacity-100" />
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center flex items-center justify-between px-4">
                {userSession?.role === "ADMIN" ? (
                  <Link
                    href="/admin/approvals"
                    onClick={() => setNotificationsOpen(false)}
                    className="text-xs font-bold text-[#005BAC] hover:underline flex items-center gap-1"
                  >
                    <span>User Registrations</span>
                  </Link>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-500">
                    System Notifications ({notifications.length})
                  </span>
                )}
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllAsRead}
                    className="text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                  >
                    Clear All Badge ({unreadCount})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>



        {/* User Profile Badge Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-2.5 p-1 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
          >
            <div className="w-6 h-6 rounded-full bg-[#005BAC] text-white font-extrabold text-[11px] flex items-center justify-center shadow-xs">
              {userSession?.name ? userSession.name.charAt(0).toUpperCase() : "U"}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-white leading-none">
                {userSession?.name || "System User"}
              </span>
              <span className="text-[9px] text-sky-300 font-semibold uppercase tracking-wider mt-0.5">
                {userSession?.role || "VIEWER"}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-white/70" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in duration-150">
              <div className="p-3.5 bg-slate-900 text-white space-y-1">
                <p className="text-xs font-bold">{userSession?.name || "System User"}</p>
                <p className="text-[11px] text-slate-300 font-mono">
                  Emp ID: {userSession?.employeeId || "N/A"}
                </p>
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-[#005BAC] text-white">
                    {userSession?.role || "VIEWER"}
                  </span>
                  <span className="text-[10px] text-slate-300 font-medium">
                    {userSession?.department || "Electrical Store"}
                  </span>
                </div>
              </div>

              <div className="p-2 space-y-1 text-xs">
                {userSession?.role === "ADMIN" && (
                  <Link
                    href="/admin/approvals"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-100 font-semibold text-slate-800 transition-colors"
                  >
                    <User className="w-4 h-4 text-[#005BAC]" />
                    <span>Pending Approvals</span>
                  </Link>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-red-50 text-red-600 font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
