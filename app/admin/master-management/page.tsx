"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { Database, Plus, CheckCircle, AlertCircle, Layers, Sliders, ToggleLeft, ToggleRight } from "lucide-react";

export default function AdminMasterManagementPage() {
  const [session, setSession] = useState<any>(null);
  const [tree, setTree] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<"NODES" | "SPECS">("NODES");

  // Form states
  const [newNodeName, setNewNodeName] = useState("");
  const [parentId, setParentId] = useState("");
  const [nodeLevel, setNodeLevel] = useState("1");

  const [selectedNodeId, setSelectedNodeId] = useState("");
  const [newSpecName, setNewSpecName] = useState("");
  const [newSpecLabel, setNewSpecLabel] = useState("");

  const [selectedSpecDefId, setSelectedSpecDefId] = useState("");
  const [newOptionValue, setNewOptionValue] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTree = async () => {
    try {
      const res = await fetch("/api/master/tree?full=true");
      const data = await res.json();
      if (data.success) {
        setTree(data.data || []);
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
      loadTree();
    }
    init();
  }, []);

  const handleCreateNode = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CREATE_NODE",
          name: newNodeName,
          parentId: parentId || null,
          level: parseInt(nodeLevel, 10),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(`Created category node '${data.data.name}'!`);
        setNewNodeName("");
        loadTree();
      } else {
        setError(data.error || "Failed to create node");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleNode = async (nodeId: string) => {
    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "TOGGLE_NODE",
          nodeId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        loadTree();
      }
    } catch (e) {}
  };

  const handleCreateSpecDef = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CREATE_SPEC_DEF",
          nodeId: selectedNodeId,
          specName: newSpecName,
          label: newSpecLabel || newSpecName,
          dataType: "SELECT",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(`Created specification definition '${data.data.name}'!`);
        setNewSpecName("");
        setNewSpecLabel("");
        loadTree();
      } else {
        setError(data.error || "Failed to create spec");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateOption = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CREATE_SPEC_OPTION",
          specDefId: selectedSpecDefId,
          optionValue: newOptionValue,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(`Added specification option '${data.data.value}'!`);
        setNewOptionValue("");
        loadTree();
      } else {
        setError(data.error || "Failed to add option");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Collect all spec defs across tree for option dropdown
  const allSpecDefs: any[] = [];
  tree.forEach((n) => {
    if (n.specifications) {
      n.specifications.forEach((s: any) => {
        allSpecDefs.push({ ...s, nodeName: n.name });
      });
    }
  });

  return (
    <AppShell userSession={session}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-6 h-6 text-amber-600" />
            Admin Master Data & Tree Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage dynamic classification category nodes, branch dynamic specifications, and master option values.
          </p>
        </div>

        {msg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{msg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 gap-2">
          <button
            onClick={() => setActiveTab("NODES")}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors ${
              activeTab === "NODES" ? "border-amber-600 text-amber-700" : "border-transparent text-slate-500"
            }`}
          >
            Category Nodes Management
          </button>
          <button
            onClick={() => setActiveTab("SPECS")}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors ${
              activeTab === "SPECS" ? "border-amber-600 text-amber-700" : "border-transparent text-slate-500"
            }`}
          >
            Specification Definitions & Options
          </button>
        </div>

        {activeTab === "NODES" ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create Node Form */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                Add Classification Node
              </h2>
              <form onSubmit={handleCreateNode} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Node Name *</label>
                  <input
                    type="text"
                    required
                    value={newNodeName}
                    onChange={(e) => setNewNodeName(e.target.value)}
                    placeholder="e.g. 66 KV or Special Gland"
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Parent Node</label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">None (Top Level Category)</option>
                    {tree.map((n) => (
                      <option key={n.id} value={n.id}>
                        {"— ".repeat(n.level)} [{n.level}] {n.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Level (0..5)</label>
                  <select
                    value={nodeLevel}
                    onChange={(e) => setNodeLevel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="0">0 (Top Category)</option>
                    <option value="1">1 (Category 1)</option>
                    <option value="2">2 (Category 2)</option>
                    <option value="3">3 (Category 3)</option>
                    <option value="4">4 (Category 4)</option>
                    <option value="5">5 (Category 5)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2 rounded-md transition-colors shadow-2xs"
                >
                  Create Node
                </button>
              </form>
            </div>

            {/* Tree View Table */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider">Classification Master Nodes</span>
                <span className="text-[10px] text-slate-400">{tree.length} Nodes Configured</span>
              </div>

              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {tree.map((node) => (
                  <div key={node.id} className="p-3 hover:bg-slate-50 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                        L{node.level}
                      </span>
                      <span className={`font-semibold ${node.level === 0 ? "text-slate-900 font-bold" : "text-slate-700"}`}>
                        {"— ".repeat(node.level)} {node.name}
                      </span>
                    </div>

                    <button
                      onClick={() => handleToggleNode(node.id)}
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded ${
                        node.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {node.isActive ? "ACTIVE" : "INACTIVE"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Create Spec Definition */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                Add Specification Definition to Branch Node
              </h2>
              <form onSubmit={handleCreateSpecDef} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Target Classification Node *</label>
                  <select
                    value={selectedNodeId}
                    onChange={(e) => setSelectedNodeId(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Choose Branch Node --</option>
                    {tree.map((n) => (
                      <option key={n.id} value={n.id}>
                        {"— ".repeat(n.level)} [{n.level}] {n.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Specification Name (Code) *</label>
                  <input
                    type="text"
                    required
                    value={newSpecName}
                    onChange={(e) => setNewSpecName(e.target.value)}
                    placeholder="e.g. No of Core or Size or Rating"
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Display Label</label>
                  <input
                    type="text"
                    value={newSpecLabel}
                    onChange={(e) => setNewSpecLabel(e.target.value)}
                    placeholder="e.g. No of Core"
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs py-2 rounded-md transition-colors shadow-2xs"
                >
                  Create Specification Definition
                </button>
              </form>
            </div>

            {/* Add Option Value */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                Add Specification Option Value
              </h2>
              <form onSubmit={handleCreateOption} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Target Specification *</label>
                  <select
                    value={selectedSpecDefId}
                    onChange={(e) => setSelectedSpecDefId(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Choose Specification Definition --</option>
                    {allSpecDefs.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.nodeName}] — {s.label} ({s.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">Option Value *</label>
                  <input
                    type="text"
                    required
                    value={newOptionValue}
                    onChange={(e) => setNewOptionValue(e.target.value)}
                    placeholder="e.g. 3 Core or 185 sq mm or 16A"
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs py-2 rounded-md transition-colors shadow-2xs"
                >
                  Add Option Value
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
