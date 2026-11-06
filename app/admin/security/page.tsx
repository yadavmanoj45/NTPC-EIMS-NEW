"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { ShieldCheck, Lock, Key, Users, CheckCircle, AlertTriangle, FileText, Activity } from "lucide-react";

export default function SecurityPanelPage() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        const statsRes = await fetch("/api/admin/dashboard-stats");
        const statsData = await statsRes.json();
        if (statsData.success) setStats(statsData.stats);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        <div className="bg-slate-900 text-white p-6 rounded-xl border border-slate-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-cyan-400" />
              <h1 className="text-xl font-bold">NML Electric IMS — Security Governance Panel</h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Industrial Security Overview, Authentication Standards, Password Policy, and Role Access Enforcement
            </p>
          </div>
        </div>

        {/* Security Matrix Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-700">
                <Lock className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Healthy
              </span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Authentication & Cookies</h3>
              <p className="text-xs text-slate-500 mt-1">
                JWT tokens stored in HTTP-Only, SameSite strict cookies. Protected against XSS.
              </p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-700">
                <Key className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Healthy
              </span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Password Encryption</h3>
              <p className="text-xs text-slate-500 mt-1">
                Bcrypt password hashing with cryptographic salt rounds. No plaintext passwords stored.
              </p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-700">
                <Users className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Healthy
              </span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Role-Based Granular RBAC</h3>
              <p className="text-xs text-slate-500 mt-1">
                Strict module level permissions (`view`, `create`, `edit`, `delete`, `export`, `approve`).
              </p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-700">
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Active
              </span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">System Audit Trail</h3>
              <p className="text-xs text-slate-500 mt-1">
                Every critical database write, stock movement, user creation, and status change is logged.
              </p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 bg-amber-50 rounded-lg text-amber-700">
                <Activity className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                Attention Required
              </span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">User Registrations Queue</h3>
              <p className="text-xs text-slate-500 mt-1">
                {stats?.pendingApprovalsCount || 0} pending account registrations awaiting admin review.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
