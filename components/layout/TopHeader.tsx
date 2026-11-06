"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import Image from "next/image";
import SystemStatusIndicator from "@/components/ui/SystemStatusIndicator";

interface TopHeaderProps {
  userSession?: {
    name: string;
    role: string;
    department: string;
    employeeId: string;
  } | null;
  onOpenMobileSidebar?: () => void;
  theme?: "light" | "dark";
}

export default function TopHeader({ userSession, onOpenMobileSidebar }: TopHeaderProps) {
  const pathname = usePathname();

  // Generate breadcrumb titles
  const getBreadcrumb = () => {
    if (!pathname) return ["CBCMP Substation"];
    if (pathname === "/dashboard") return ["CBCMP Substation", "Dashboard"];
    if (pathname === "/inventory") return ["CBCMP Substation", "Inventory", "All Inventory"];
    if (pathname === "/inventory/add") return ["CBCMP Substation", "Inventory", "Add Inventory"];
    if (pathname === "/inventory/categories") return ["CBCMP Substation", "Inventory", "Categories"];
    if (pathname.startsWith("/inventory/") && pathname.endsWith("/edit"))
      return ["CBCMP Substation", "Inventory", "Edit Item"];
    if (pathname.startsWith("/inventory/")) return ["CBCMP Substation", "Inventory", "Item Details"];
    if (pathname === "/stock-in") return ["CBCMP Substation", "Stock IN (Receive Stock)"];
    if (pathname === "/stock-out") return ["CBCMP Substation", "Stock OUT (Issue Stock)"];
    if (pathname === "/transactions") return ["CBCMP Substation", "Stock Transactions"];
    if (pathname === "/qr-scanner") return ["CBCMP Substation", "QR Scanner"];
    if (pathname === "/generate-label") return ["CBCMP Substation", "Generate Printable Label"];
    if (pathname === "/reports") return ["CBCMP Substation", "Reports & CSV Export"];
    if (pathname === "/users") return ["CBCMP Substation", "Users Management"];
    if (pathname === "/admin/approvals") return ["CBCMP Substation", "Pending Registration Approvals"];
    if (pathname === "/admin/master-management") return ["CBCMP Substation", "Admin Master Management"];
    if (pathname === "/audit-logs") return ["CBCMP Substation", "Audit Logs"];
    return ["CBCMP Substation", "Portal"];
  };

  const breadcrumbs = getBreadcrumb();

  return (
    <div className="h-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-10 shadow-2xs transition-colors">
      {/* Left: Mobile Toggle & Breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Toggle menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <div className="relative h-5 w-8 rounded bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
            <Image
              src="/nml-logo.png"
              alt="NML Logo"
              width={32}
              height={20}
              className="object-contain w-full h-full"
            />
          </div>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-slate-300 dark:text-slate-600">/</span>}
              <span className={idx === breadcrumbs.length - 1 ? "font-semibold text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}>
                {crumb}
              </span>
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Right: Real System Status Indicator */}
      <div className="hidden sm:flex items-center">
        <SystemStatusIndicator compact showTimestamp={false} />
      </div>
    </div>
  );
}
