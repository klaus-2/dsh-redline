/**
 * Pure responsive layout engine for the floating Redline Atelier dock bar.
 * Computes locale-aware width budgets and selects the optimal density tier
 * (`full` | `compact-desktop` | `tablet` | `mobile`) so the dock never clips
 * or overflows horizontally across desktop, tablet, and phone viewports.
 */

export const DOCK_TIERS = Object.freeze(["full", "compact-desktop", "tablet", "mobile"]);

/**
 * Counts effective visual character units for a label (CJK glyphs count ~1.7x Latin).
 */
export function estimateTextUnits(text) {
  const s = String(text || "");
  let units = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) || 0;
    units += cp > 0x2e80 ? 1.7 : 1;
  }
  return units;
}

/**
 * Resolves the responsive tier and layout capabilities for the dock bar.
 */
export function resolveDockLayout({
  viewportWidth = 1280,
  primaryLabels = ["Comment", "Style", "Draw", "Repro"],
  hasDiff = false,
  vpTag = "",
  isRecording = false,
  edgeMargin = 20,
} = {}) {
  const vw = Math.max(280, Number(viewportWidth) || 1280);
  const available = Math.max(260, vw - edgeMargin * 2);

  const labelUnits = Array.isArray(primaryLabels)
    ? primaryLabels.reduce((acc, lbl) => acc + estimateTextUnits(lbl), 0)
    : 22;
  const vpTagUnits = vpTag ? estimateTextUnits(vpTag) : 0;

  const diffExtra = hasDiff ? 54 : 0;
  const vpTagExtra = vpTagUnits > 0 ? Math.round(vpTagUnits * 7.5 + 18) : 0;
  const recExtra = isRecording ? 28 : 0;

  // Tier 1: Full desktop (grip + brand + labels + kbd chips + all tools)
  const fullRequired = Math.round(730 + labelUnits * 8.2 + diffExtra + vpTagExtra + recExtra);

  // Tier 2: Compact desktop / large tablet landscape (hides kbd chips, tighter padding, keeps full text labels)
  const compactRequired = Math.round(585 + labelUnits * 7.8 + diffExtra + vpTagExtra + recExtra);

  // Tier 3: Tablet (icon-only primary track, drag via brand mark, all tools remain directly on dock)
  const tabletRequired = Math.round(512 + (hasDiff ? 46 : 0) + (vpTagUnits > 0 ? Math.round(vpTagUnits * 7 + 14) : 0) + recExtra);

  let tier = "mobile";
  if (available >= fullRequired) {
    tier = "full";
  } else if (available >= compactRequired) {
    tier = "compact-desktop";
  } else if (available >= tabletRequired) {
    tier = "tablet";
  } else {
    tier = "mobile";
  }

  return {
    tier,
    availableWidth: available,
    showGrip: tier === "full" || tier === "compact-desktop",
    showPrimaryLabels: tier === "full" || tier === "compact-desktop",
    showKbd: tier === "full",
    showVpTagText: tier !== "mobile" && Boolean(vpTag),
    useOverflowMenu: tier === "mobile",
    centerHorizontalDock: tier === "mobile" || vw <= 640,
    compactMobile: vw <= 380,
    budgets: {
      full: fullRequired,
      compactDesktop: compactRequired,
      tablet: tabletRequired,
    },
  };
}

/**
 * Returns whether any tool currently placed inside the mobile "More" overflow menu is active,
 * plus an optional numeric badge count (e.g., pending visual diff baselines).
 */
export function getOverflowActivity({
  mode = "idle",
  rulerOn = false,
  referenceOpen = false,
  referenceActive = false,
  pinsHidden = false,
  activeDiffId = null,
  baselineCount = 0,
} = {}) {
  const active = Boolean(
    mode === "group" ||
      mode === "audit" ||
      mode === "reference-snap" ||
      rulerOn ||
      referenceOpen ||
      referenceActive ||
      pinsHidden ||
      activeDiffId
  );
  return {
    hasActiveTool: active,
    hasPendingDiff: Number(baselineCount) > 0,
  };
}

/**
 * Computes horizontally clamped fixed positioning for a dock-anchored popover menu.
 */
export function computeAnchoredPopoverPosition({
  anchorRect,
  menuWidth,
  viewportWidth,
  viewportHeight,
  isTop = false,
  margin = 10,
  gap = 8,
}) {
  const vw = Math.max(280, Number(viewportWidth) || 1280);
  const vh = Math.max(240, Number(viewportHeight) || 800);
  const clampedWidth = Math.min(Math.max(180, Number(menuWidth) || 280), vw - margin * 2);
  const anchorCenterX = anchorRect
    ? (Number(anchorRect.left) || 0) + (Number(anchorRect.width) || 0) / 2
    : vw / 2;
  const left = Math.max(margin, Math.min(vw - clampedWidth - margin, anchorCenterX - clampedWidth / 2));

  const pos = {
    width: Math.round(clampedWidth),
    left: Math.round(left),
  };
  if (isTop) {
    pos.top = Math.round(Math.max(margin, (Number(anchorRect?.bottom) || 56) + gap));
  } else {
    pos.bottom = Math.round(Math.max(margin, vh - (Number(anchorRect?.top) || vh - 56) + gap));
  }
  return pos;
}
