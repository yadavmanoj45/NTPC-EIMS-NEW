"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/components/branding/Logo";
import {
  LayoutDashboard,
  Package,
  PackagePlus,
  Grid,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  QrCode,
  Printer,
  FileBarChart,
  Users,
  UserCheck,
  Database,
  ShieldCheck,
  Shield,
  Activity,
  LogOut,
  ChevronDown,
  ChevronRight,
  X,
  FileText,
  ArrowRightLeft,
  CheckSquare,
  Undo2,
  FileSpreadsheet,
} from "lucide-react";

interface SidebarProps {
  userRole?: string;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  theme?: "light" | "dark";
}

export default function Sidebar({ userRole = "VIEWER", isOpenMobile, onCloseMobile, theme = "light" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [inventoryOpen, setInventoryOpen] = useState(true);
  const [stockOpen, setStockOpen] = useState(true);
  const [adminOpen, setAdminOpen] = useState(true);
  const [systemOpen, setSystemOpen] = useState(true);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch (e) {
      console.error("Logout failed", e);
    }
  };

  const navItemClass = (active: boolean) =>
    `group relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 scada-active-indicator scada-btn-press ${
      active
        ? "bg-cyan-500/15 dark:bg-cyan-600/25 text-cyan-800 dark:text-cyan-200 font-bold border-l-4 border-cyan-600 dark:border-cyan-400 pl-2.5 shadow-xs"
        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white border-l-4 border-transparent"
    }`;

  const subNavItemClass = (active: boolean) =>
    `group relative flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-200 scada-active-indicator scada-btn-press ${
      active
        ? "bg-cyan-500/15 dark:bg-cyan-600/20 text-cyan-800 dark:text-cyan-300 font-bold border-l-2 border-cyan-600 dark:border-cyan-400 pl-2.5 shadow-xs"
        : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-800 dark:hover:text-slate-200 border-l-2 border-transparent"
    }`;

  const isAdmin = userRole === "ADMIN";

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/70 z-40 lg:hidden backdrop-blur-xs"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col border-r border-slate-200 dark:border-slate-800 transition-colors duration-200 lg:translate-x-0 ${
          isOpenMobile ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Top Header Logo */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
          <Logo variant={theme === "light" ? "light" : "dark"} />
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden text-slate-400 hover:text-slate-900 dark:hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Scrollable Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-2 custom-scrollbar">
          {/* DASHBOARD */}
          <div>
            <span className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Dashboard</span>
            <div className="mt-1">
              <Link href="/dashboard" className={navItemClass(pathname === "/dashboard")}>
                <LayoutDashboard className="w-4 h-4 text-cyan-600 dark:text-cyan-400 scada-icon-right" />
                <span>Main Dashboard</span>
              </Link>
            </div>
          </div>

          {/* INVENTORY GROUP */}
          <div>
            <button
              onClick={() => setInventoryOpen(!inventoryOpen)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-slate-800 dark:hover:text-slate-200"
            >
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Inventory</span>
              </div>
              {inventoryOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {inventoryOpen && (
              <div className="pl-6 space-y-1 mt-1 border-l border-slate-200 dark:border-slate-800 ml-3">
                <Link href="/inventory" className={subNavItemClass(pathname === "/inventory")}>
                  <span>All Inventory</span>
                </Link>

                {userRole !== "VIEWER" && (
                  <Link href="/inventory/add" className={subNavItemClass(pathname === "/inventory/add")}>
                    <PackagePlus className="w-3.5 h-3.5" />
                    <span>Add Inventory</span>
                  </Link>
                )}

                <Link href="/inventory/categories" className={subNavItemClass(pathname === "/inventory/categories")}>
                  <Grid className="w-3.5 h-3.5" />
                  <span>Categories Tree</span>
                </Link>
              </div>
            )}
          </div>

          {/* STOCK OPERATIONS GROUP */}
          <div>
            <button
              onClick={() => setStockOpen(!stockOpen)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-slate-800 dark:hover:text-slate-200"
            >
              <div className="flex items-center gap-2">
                <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Stock</span>
              </div>
              {stockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {stockOpen && (
              <div className="pl-6 space-y-1 mt-1 border-l border-slate-200 dark:border-slate-800 ml-3">
                {userRole !== "VIEWER" && (
                  <>
                    <Link href="/stock-in" className={subNavItemClass(pathname === "/stock-in")}>
                      <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Stock IN</span>
                    </Link>

                    <Link href="/stock-in/import" className={subNavItemClass(pathname === "/stock-in/import")}>
                      <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>Smart Import (Seq)</span>
                    </Link>

                    <Link href="/stock-out" className={subNavItemClass(pathname === "/stock-out")}>
                      <ArrowUpRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Stock OUT</span>
                    </Link>
                  </>
                )}

                <Link href="/requests" className={subNavItemClass(pathname === "/requests")}>
                  <FileText className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>Material Requests</span>
                </Link>

                <Link href="/transfers" className={subNavItemClass(pathname === "/transfers")}>
                  <ArrowRightLeft className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Material Transfers</span>
                </Link>

                <Link href="/verifications" className={subNavItemClass(pathname === "/verifications")}>
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Physical Verification</span>
                </Link>

                <Link href="/returns" className={subNavItemClass(pathname === "/returns")}>
                  <Undo2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Material Returns</span>
                </Link>

                <Link href="/transactions" className={subNavItemClass(pathname === "/transactions")}>
                  <History className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
                  <span>Transactions</span>
                </Link>
              </div>
            )}
          </div>

          {/* QR & BARCODE GROUP */}
          <div>
            <span className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">QR & Barcode</span>
            <div className="space-y-1 mt-1">
              <Link href="/qr-scanner" className={navItemClass(pathname === "/qr-scanner")}>
                <QrCode className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>QR Scanner</span>
              </Link>
              <Link href="/generate-label" className={navItemClass(pathname === "/generate-label")}>
                <Printer className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>Generate Label</span>
              </Link>
            </div>
          </div>

          {/* REPORTS */}
          <div>
            <span className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Reports</span>
            <div className="mt-1">
              <Link href="/reports" className={navItemClass(pathname === "/reports")}>
                <FileBarChart className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Reports & CSV</span>
              </Link>
            </div>
          </div>

          {/* ADMINISTRATION */}
          {isAdmin && (
            <div>
              <button
                onClick={() => setAdminOpen(!adminOpen)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-slate-800 dark:hover:text-slate-200"
              >
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span>Administration</span>
                </div>
                {adminOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>

              {adminOpen && (
                <div className="pl-6 space-y-1 mt-1 border-l border-slate-200 dark:border-slate-800 ml-3">
                  <Link href="/admin/dashboard" className={subNavItemClass(pathname === "/admin/dashboard")}>
                    <Shield className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Admin Dashboard</span>
                  </Link>

                  <Link href="/users" className={subNavItemClass(pathname === "/users")}>
                    <Users className="w-3.5 h-3.5" />
                    <span>Users & Roles</span>
                  </Link>

                  <Link href="/admin/approvals" className={subNavItemClass(pathname === "/admin/approvals")}>
                    <UserCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>User Approvals</span>
                  </Link>

                  <Link href="/admin/master-management" className={subNavItemClass(pathname === "/admin/master-management")}>
                    <Database className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Master Data</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* SYSTEM */}
          <div>
            <button
              onClick={() => setSystemOpen(!systemOpen)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-slate-800 dark:hover:text-slate-200"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>System</span>
              </div>
              {systemOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {systemOpen && (
              <div className="pl-6 space-y-1 mt-1 border-l border-slate-200 dark:border-slate-800 ml-3">
                <Link href="/audit-logs" className={subNavItemClass(pathname === "/audit-logs")}>
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Audit Logs</span>
                </Link>

                {isAdmin && (
                  <>
                    <Link href="/admin/sessions" className={subNavItemClass(pathname === "/admin/sessions")}>
                      <Activity className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>Active Sessions</span>
                    </Link>

                    <Link href="/admin/security" className={subNavItemClass(pathname === "/admin/security")}>
                      <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Security Panel</span>
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Logout */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex-shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-700 dark:hover:text-red-300 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout System</span>
          </button>
        </div>
      </aside>
    </>
  );
}
