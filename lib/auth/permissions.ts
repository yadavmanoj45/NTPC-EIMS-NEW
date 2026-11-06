// Granular Role & Permission Control System
// NML Electric IMS — Phase 2 Extended

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "export"
  | "approve"
  | "manage"
  | "dispatch"
  | "receive"
  | "verify"
  | "reconcile";

export type PermissionModule =
  | "inventory"
  | "stock"
  | "users"
  | "reports"
  | "audit"
  | "master"
  | "security"
  | "sessions"
  | "requests"
  | "transfers"
  | "returns"
  | "verifications";

export interface RolePermissions {
  [module: string]: PermissionAction[];
}

const ROLE_PERMISSIONS: Record<string, RolePermissions> = {
  ADMIN: {
    inventory: ["view", "create", "edit", "delete", "export"],
    stock: ["view", "create", "edit", "delete", "export", "approve"],
    users: ["view", "create", "edit", "delete", "approve", "manage"],
    reports: ["view", "export"],
    audit: ["view", "export"],
    master: ["view", "create", "edit", "delete", "manage"],
    security: ["view", "manage"],
    sessions: ["view", "manage"],
    requests: ["view", "create", "edit", "delete", "export", "approve", "manage"],
    transfers: ["view", "create", "edit", "delete", "export", "approve", "dispatch", "receive", "manage"],
    returns: ["view", "create", "edit", "delete", "export", "verify", "manage"],
    verifications: ["view", "create", "edit", "delete", "export", "approve", "reconcile", "manage"],
  },
  STORE_MANAGER: {
    inventory: ["view", "create", "edit", "export"],
    stock: ["view", "create", "edit", "export", "approve"],
    users: ["view"],
    reports: ["view", "export"],
    audit: ["view"],
    master: ["view", "create", "edit"],
    security: ["view"],
    sessions: ["view"],
    requests: ["view", "create", "edit", "export", "approve"],
    transfers: ["view", "create", "edit", "export", "approve", "dispatch", "receive"],
    returns: ["view", "create", "edit", "export", "verify"],
    verifications: ["view", "create", "edit", "export", "approve", "reconcile"],
  },
  STORE_OPERATOR: {
    inventory: ["view", "create", "edit"],
    stock: ["view", "create"],
    users: ["view"],
    reports: ["view"],
    audit: ["view"],
    master: ["view"],
    security: ["view"],
    sessions: ["view"],
    requests: ["view", "create"],
    transfers: ["view", "create", "dispatch", "receive"],
    returns: ["view", "create"],
    verifications: ["view", "create"],
  },
  VIEWER: {
    inventory: ["view"],
    stock: ["view"],
    users: [],
    reports: ["view"],
    audit: [],
    master: ["view"],
    security: [],
    sessions: [],
    requests: ["view"],
    transfers: ["view"],
    returns: ["view"],
    verifications: ["view"],
  },
};

export function hasPermission(
  role: string | undefined,
  module: PermissionModule,
  action: PermissionAction
): boolean {
  if (!role) return false;
  const roleRules = ROLE_PERMISSIONS[role.toUpperCase()];
  if (!roleRules) return false;

  const allowedActions = roleRules[module];
  if (!allowedActions) return false;

  return allowedActions.includes(action);
}

export function getRoleModules(role: string | undefined): string[] {
  if (!role) return [];
  const roleRules = ROLE_PERMISSIONS[role.toUpperCase()];
  if (!roleRules) return [];
  return Object.keys(roleRules).filter((mod) => roleRules[mod].length > 0);
}
