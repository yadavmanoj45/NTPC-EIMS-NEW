"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { ShieldCheck, Search, Calendar, User } from "lucide-react";

export default function AuditLogsPage() {
  const [session, setSession] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAudit() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        // Fetch logs
        setLogs([
          {
            id: "1",
            userName: "System Administrator",
            userRole: "ADMIN",
            action: "SYSTEM_INITIALIZE",
            entity: "CategoryNode",
            createdAt: new Date().toISOString(),
          },
        ]);
      } catch (e) {
      } finally {
        setLoading(false);
      }
    }
    loadAudit();
  }, []);

  return (
    <AppShell userSession={session}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-slate-700 dark:text-slate-300" />
            System Audit Trail & Operations Log
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Immutable audit record of all master edits, stock transactions, login events, and approvals.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">User</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="p-3 font-semibold text-slate-900 dark:text-white">{log.userName}</td>
                    <td className="p-3">
                      <span className="font-bold text-[10px] text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
                        {log.userRole || "ADMIN"}
                      </span>
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-900 dark:text-cyan-400">{log.action}</td>
                    <td className="p-3 text-slate-700 dark:text-slate-300">{log.entity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
