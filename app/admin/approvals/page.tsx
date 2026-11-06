"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { UserCheck, CheckCircle, XCircle, AlertCircle, Shield } from "lucide-react";

export default function PendingApprovalsPage() {
  const [session, setSession] = useState<any>(null);
  const [pendingList, setPendingList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [selectedRole, setSelectedRole] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchApprovals() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        const res = await fetch("/api/admin/approvals");
        const data = await res.json();
        if (data.success) {
          setPendingList(data.data || []);
        } else {
          setError(data.error || "Failed to fetch pending approvals");
        }
      } catch (err: any) {
        setError(err.message || "Failed to load approvals");
      } finally {
        setLoading(false);
      }
    }
    fetchApprovals();
  }, []);

  const handleAction = async (id: string, action: "APPROVE" | "REJECT") => {
    setProcessingId(id);
    setError(null);
    setMessage(null);

    try {
      const role = selectedRole[id] || "VIEWER";
      const res = await fetch("/api/admin/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, role }),
      });

      const data = await res.json();
      if (data.success) {
        setMessage(data.message);
        setPendingList(pendingList.filter((item) => item.id !== id));
      } else {
        setError(data.error || "Action failed");
      }
    } catch (err: any) {
      setError(err.message || "Action failed");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-amber-600" />
            Pending Registration Approvals ({pendingList.length})
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review and grant employee access to the NML Electrical Inventory Management System.
          </p>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{message}</span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Employee Access Requests</span>
            <span className="text-[10px] text-amber-400 font-bold bg-amber-950 px-2 py-0.5 rounded">
              ADMIN REVIEW REQUIRED
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-700 font-semibold uppercase border-b border-slate-200">
                  <th className="p-3">Employee ID</th>
                  <th className="p-3">Full Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">Assign Role</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      Loading registration requests...
                    </td>
                  </tr>
                ) : pendingList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 italic">
                      No pending employee registration requests.
                    </td>
                  </tr>
                ) : (
                  pendingList.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-900">{p.employeeId}</td>
                      <td className="p-3 font-semibold text-slate-900">{p.name}</td>
                      <td className="p-3 text-slate-700">{p.email}</td>
                      <td className="p-3 text-slate-700">{p.department}</td>
                      <td className="p-3">
                        <select
                          value={selectedRole[p.id] || "VIEWER"}
                          onChange={(e) => setSelectedRole({ ...selectedRole, [p.id]: e.target.value })}
                          className="bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 font-semibold focus:ring-2 focus:ring-cyan-500"
                        >
                          <option value="VIEWER">VIEWER (Read Only)</option>
                          <option value="STORE_OPERATOR">STORE_OPERATOR (Stock IN/OUT)</option>
                          <option value="STORE_MANAGER">STORE_MANAGER (Full Inventory)</option>
                          <option value="ADMIN">ADMIN (System Administrator)</option>
                        </select>
                      </td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          disabled={processingId === p.id}
                          onClick={() => handleAction(p.id, "APPROVE")}
                          className="px-3 py-1.5 rounded text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-2xs inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Approve Access
                        </button>
                        <button
                          disabled={processingId === p.id}
                          onClick={() => handleAction(p.id, "REJECT")}
                          className="px-3 py-1.5 rounded text-xs font-bold text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-700 transition-colors inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
