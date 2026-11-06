"use client";

import React, { useState, useEffect, useMemo } from "react";
import AppShell from "@/components/layout/AppShell";
import {
  Grid,
  ChevronRight,
  ChevronDown,
  Plus,
  Edit2,
  Trash2,
  Folder,
  FolderOpen,
  Search,
  Maximize2,
  Minimize2,
  CheckCircle,
  AlertCircle,
  ShieldAlert,
  Layers,
  Archive,
  Power,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { sortAlphabetically } from "@/lib/utils/sortUtils";

export interface CategoryNode {
  id: string;
  name: string;
  parentId: string | null;
  level: number;
  isActive: boolean;
  specifications?: any[];
  children?: CategoryNode[];
}

export default function CategoryManagementPage() {
  const [session, setSession] = useState<any>(null);
  const [nodes, setNodes] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(new Set());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Form Modals / Action States
  const [modalMode, setModalMode] = useState<"ADD_TOP" | "ADD_CHILD" | "EDIT" | null>(null);
  const [nodeNameInput, setNodeNameInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadCategoryTree = async () => {
    try {
      const res = await fetch("/api/master/tree?full=true");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setNodes(data.data);
      }
    } catch (err) {
      console.error("Failed to load category tree", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function init() {
      const sessionRes = await fetch("/api/auth/me");
      const sessionData = await sessionRes.json();
      if (sessionData.success) setSession(sessionData.user);
      await loadCategoryTree();
    }
    init();
  }, []);

  // Build recursive tree map
  const treeMap = useMemo(() => {
    const nodeMap: { [id: string]: CategoryNode & { children: CategoryNode[] } } = {};
    nodes.forEach((n) => {
      nodeMap[n.id] = { ...n, children: [] };
    });

    const rootNodes: (CategoryNode & { children: CategoryNode[] })[] = [];
    nodes.forEach((n) => {
      if (n.parentId && nodeMap[n.parentId]) {
        nodeMap[n.parentId].children.push(nodeMap[n.id]);
      } else if (n.level === 0) {
        rootNodes.push(nodeMap[n.id]);
      }
    });

    // Sort recursively
    const sortTree = (list: (CategoryNode & { children: CategoryNode[] })[]): (CategoryNode & { children: CategoryNode[] })[] => {
      const sorted = sortAlphabetically(list, (c) => c.name);
      sorted.forEach((item) => {
        if (item.children && item.children.length > 0) {
          item.children = sortTree(item.children as (CategoryNode & { children: CategoryNode[] })[]);
        }
      });
      return sorted;
    };

    return sortTree(rootNodes);
  }, [nodes]);

  // Selected node details
  const selectedNode = useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId) || null;
  }, [nodes, selectedNodeId]);

  const parentNodeOfSelected = useMemo(() => {
    if (!selectedNode || !selectedNode.parentId) return null;
    return nodes.find((n) => n.id === selectedNode.parentId) || null;
  }, [nodes, selectedNode]);

  const directChildrenOfSelected = useMemo(() => {
    if (!selectedNode) return [];
    return nodes.filter((n) => n.parentId === selectedNode.id);
  }, [nodes, selectedNode]);

  const toggleExpand = (nodeId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const handleExpandAll = () => {
    const allIds = new Set(nodes.map((n) => n.id));
    setExpandedNodeIds(allIds);
  };

  const handleCollapseAll = () => {
    setExpandedNodeIds(new Set());
  };

  // Node Actions
  const handleSaveNodeModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nodeNameInput.trim()) return;
    setSubmitting(true);
    setFeedbackMsg(null);

    try {
      if (modalMode === "ADD_TOP") {
        const res = await fetch("/api/admin/master", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "CREATE_NODE", name: nodeNameInput.trim(), parentId: null, level: 0 }),
        });
        const data = await res.json();
        if (data.success) {
          setFeedbackMsg({ type: "success", text: `Category '${data.data.name}' added successfully!` });
          setModalMode(null);
          setNodeNameInput("");
          await loadCategoryTree();
        } else {
          setFeedbackMsg({ type: "error", text: data.error || "Failed to add category." });
        }
      } else if (modalMode === "ADD_CHILD" && selectedNode) {
        const res = await fetch("/api/admin/master", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "CREATE_NODE",
            name: nodeNameInput.trim(),
            parentId: selectedNode.id,
            level: selectedNode.level + 1,
          }),
        });
        const data = await res.json();
        if (data.success) {
          setFeedbackMsg({ type: "success", text: `Sub-category '${data.data.name}' added successfully!` });
          setModalMode(null);
          setNodeNameInput("");
          setExpandedNodeIds((prev) => new Set(prev).add(selectedNode.id));
          await loadCategoryTree();
        } else {
          setFeedbackMsg({ type: "error", text: data.error || "Failed to add sub-category." });
        }
      } else if (modalMode === "EDIT" && selectedNode) {
        const res = await fetch("/api/admin/master", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "UPDATE_NODE",
            nodeId: selectedNode.id,
            name: nodeNameInput.trim(),
          }),
        });
        const data = await res.json();
        if (data.success) {
          setFeedbackMsg({ type: "success", text: `Category updated to '${data.data.name}'` });
          setModalMode(null);
          setNodeNameInput("");
          await loadCategoryTree();
        } else {
          setFeedbackMsg({ type: "error", text: data.error || "Failed to update category name." });
        }
      }
    } catch (err: any) {
      setFeedbackMsg({ type: "error", text: err.message || "An unexpected error occurred." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (nodeId: string, currentStatus: boolean) => {
    setFeedbackMsg(null);
    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "TOGGLE_NODE", nodeId }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: "success",
          text: `Category state changed to ${data.data.isActive ? "ACTIVE" : "INACTIVE"}.`,
        });
        await loadCategoryTree();
      } else {
        setFeedbackMsg({ type: "error", text: data.error || "Failed to change category status." });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: "error", text: err.message });
    }
  };

  const handleDeleteCategory = async (nodeId: string, name: string) => {
    setFeedbackMsg(null);
    if (!confirm(`Are you sure you want to delete category '${name}'?`)) return;

    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "DELETE_NODE", nodeId }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({ type: "success", text: data.message || `Category '${name}' deleted successfully.` });
        setSelectedNodeId(null);
        await loadCategoryTree();
      } else {
        setFeedbackMsg({ type: "error", text: data.error || "Failed to delete category." });
      }
    } catch (err: any) {
      setFeedbackMsg({ type: "error", text: err.message });
    }
  };

  // Render tree item recursively
  const renderTreeNode = (node: CategoryNode & { children: CategoryNode[] }) => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedNodeIds.has(node.id);
    const isSelected = selectedNodeId === node.id;

    // Filter check
    if (
      searchQuery &&
      !node.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !node.children.some((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    ) {
      return null;
    }

    return (
      <div key={node.id} className="select-none">
        <div
          onClick={() => setSelectedNodeId(node.id)}
          className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-xs font-medium transition-all ${
            isSelected
              ? "bg-slate-900 text-white shadow-xs"
              : "hover:bg-slate-100 text-slate-700"
          }`}
          style={{ paddingLeft: `${node.level * 16 + 12}px` }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {hasChildren ? (
              <button
                onClick={(e) => toggleExpand(node.id, e)}
                className={`p-0.5 rounded hover:bg-slate-200/50 ${isSelected ? "text-slate-300" : "text-slate-500"}`}
              >
                {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span className="w-3.5 h-3.5 inline-block"></span>
            )}

            {hasChildren ? (
              <FolderOpen className={`w-4 h-4 shrink-0 ${isSelected ? "text-cyan-400" : "text-cyan-600"}`} />
            ) : (
              <Folder className={`w-4 h-4 shrink-0 ${isSelected ? "text-slate-300" : "text-slate-400"}`} />
            )}

            <span className="truncate">{node.name}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                node.isActive
                  ? isSelected
                    ? "bg-emerald-900 text-emerald-200"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : isSelected
                  ? "bg-slate-700 text-slate-300"
                  : "bg-slate-100 text-slate-500 border border-slate-200"
              }`}
            >
              {node.isActive ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-0.5 space-y-0.5">
            {node.children.map((childNode: any) => renderTreeNode(childNode))}
          </div>
        )}
      </div>
    );
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
              <Grid className="w-6 h-6 text-cyan-600" />
              <span>Electrical Category Tree Management</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Hierarchical variable-depth classification nodes for electrical equipment, stores, and substation inventory.
            </p>
          </div>

          {session?.role === "ADMIN" && (
            <button
              onClick={() => {
                setModalMode("ADD_TOP");
                setNodeNameInput("");
              }}
              className="inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-lg shadow-2xs transition-colors shrink-0"
            >
              <Plus className="w-4 h-4 text-cyan-400" />
              <span>Add Top Category</span>
            </button>
          )}
        </div>

        {/* Feedback Banner */}
        {feedbackMsg && (
          <div
            className={`p-4 rounded-xl text-xs flex items-start gap-3 border ${
              feedbackMsg.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-red-50 border-red-200 text-red-900"
            }`}
          >
            {feedbackMsg.type === "success" ? (
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="font-bold">{feedbackMsg.type === "success" ? "Operation Successful" : "Action Required"}</p>
              <p className="mt-0.5">{feedbackMsg.text}</p>
            </div>
          </div>
        )}

        {/* Main 2-Column Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT SIDE: Category Tree */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col overflow-hidden">
            {/* Tree Controls Header */}
            <div className="p-4 border-b border-slate-100 space-y-3 bg-slate-50">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search category tree..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 focus:ring-2 focus:ring-cyan-500 focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold pt-1">
                <span>Total Nodes: {nodes.length}</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExpandAll}
                    className="flex items-center gap-1 hover:text-cyan-700 transition-colors"
                  >
                    <Maximize2 className="w-3 h-3" /> Expand All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    onClick={handleCollapseAll}
                    className="flex items-center gap-1 hover:text-cyan-700 transition-colors"
                  >
                    <Minimize2 className="w-3 h-3" /> Collapse All
                  </button>
                </div>
              </div>
            </div>

            {/* Tree Nodes List */}
            <div className="p-3 max-h-[600px] overflow-y-auto space-y-1">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
                  <span>Loading category hierarchy...</span>
                </div>
              ) : treeMap.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No electrical categories configured.
                </div>
              ) : (
                treeMap.map((rootNode) => renderTreeNode(rootNode))
              )}
            </div>
          </div>

          {/* RIGHT SIDE: Category Details & Actions Panel */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-2xs p-6 space-y-6 flex flex-col justify-between">
            {selectedNode ? (
              <div className="space-y-6">
                {/* Node Details Header */}
                <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-100">
                      {selectedNode.level === 0
                        ? "Parent Category"
                        : selectedNode.level === 1
                        ? "Category 1"
                        : selectedNode.level === 2
                        ? "Category 2"
                        : `Level ${selectedNode.level} Category`}
                    </span>
                    <h2 className="text-xl font-extrabold text-slate-900 mt-2">{selectedNode.name}</h2>
                    {parentNodeOfSelected && (
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                        <span>Parent Category:</span>
                        <span className="font-semibold text-slate-800">{parentNodeOfSelected.name}</span>
                      </p>
                    )}
                  </div>

                  <span
                    className={`text-xs font-bold uppercase px-2.5 py-1 rounded-md border ${
                      selectedNode.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-500 border-slate-200"
                    }`}
                  >
                    {selectedNode.isActive ? "Status: Active" : "Status: Inactive"}
                  </span>
                </div>

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Direct Sub-Categories</span>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{directChildrenOfSelected.length}</p>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Classification Tier</span>
                    <p className="text-xl font-bold text-slate-900 mt-1">
                      {selectedNode.level === 0
                        ? "Parent Category"
                        : selectedNode.level === 1
                        ? "Category 1"
                        : selectedNode.level === 2
                        ? "Category 2"
                        : `Level ${selectedNode.level}`}
                    </p>
                  </div>
                </div>

                {/* Direct Sub-Categories Listing */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                    Child Sub-Categories ({directChildrenOfSelected.length})
                  </h3>
                  {directChildrenOfSelected.length === 0 ? (
                    <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-lg border border-slate-100">
                      No child sub-categories attached to this node.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {directChildrenOfSelected.map((c) => (
                        <span
                          key={c.id}
                          onClick={() => setSelectedNodeId(c.id)}
                          className="bg-slate-100 hover:bg-cyan-50 hover:text-cyan-700 border border-slate-200 text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5"
                        >
                          <Folder className="w-3.5 h-3.5 text-slate-400" />
                          <span>{c.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Management Action Buttons */}
                {session?.role === "ADMIN" && (
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Category Actions
                    </h3>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => {
                          setModalMode("ADD_CHILD");
                          setNodeNameInput("");
                        }}
                        className="inline-flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs px-3.5 py-2 rounded-lg transition-colors shadow-2xs"
                      >
                        <Plus className="w-4 h-4" /> Add Child Category
                      </button>

                      <button
                        onClick={() => {
                          setModalMode("EDIT");
                          setNodeNameInput(selectedNode.name);
                        }}
                        className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-3.5 py-2 rounded-lg transition-colors border border-slate-200"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-slate-600" /> Edit Category
                      </button>

                      <button
                        onClick={() => handleToggleStatus(selectedNode.id, selectedNode.isActive)}
                        className={`inline-flex items-center gap-1.5 font-bold text-xs px-3.5 py-2 rounded-lg transition-colors border ${
                          selectedNode.isActive
                            ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                            : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {selectedNode.isActive ? "Deactivate" : "Activate"}
                      </button>

                      <button
                        onClick={() => handleDeleteCategory(selectedNode.id, selectedNode.name)}
                        className="inline-flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs px-3.5 py-2 rounded-lg transition-colors border border-red-200"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-600" /> Delete Category
                      </button>
                    </div>
                  </div>
                )}

                {/* Browse Inventory Link */}
                <div className="pt-2">
                  <Link
                    href={`/inventory?category=${encodeURIComponent(selectedNode.name)}`}
                    className="inline-flex items-center gap-2 text-xs font-bold text-cyan-600 hover:text-cyan-700 transition-colors"
                  >
                    <span>View all inventory items in this category</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-12 text-center text-slate-400 space-y-3">
                <Folder className="w-12 h-12 text-slate-300 stroke-1" />
                <div>
                  <p className="text-sm font-bold text-slate-700">No Category Selected</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Select a category from the tree on the left to view details, add sub-categories, or edit attributes.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Dialog for Add/Edit Category */}
        {modalMode && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200 animate-in fade-in zoom-in duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {modalMode === "ADD_TOP"
                    ? "Add Top-Level Category"
                    : modalMode === "ADD_CHILD"
                    ? `Add Child Under '${selectedNode?.name}'`
                    : `Edit Category '${selectedNode?.name}'`}
                </h3>
                <button
                  onClick={() => setModalMode(null)}
                  className="text-slate-400 hover:text-slate-600 text-xs font-bold p-1"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveNodeModal} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Category Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nodeNameInput}
                    onChange={(e) => setNodeNameInput(e.target.value)}
                    placeholder="e.g. 11 KV or Vacuum Circuit Breaker"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-cyan-500 font-medium"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold rounded-lg transition-colors shadow-2xs"
                  >
                    {submitting ? "Saving..." : "Save Category"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
