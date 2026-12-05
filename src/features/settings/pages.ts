/** Pages an owner may hide from navigation (must match setting_definitions 'pages.hidden' options). Home and Studio never hide. */
export const HIDEABLE_PAGES = ["catalog", "inventory", "purchases", "finance", "alerts", "reports"] as const;
export type HideablePage = (typeof HIDEABLE_PAGES)[number];

export function isHideable(key: string): key is HideablePage {
  return (HIDEABLE_PAGES as readonly string[]).includes(key);
}
