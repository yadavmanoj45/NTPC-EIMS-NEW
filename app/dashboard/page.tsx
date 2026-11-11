"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import MotionCard from "@/components/ui/MotionCard";
import { useCountUp } from "@/lib/hooks/useCountUp";
import SystemStatusIndicator from "@/components/ui/SystemStatusIndicator";
import { SkeletonKpiCards } from "@/components/ui/SkeletonLoaders";
import {
  LayoutDashboard,
  Package,
  AlertTriangle,
  XCircle,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  UserCheck,
  TrendingUp,
  PieChart as PieChartIcon,
  BarChart3,
  ArrowRight,
  RefreshCw,
  Layers,
  QrCode,
  PackagePlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function formatTransactionDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const COLORS = [
  "#0891b2", // Cyan
  "#2563eb", // Blue
  "#059669", // Emerald
  "#7c3aed", // Violet
  "#d97706", // Amber
  "#db2777", // Pink
  "#4f46e5", // Indigo
  "#0284c7", // Sky blue
];

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalItems: 0,
    totalQuantity: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    stockInToday: 0,
    stockOutToday: 0,
    totalTransactions: 0,
    pendingApprovals: 0,
  });

  // Animated Count-Up Values for KPI cards
  const displayTotalItems = useCountUp(stats.totalItems, 700);
  const displayTotalQuantity = useCountUp(stats.totalQuantity, 700);
  const displayLowStock = useCountUp(stats.lowStockCount, 700);
  const displayOutOfStock = useCountUp(stats.outOfStockCount, 700);
  const displayStockInToday = useCountUp(stats.stockInToday, 700);
  const displayStockOutToday = useCountUp(stats.stockOutToday, 700);
  const displayTotalTransactions = useCountUp(stats.totalTransactions, 700);
  const displayPendingApprovals = useCountUp(stats.pendingApprovals, 700);

  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [mandatoryMaterialData, setMandatoryMaterialData] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const sessionRes = await fetch("/api/auth/me");
      const sessionData = await sessionRes.json();
      if (sessionData.success) {
        setSession(sessionData.user);
      } else {
        router.push("/login");
        return;
      }

      const statsRes = await fetch("/api/dashboard/stats");
      if (statsRes.status === 401) {
        router.push("/login");
        return;
      }
      const statsData = await statsRes.json();

      if (statsData.success) {
        setStats(statsData.stats);
        setCategoryData(statsData.categoryData || []);
        setMandatoryMaterialData(statsData.mandatoryMaterialData || []);
        setRecentTransactions(statsData.recentTransactions || []);
      } else {
        setError(statsData.error?.message || "Failed to load dashboard statistics.");
      }
    } catch (err: any) {
      console.error("Dashboard data load error", err);
      setError(err.message || "An unexpected error occurred while loading dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Compute Category Percentages for visual legend labels
  const totalCategoryItemsCount = categoryData.reduce((sum, item) => sum + item.value, 0);

  return (
    <AppShell userSession={session}>
      <div className="space-y-6 relative animate-page-enter">
        {/* Ambient Radial Lighting Backdrop */}
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-3/4 h-64 scada-ambient-glow pointer-events-none rounded-full blur-2xl z-0" />

        {/* Page Header with SCADA System Status & Actions */}
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs animate-page-enter stagger-1">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight scada-heading-reveal">
                <LayoutDashboard className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
                Electrical IMS Operations Dashboard
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Real-time electrical material stock balances, category distribution, and mandatory material analytics.
            </p>
            <div className="mt-2.5">
              <SystemStatusIndicator compact={false} showTimestamp={true} />
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={loadDashboardData}
              className="p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-md transition-colors shadow-2xs scada-btn-press cursor-pointer group"
              title="Refresh Dashboard Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-cyan-600" : "scada-icon-rotate"}`} />
            </button>
            <Link
              href="/inventory/add"
              className="px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
            >
              <PackagePlus className="w-4 h-4 text-cyan-600 scada-icon-up" /> Add Material
            </Link>
            <Link
              href="/stock-in"
              className="px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
            >
              <ArrowDownLeft className="w-4 h-4 scada-icon-up" /> Stock IN
            </Link>
            <Link
              href="/stock-out"
              className="px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
            >
              <ArrowUpRight className="w-4 h-4 scada-icon-down" /> Stock OUT
            </Link>
          </div>
        </div>

        {error && (
          <div className="relative z-10 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center gap-2 scada-shake-error">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Primary KPI Cards Grid with MotionCard 3D Tilt & Icon Parallax */}
        <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-4 animate-page-enter stagger-2">
          <MotionCard maxTilt={3} scale={1.01} className="bg-white dark:bg-slate-900 p-4 rounded-xl border-slate-200 dark:border-slate-800 shadow-2xs hover:border-cyan-400 dark:hover:border-cyan-500 transition-all space-y-2 scada-energy-border">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">
              <span>Total Materials</span>
              <div data-parallax-layer="2" className="p-1.5 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 rounded-md transition-transform">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">{displayTotalItems}</div>
            <div className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>● INVENTORY ACTIVE</span>
            </div>
          </MotionCard>

          <MotionCard maxTilt={3} scale={1.01} className="bg-white dark:bg-slate-900 p-4 rounded-xl border-slate-200 dark:border-slate-800 shadow-2xs hover:border-blue-400 dark:hover:border-blue-500 transition-all space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">
              <span>Total Stock Balance</span>
              <div data-parallax-layer="2" className="p-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-md transition-transform">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">{displayTotalQuantity}</div>
            <div className="flex items-center gap-1 text-[10px] font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              <span>● ALL STORES UNITS</span>
            </div>
          </MotionCard>

          <Link href="/inventory/low-stock" className="block group/link cursor-pointer" title="Click to view all low stock items (1-9 quantity)">
            <MotionCard maxTilt={3} scale={1.01} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-amber-400 dark:hover:border-amber-500 hover:shadow-md transition-all space-y-2 group-hover/link:ring-2 group-hover/link:ring-amber-400/50">
              <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-semibold uppercase">
                <span className="flex items-center gap-1 group-hover/link:text-amber-600">
                  Low Stock Items
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover/link:opacity-100 transition-opacity" />
                </span>
                <div data-parallax-layer="2" className="p-1.5 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-md transition-transform group-hover/link:scale-110">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">{displayLowStock}</div>
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
                {stats.lowStockCount > 0 ? (
                  <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-soft-amber-pulse" />
                    ⚠ MONITOR REQUIRED
                  </span>
                ) : (
                  <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    ● STOCK BALANCED
                  </span>
                )}
                <span className="text-[10px] font-semibold text-amber-600/80 group-hover/link:text-amber-600 underline">
                  View List &rarr;
                </span>
              </div>
            </MotionCard>
          </Link>

          <MotionCard maxTilt={3} scale={1.01} className="bg-white dark:bg-slate-900 p-4 rounded-xl border-slate-200 dark:border-slate-800 shadow-2xs hover:border-red-400 dark:hover:border-red-500 transition-all space-y-2">
            <div className="flex items-center justify-between text-xs text-red-700 dark:text-red-400 font-semibold uppercase">
              <span>Out of Stock</span>
              <div data-parallax-layer="2" className="p-1.5 bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-md transition-transform">
                <XCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-red-600 dark:text-red-400 font-mono">{displayOutOfStock}</div>
            <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider">
              {stats.outOfStockCount > 0 ? (
                <span className="text-red-600 dark:text-red-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  ● REORDER REQUIRED
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  ● ALL ITEMS AVAILABLE
                </span>
              )}
            </div>
          </MotionCard>
        </div>

        {/* Secondary KPI Cards */}
        <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-4 animate-page-enter stagger-3">
          <MotionCard maxTilt={2} scale={1.01} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Stock IN Today</span>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1.5">
              <ArrowDownLeft data-parallax-layer="2" className="w-4 h-4 scada-icon-up" /> {displayStockInToday} Receipts
            </div>
          </MotionCard>

          <MotionCard maxTilt={2} scale={1.01} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Stock OUT Today</span>
            <div className="text-xl font-bold text-amber-600 dark:text-amber-400 font-mono flex items-center gap-1.5">
              <ArrowUpRight data-parallax-layer="2" className="w-4 h-4 scada-icon-down" /> {displayStockOutToday} Issues
            </div>
          </MotionCard>

          <MotionCard maxTilt={2} scale={1.01} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Total Transactions</span>
            <div className="text-xl font-bold text-cyan-600 dark:text-cyan-400 font-mono flex items-center gap-1.5">
              <History data-parallax-layer="2" className="w-4 h-4 scada-icon-right" /> {displayTotalTransactions} Logs
            </div>
          </MotionCard>

          <MotionCard maxTilt={2} scale={1.01} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Pending Approvals</span>
            <div className="text-xl font-bold text-purple-600 dark:text-purple-400 font-mono flex items-center gap-1.5">
              <UserCheck data-parallax-layer="2" className="w-4 h-4 scada-icon-up" /> {displayPendingApprovals} Users
            </div>
          </MotionCard>
        </div>

        {/* Main Analytics Grid: Doughnut Distribution with Labels + Mandatory Materials Bar Graph */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6 animate-page-enter stagger-4">
          {/* Category Distribution Chart with Explicit Visual Legend Labels */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Category Inventory Distribution
              </h2>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                {totalCategoryItemsCount} Total Entries
              </span>
            </div>

            {categoryData.length > 0 ? (
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                {/* Doughnut Chart */}
                <div className="w-full md:w-1/2 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        wrapperStyle={{ outline: "none" }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0];
                            const val = Number(data.value || 0);
                            const pct = totalCategoryItemsCount > 0 ? Math.round((val / totalCategoryItemsCount) * 100) : 0;
                            const fill = data.payload?.fill || (typeof data.color === "string" ? data.color : "#0284c7");
                            return (
                              <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-2.5 rounded-lg text-xs shadow-lg border border-slate-200 dark:border-slate-700 min-w-[150px]">
                                <div className="flex items-center gap-2 mb-1.5 font-bold">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                    style={{ backgroundColor: fill }}
                                  />
                                  <span className="truncate text-slate-900 dark:text-white">{data.name}</span>
                                </div>
                                <div className="flex items-center justify-between font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold text-cyan-600 dark:text-cyan-400">{val} items</span>
                                  <span className="text-slate-500 dark:text-slate-400 font-normal">({pct}%)</span>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Explicit Category Legend Labels */}
                <div className="w-full md:w-1/2 space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                  {categoryData.map((item, idx) => {
                    const pct = totalCategoryItemsCount > 0 ? Math.round((item.value / totalCategoryItemsCount) * 100) : 0;
                    const badgeColor = COLORS[idx % COLORS.length];

                    return (
                      <div
                        key={item.name}
                        className="flex items-center justify-between text-xs p-1.5 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors border border-transparent hover:border-slate-100 dark:hover:border-slate-800"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: badgeColor }}
                          />
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate" title={item.name}>
                            {item.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono font-bold text-slate-700 dark:text-slate-300 flex-shrink-0">
                          <span>{item.value}</span>
                          <span className="text-[10px] text-slate-400 font-normal">({pct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 italic">
                No inventory categories recorded yet.
              </div>
            )}
          </div>

          {/* Bar Graph of Mandatory Electrical Materials Stock Levels */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Mandatory Electrical Materials Stock
              </h2>
              <Link href="/inventory" className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline">
                View All Materials
              </Link>
            </div>

            {mandatoryMaterialData.length > 0 ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={mandatoryMaterialData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.3} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                    <Tooltip
                      wrapperStyle={{ outline: "none" }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-2.5 rounded-lg text-xs shadow-lg space-y-1 border border-slate-200 dark:border-slate-700 min-w-[160px]">
                              <p className="font-bold text-cyan-700 dark:text-cyan-400">{data.fullName}</p>
                              <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                                Item Code: <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">{data.itemCode}</span>
                              </p>
                              <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                                Category: <span className="font-medium text-slate-800 dark:text-slate-100">{data.category}</span>
                              </p>
                              <p className="text-emerald-600 dark:text-emerald-400 font-bold text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                                Current Stock: {data.quantity} {data.unit}
                              </p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="quantity" radius={[4, 4, 0, 0]} maxBarSize={40}>
                      {mandatoryMaterialData.map((entry, index) => (
                        <Cell key={`bar-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 italic">
                No mandatory materials stock recorded yet.
              </div>
            )}
          </div>
        </div>

        {/* Attention Required Operational Panel */}
        {(stats.lowStockCount > 0 || stats.outOfStockCount > 0 || stats.pendingApprovals > 0) && (
          <div className="relative z-10 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-xl p-5 space-y-3 animate-page-enter">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
              <h2 className="text-xs font-extrabold text-amber-800 dark:text-amber-300 uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-soft-amber-pulse" />
                Attention Required — Operational Action Items
              </h2>
              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-widest bg-amber-500/20 px-2 py-0.5 rounded">
                Action Required
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {stats.outOfStockCount > 0 && (
                <Link
                  href="/inventory?status=OUT_OF_STOCK"
                  className="p-3 bg-white/80 dark:bg-slate-900/80 border border-red-200 dark:border-red-900 rounded-lg hover:border-red-400 transition-all flex items-center justify-between group scada-btn-press"
                >
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-red-600 dark:text-red-400 uppercase block">Out of Stock Items</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white font-mono">{stats.outOfStockCount} Materials</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-red-500 scada-icon-right" />
                </Link>
              )}

              {stats.lowStockCount > 0 && (
                <Link
                  href="/inventory?status=LOW_STOCK"
                  className="p-3 bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-900 rounded-lg hover:border-amber-400 transition-all flex items-center justify-between group scada-btn-press"
                >
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase block">Low Stock Threshold</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white font-mono">{stats.lowStockCount} Materials</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-500 scada-icon-right" />
                </Link>
              )}

              {stats.pendingApprovals > 0 && (
                <Link
                  href="/admin/approvals"
                  className="p-3 bg-white/80 dark:bg-slate-900/80 border border-purple-200 dark:border-purple-900 rounded-lg hover:border-purple-400 transition-all flex items-center justify-between group scada-btn-press"
                >
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase block">User Approvals Pending</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white font-mono">{stats.pendingApprovals} Registration Requests</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-purple-500 scada-icon-right" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Low Stock Materials Operational Table */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Low Stock & Out of Stock Alert Materials
            </h2>
            <Link href="/inventory?status=LOW_STOCK" className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline">
              Filter Low Stock
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 font-semibold uppercase border-b border-slate-200 dark:border-slate-800">
                  <th className="p-2.5">Item Code</th>
                  <th className="p-2.5">Reg. Sr. No.</th>
                  <th className="p-2.5">Material Name</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Location</th>
                  <th className="p-2.5">Current Stock</th>
                  <th className="p-2.5">Min Stock</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {mandatoryMaterialData.filter((m: any) => m.quantity <= (m.minimumStock || 10)).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400 dark:text-slate-500 italic">
                      All electrical materials maintain optimal stock levels.
                    </td>
                  </tr>
                ) : (
                  mandatoryMaterialData
                    .filter((m: any) => m.quantity <= (m.minimumStock || 10))
                    .map((m: any) => {
                      const isOutOfStock = m.quantity <= 0;
                      const isCritical = m.quantity <= (m.minimumStock || 5) / 2;
                      return (
                        <tr key={m.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                          <td className="p-2.5 font-mono font-bold text-slate-900 dark:text-slate-100">{m.itemCode || "NML-ELE-ITEM"}</td>
                          <td className="p-2.5 font-mono text-amber-600 dark:text-amber-400 font-semibold">
                            {m.materialRegisterSerialNo || <span className="text-amber-500/70 text-[10px] font-normal italic">Missing</span>}
                          </td>
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-slate-100">{m.fullName || m.name}</td>
                          <td className="p-2.5 text-slate-700 dark:text-slate-300">{m.category || "Electrical"}</td>
                          <td className="p-2.5 text-slate-700 dark:text-slate-300">Pagar Substation</td>
                          <td className="p-2.5 font-bold text-slate-900 dark:text-slate-100">{m.quantity} {m.unit || "PCS"}</td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400 font-mono">{m.minimumStock || 5}</td>
                          <td className="p-2.5">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${
                                isOutOfStock
                                  ? "bg-red-50 dark:bg-red-950/80 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900"
                                  : isCritical
                                  ? "bg-red-50 dark:bg-red-950/80 text-red-600 dark:text-red-300 border-red-100 dark:border-red-900"
                                  : "bg-amber-50 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900"
                              }`}
                            >
                              {isOutOfStock ? "Out of Stock" : isCritical ? "Critical" : "Low Stock"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Stock Movement Transactions Table */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Recent Stock Movement Transactions
            </h2>
            <Link href="/transactions" className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1">
              <span>View Full Ledger</span> <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 font-semibold uppercase border-b border-slate-200 dark:border-slate-800">
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Material</th>
                  <th className="p-2.5">Quantity</th>
                  <th className="p-2.5">Stock Balance</th>
                  <th className="p-2.5">Issued To / Ref</th>
                  <th className="p-2.5">Operator</th>
                  <th className="p-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500 dark:text-slate-400">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
                        <span>Loading recent stock movements...</span>
                      </div>
                    </td>
                  </tr>
                ) : recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500 dark:text-slate-400 italic">
                      No stock movement transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx) => {
                    const prevStock = tx.previousStock ?? tx.balanceBefore ?? 0;
                    const newStock = tx.newStock ?? tx.balanceAfter ?? 0;
                    const refOrIssued = tx.issuedTo || tx.reference || tx.referenceNumber || "—";
                    const operatorName = tx.operator?.name || tx.operator?.id || tx.createdBy || "—";
                    const formattedDate = formatTransactionDate(tx.timestamp || tx.createdAt);

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                        <td className="p-2.5">
                          <span
                            className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                              tx.transactionType === "IN" ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300" : "bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300"
                            }`}
                          >
                            {tx.transactionType}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">[{tx.item?.itemCode}]</span>
                            {tx.item?.materialRegisterSerialNo && (
                              <span className="font-mono text-[10px] text-amber-600 dark:text-amber-400 font-semibold bg-amber-500/10 px-1 py-0.5 rounded border border-amber-500/20">
                                Reg: {tx.item.materialRegisterSerialNo}
                              </span>
                            )}
                          </div>
                          <span className="text-slate-800 dark:text-slate-200 font-medium block mt-0.5">{tx.item?.itemName}</span>
                        </td>
                        <td className="p-2.5 font-bold text-slate-900 dark:text-slate-100">{tx.quantity}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400 font-mono">
                          {prevStock} → <span className="font-bold text-slate-900 dark:text-slate-100">{newStock}</span>
                        </td>
                        <td className="p-2.5 text-slate-700 dark:text-slate-300">{refOrIssued}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400">{operatorName}</td>
                        <td className="p-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">{formattedDate}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
