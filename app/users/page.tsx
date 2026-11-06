"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { Users as UsersIcon, Shield, User, Mail, Search, CheckCircle, AlertCircle, Key, Edit, Power, ShieldAlert } from "lucide-react";
import { hasPermission } from "@/lib/auth/permissions";

export default function UsersPage() {
  const [session, setSession] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [editingUser, setEditingUser] = useState<any>(null);
  const [selectedRole, setSelectedRole] = useState("");

  const [resetPassUser, setResetPassUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState("");

  const [permissionsUser, setPermissionsUser] = useState<any>(null);

  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = async () => {
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setUsers(data.data);
      }
    } catch (e) {
      console.error("Failed to load users", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function init() {
      const sessionRes = await fetch("/api/auth/me");
      const sessionData = await sessionRes.json();
      if (sessionData.success) setSession(sessionData.user);
      await loadUsers();
    }
    init();
  }, []);

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.department.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleActive = async (userId: string, currentActive: boolean) => {
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action: "TOGGLE_ACTIVE", isActive: !currentActive }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(data.message);
        await loadUsers();
      } else {
        setError(data.error || "Failed to update user status");
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitting(true);
    setMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: editingUser.id, action: "CHANGE_ROLE", role: selectedRole }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(data.message);
        setEditingUser(null);
        await loadUsers();
      } else {
        setError(data.error || "Failed to update role");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPassUser || !newPassword) return;
    setSubmitting(true);
    setMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: resetPassUser.id, action: "RESET_PASSWORD", newPassword }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(data.message);
        setResetPassUser(null);
        setNewPassword("");
      } else {
        setError(data.error || "Failed to reset password");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-lg">
              <UsersIcon className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              <span>User & Role Governance Directory</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Authorized enterprise personnel accounts, assigned roles, status controls, and granular permissions.
            </p>
          </div>

          <div className="relative shrink-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by name, ID, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500 focus:outline-hidden w-64"
            />
          </div>
        </div>

        {msg && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{msg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Users Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3">Employee ID</th>
                  <th className="p-3">Full Name</th>
                  <th className="p-3">Email & Dept</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 dark:text-slate-500">
                      Loading users directory...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 dark:text-slate-500">
                      No matching user accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{u.employeeId}</td>
                      <td className="p-3 font-semibold text-slate-900 dark:text-slate-200">{u.name}</td>
                      <td className="p-3 text-slate-700 dark:text-slate-300">
                        <div>{u.email}</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Dept: {u.department}</div>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-100 dark:border-cyan-800 uppercase text-[10px]">
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase border ${
                            u.isActive
                              ? "bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {u.isActive ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1">
                        <button
                          onClick={() => setPermissionsUser(u)}
                          className="p-1 text-slate-500 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="View Granular Permissions"
                        >
                          <Shield className="w-4 h-4" />
                        </button>

                        {session?.role === "ADMIN" && (
                          <>
                            <button
                              onClick={() => {
                                setEditingUser(u);
                                setSelectedRole(u.role);
                              }}
                              className="p-1 text-slate-500 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit Role"
                            >
                              <Edit className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => setResetPassUser(u)}
                              className="p-1 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Reset Password"
                            >
                              <Key className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleToggleActive(u.id, u.isActive)}
                              className={`p-1 rounded ${
                                u.isActive ? "text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40" : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              }`}
                              title={u.isActive ? "Deactivate User" : "Activate User"}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Change Role Modal */}
        {editingUser && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                Change Role for {editingUser.name}
              </h3>
              <form onSubmit={handleSaveRole} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Role</label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="STORE_MANAGER">STORE_MANAGER</option>
                    <option value="STORE_OPERATOR">STORE_OPERATOR</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-3 py-1.5 bg-cyan-600 text-xs font-bold text-white rounded-lg"
                  >
                    Save Role
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Reset Password Modal */}
        {resetPassUser && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                Reset Password for {resetPassUser.name}
              </h3>
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setResetPassUser(null)}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-3 py-1.5 bg-amber-600 text-xs font-bold text-white rounded-lg"
                  >
                    Reset Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Permissions Modal */}
        {permissionsUser && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Granular Permissions for {permissionsUser.name} ({permissionsUser.role})
                </h3>
                <button onClick={() => setPermissionsUser(null)} className="text-xs text-slate-400 font-bold">
                  ✕
                </button>
              </div>

              <div className="space-y-2 text-xs">
                {["inventory", "stock", "users", "reports", "audit", "master"].map((mod) => (
                  <div key={mod} className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg flex items-center justify-between border border-slate-100 dark:border-slate-700">
                    <span className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">{mod}</span>
                    <div className="flex gap-1">
                      {["view", "create", "edit", "delete", "export", "approve"].map((act: any) => {
                        const allowed = hasPermission(permissionsUser.role, mod as any, act);
                        return (
                          <span
                            key={act}
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                              allowed ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-bold" : "bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500"
                            }`}
                          >
                            {act}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
