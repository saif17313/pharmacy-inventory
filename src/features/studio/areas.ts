import type { Permission } from "@/features/identity/permissions";

export type StudioArea = {
  key: string;
  label: string;
  description: string;
  href: string;
  permission: Permission;
  /** Phase in which the area becomes editable (V4 §11). */
  phase: number;
};

export const STUDIO_AREAS: StudioArea[] = [
  { key: "general", label: "Business & branch", description: "Name, branches, counters and opening hours.", href: "/studio/general", permission: "studio.access", phase: 1 },
  { key: "team", label: "Team & access", description: "Invite employees, change roles, disable access.", href: "/studio/team", permission: "studio.team.view", phase: 1 },
  { key: "permissions", label: "Roles & permissions", description: "What each role can see and do.", href: "/studio/permissions", permission: "studio.team.view", phase: 1 },
  { key: "modules", label: "Modules", description: "Optional modules, safeguards and readiness.", href: "/studio/modules", permission: "studio.access", phase: 1 },
  { key: "audit", label: "Security & audit", description: "Every configuration change, who and when.", href: "/studio/audit", permission: "audit.view", phase: 1 },
  { key: "catalog", label: "Catalog", description: "Companies, categories, units, attributes, import.", href: "/studio/catalog", permission: "catalog.manage", phase: 2 },
  { key: "policies", label: "Sales & inventory policies", description: "Discounts, quotas, cost floor, expiry and reorder.", href: "/studio/policies", permission: "studio.policies.manage", phase: 2 },
  { key: "appearance", label: "Appearance & pages", description: "Theme, language, navigation and dashboard widgets.", href: "/studio/appearance", permission: "studio.appearance.manage", phase: 2 },
  { key: "receipts", label: "Receipts", description: "Branding, layout, QR verification and complaints.", href: "/studio/receipts", permission: "studio.policies.manage", phase: 5 },
  { key: "notifications", label: "Alerts & briefing", description: "Thresholds, severity, recipients, daily brief.", href: "/studio/notifications", permission: "studio.policies.manage", phase: 7 },
  { key: "integrations", label: "Integration Hub", description: "SMS, payments, OCR, AI — setup, test, logs.", href: "/studio/integrations", permission: "studio.integrations.manage", phase: 6 },
  { key: "devices", label: "Devices", description: "Scanners, printers, terminals, customer display.", href: "/studio/devices", permission: "studio.integrations.manage", phase: 6 },
];

export const isAreaLive = (area: StudioArea, currentPhase: number) => area.phase <= currentPhase;
