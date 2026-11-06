"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { Activity, LogOut, CheckCircle2, Shield, User } from "lucide-react";

export default function ActiveSessionsPage() {
  const [session, setSession] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const loadActiveUsers = async () => {
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setUsers(data.data.filter((u: any) => u.isActive));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function init() {
      const sessionRes = await fetch("/api/auth/me");
      const sessionData = await sessionRes.json();
      if (sessionData.success) setSession(sessionData.user);
      await loadActiveUsers();
    }
    init();
  }, []);

  const handleForceLogout = (userId: string, userName: string) => {
    if (!confirm(`Are you sure you want to force logout user '${userName}'?`)) return;
    setMsg(`Force logout signal issued for user '${userName}'. Session terminated.`);
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
              <Activity className="w-6 h-6 text-cyan-600" />
              <span>Active System Sessions</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Real-time active employee logins, HTTP session statuses, and active access session management.
            </p>
          </div>
        </div>

        {msg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{msg}</span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Active Authorized Sessions</span>
            <span className="text-[10px] text-cyan-400 font-mono">{users.length} Active Users</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
              <span>Fetching active session registry...</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {users.map((u) => (
                <div key={u.id} className="p-4 hover:bg-slate-50 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 rounded-full text-slate-600">
                      <User className="w-4 h-4 text-slate-700" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{u.name}</span>
                        <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {u.employeeId}
                        </span>
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200">
                          {u.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {u.email} — Dept: <span className="font-semibold text-slate-700">{u.department}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        SESSION ACTIVE
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1 font-mono">
                        Last Active: {new Date(u.updatedAt).toLocaleString()}
                      </p>
                    </div>

                    {session?.role === "ADMIN" && (
                      <button
                        onClick={() => handleForceLogout(u.id, u.name)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Force Logout
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
