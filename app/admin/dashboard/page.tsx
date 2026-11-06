"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import {
  Shield,
  Users,
  UserCheck,
  UserX,
  Clock,
  Activity,
  AlertTriangle,
  FileText,
  Lock,
  ArrowRight,
  Database,
  CheckCircle,
} from "lucide-react";
import Link from "next/link";

export default function AdminDashboardPage() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        const statsRes = await fetch("/api/admin/dashboard-stats");
        const statsData = await statsRes.json();
        if (statsData.success) {
          setData(statsData);
        } else {
          setError(statsData.error || "Failed to load admin statistics");
        }
      } catch (err: any) {
        setError(err.message || "Failed to connect to administrative server.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const stats = data?.stats || {
    totalUsers: 0,
    activeUsers: 0,
    inactiveUsers: 0,
    pendingApprovalsCount: 0,
    activeSessionsCount: 0,
    totalInventoryItems: 0,
    totalCategories: 0,
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 rounded-xl border border-slate-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-cyan-400" />
              <h1 className="text-xl font-bold">NML Electric IMS — System Administration Control</h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Enterprise Operations Security, User Role Governance, Audit Logging & Master Data Control
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Security System Active
            </span>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
            <span>Loading admin dashboard telemetry...</span>
          </div>
        ) : (
          <>
            {/* KPI Cards Row 1 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase tracking-wider">Total Users</span>
                  <Users className="w-5 h-5 text-slate-700" />
                </div>
                <div className="text-3xl font-extrabold text-slate-900">{stats.totalUsers}</div>
                <p className="text-[11px] text-slate-500">Registered system personnel</p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase tracking-wider">Active Users</span>
                  <UserCheck className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="text-3xl font-extrabold text-slate-900">{stats.activeUsers}</div>
                <p className="text-[11px] text-emerald-700 font-semibold">Authorized & Active Accounts</p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase tracking-wider">Pending Approvals</span>
                  <Clock className="w-5 h-5 text-amber-600" />
                </div>
                <div className="text-3xl font-extrabold text-amber-700">{stats.pendingApprovalsCount}</div>
                <p className="text-[11px] text-slate-500">Awaiting admin authorization</p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold uppercase tracking-wider">Active Sessions</span>
                  <Activity className="w-5 h-5 text-cyan-600" />
                </div>
                <div className="text-3xl font-extrabold text-slate-900">{stats.activeSessionsCount}</div>
                <p className="text-[11px] text-slate-500">Active server login tokens</p>
              </div>
            </div>

            {/* Quick Admin Navigation Modules Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Link
                href="/admin/approvals"
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-cyan-500 hover:shadow-md transition-all space-y-3 group"
              >
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-amber-50 rounded-lg text-amber-700 border border-amber-200">
                    <Clock className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {stats.pendingApprovalsCount} Pending
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">
                    User Approvals Queue
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Review registration requests, assign operational roles, approve or reject accounts.
                  </p>
                </div>
                <div className="pt-2 flex items-center text-xs font-bold text-cyan-600">
                  <span>Manage Approvals</span>
                  <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              <Link
                href="/users"
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-cyan-500 hover:shadow-md transition-all space-y-3 group"
              >
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-cyan-50 rounded-lg text-cyan-700 border border-cyan-200">
                    <Users className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                    {stats.totalUsers} Accounts
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">
                    User Management & Roles
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Manage system accounts, edit employee designations, reset passwords, or deactivate users.
                  </p>
                </div>
                <div className="pt-2 flex items-center text-xs font-bold text-cyan-600">
                  <span>User Directory</span>
                  <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              <Link
                href="/admin/master-management"
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-cyan-500 hover:shadow-md transition-all space-y-3 group"
              >
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-slate-100 rounded-lg text-slate-800 border border-slate-200">
                    <Database className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                    Master Setup
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">
                    Master Data Management
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Manage categories tree, storage locations, units, departments, manufacturers, and suppliers.
                  </p>
                </div>
                <div className="pt-2 flex items-center text-xs font-bold text-cyan-600">
                  <span>Master Setup</span>
                  <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            </div>

            {/* Audit Trail & Security Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Recent Audit Trail */}
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-2xs p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-cyan-600" />
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Recent Administrative Actions Audit
                    </h3>
                  </div>
                  <Link
                    href="/audit-logs"
                    className="text-xs font-bold text-cyan-600 hover:text-cyan-700 flex items-center gap-1"
                  >
                    <span>View All Audit Logs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {data?.recentAuditLogs && data.recentAuditLogs.length > 0 ? (
                    data.recentAuditLogs.map((log: any) => (
                      <div key={log.id} className="py-2.5 flex items-start justify-between text-xs gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{log.userName}</span>
                            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {log.userRole || "USER"}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-0.5 font-medium">
                            <span className="font-semibold text-slate-800">{log.action}</span> on{" "}
                            <span className="font-mono text-slate-700">{log.entity}</span>
                          </p>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 py-6 text-center">No recent administrative logs recorded.</p>
                  )}
                </div>
              </div>

              {/* Right Column: Security Status Overview */}
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-2xs p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Lock className="w-5 h-5 text-cyan-600" />
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                    Security System Status
                  </h3>
                </div>

                <div className="space-y-3">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-900">JWT HTTP-Only Cookies</span>
                    <span className="font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Healthy
                    </span>
                  </div>

                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-900">Bcrypt Password Hash</span>
                    <span className="font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Healthy
                    </span>
                  </div>

                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-900">Role-Based Granular Access</span>
                    <span className="font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Active
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <Link
                    href="/admin/security"
                    className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4 text-cyan-400" />
                    <span>Open Security Panel</span>
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
