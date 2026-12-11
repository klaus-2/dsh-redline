import { el } from "./dom-builder.js";
import { TOOLBAR_DOCKS } from "../core/store.js";
import { computeDockRect, stepDockTilt } from "../core/geometry.js";
import { createFrameScheduler } from "../core/raf.js";

const DOCK_LABEL_KEYS = {
  "top-left": ["mainToolbarDockTopLeft", "Top left"],
  "top-center": ["mainToolbarDockTopCenter", "Top center"],
  "top-right": ["mainToolbarDockTopRight", "Top right"],
  "bottom-left": ["mainToolbarDockBottomLeft", "Bottom left"],
  "bottom-center": ["mainToolbarDockBottomCenter", "Bottom center"],
  "bottom-right": ["mainToolbarDockBottomRight", "Bottom right"],
};

const DOCK_HYSTERESIS = 26;
const MAGNET_RADIUS = 260;
const TETHER_BASE_WIDTH = 1000;
const MOVE_LISTENER_OPTS = { capture: true, passive: true };
const PASSIVE_LISTENER_OPTS = { passive: true };

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function createMagneticDockController(
  root,
  {
    wrap,
    inner,
    barEl,
    getDock,
    setDock,
    defaultDock = "bottom-center",
    t,
    getAvoidDock = null,
    onDragStart = null,
    onDragEnd = null,
  }
) {
  const dropzones = el("div", { class: "rl-dropzones", "aria-hidden": "true" });
  const dropScrim = el("div", { class: "rl-drop-scrim" });
  dropzones.appendChild(dropScrim);

  const tetherLine = el("div", { class: "rl-dock-tether-line" });
  const tetherEndDot = el("div", { class: "rl-dock-tether-dot" });
  dropzones.appendChild(tetherLine);
  dropzones.appendChild(tetherEndDot);

  const zoneMap = new Map();
  for (const pos of TOOLBAR_DOCKS) {
    const z = el("div", { class: "rl-dropzone", dataset: { dock: pos } }, [
      el("span", { class: "rl-dropzone-rail" }),
    ]);
    zoneMap.set(pos, z);
    dropzones.appendChild(z);
  }

  const ghostLabel = el("span", { class: "rl-dock-ghost-label", text: "" });
  const ghostSlotLabels = new Map();
  const ghostLabelStack = el("span", { class: "rl-dock-ghost-label-stack" });
  for (const pos of TOOLBAR_DOCKS) {
    const slotSpan = el("span", { class: "rl-dock-ghost-slot-label", text: "" });
    ghostSlotLabels.set(pos, slotSpan);
    ghostLabelStack.appendChild(slotSpan);
  }
  const ghost = el("div", { class: "rl-dock-ghost" }, [
    el("span", { class: "rl-ghost-corner is-tl" }),
    el("span", { class: "rl-ghost-corner is-tr" }),
    el("span", { class: "rl-ghost-corner is-bl" }),
    el("span", { class: "rl-ghost-corner is-br" }),
    el("div", { class: "rl-dock-ghost-wire" }, [
      el("span", { class: "rl-ghost-block is-brand" }),
      el("span", { class: "rl-ghost-block is-track" }),
      ghostLabelStack,
      ghostLabel,
      el("span", { class: "rl-ghost-block is-utils" }),
    ]),
  ]);
  dropzones.appendChild(ghost);
  root.appendChild(dropzones);

  let dragging = false;
  let settleTimer = null;
  let landedTimer = null;
  let settleEndHandler = null;
  let activeDragCleanup = null;

  function emitDragEvent(isDraggingNow) {
    if (typeof window === "undefined" || typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") {
      return;
    }
    try {
      window.dispatchEvent(new CustomEvent("dsh-redline:drag", { detail: { dragging: isDraggingNow } }));
    } catch {
      // Ignore in restricted environments
    }
  }

  function dockLabelText(pos) {
    const pair = DOCK_LABEL_KEYS[pos];
    if (!pair) return pos;
    return t(pair[0], pair[1]);
  }

  function buildDockTable(barSize, vpWidth, vpHeight) {
    const vw = Math.max(320, Number(vpWidth) || 1280);
    const vh = Math.max(240, Number(vpHeight) || 800);
    const vp = { width: vw, height: vh };
    const avoid = typeof getAvoidDock === "function" ? getAvoidDock() : null;
    const avoidIsTop = avoid ? avoid.startsWith("top-") : null;

    return TOOLBAR_DOCKS.map((slot) => {
      const isTop = slot.startsWith("top");
      const isLeft = slot.endsWith("left");
      const isRight = slot.endsWith("right");
      const baseRect = computeDockRect(slot, barSize, vp);
      const rect =
        avoid && isTop === avoidIsTop
          ? {
              ...baseRect,
              top: isTop
                ? Math.min(vh - barSize.height - 16, baseRect.top + 92)
                : Math.max(16, baseRect.top - 92),
            }
          : baseRect;
      const label = dockLabelText(slot);
      const ghostSlotLabel = ghostSlotLabels.get(slot) || null;
      if (ghostSlotLabel && ghostSlotLabel.textContent !== label) {
        ghostSlotLabel.textContent = label;
      }
      return {
        dock: slot,
        anchorX: isLeft ? vw * 0.18 : isRight ? vw * 0.82 : vw * 0.5,
        anchorY: isTop ? vh * 0.16 : vh * 0.84,
        baseCx: baseRect.left + baseRect.width / 2,
        baseCy: baseRect.top + baseRect.height / 2,
        rect,
        targetCx: rect.left + rect.width / 2,
        targetCy: rect.top + rect.height / 2,
        label,
        zoneNode: zoneMap.get(slot) || null,
        ghostSlotLabel,
      };
    });
  }

  function cancelSettleTimers() {
    if (settleEndHandler) {
      inner.removeEventListener("transitionend", settleEndHandler);
      settleEndHandler = null;
    }
    if (settleTimer) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
    if (landedTimer) {
      clearTimeout(landedTimer);
      landedTimer = null;
    }
  }

  function triggerLandedPulse() {
    barEl.classList.remove("is-landed");
    void barEl.offsetWidth;
    barEl.classList.add("is-landed");
    landedTimer = setTimeout(() => {
      barEl.classList.remove("is-landed");
      landedTimer = null;
    }, 320);
  }

  function playFlipSettle(fromRect, targetDock, { fromScale = 1.02, pulse = true } = {}) {
    cancelSettleTimers();
    inner.style.transition = "none";
    inner.style.transform = "";
    wrap.classList.remove("is-dragging-dock", "is-settling-dock");
    barEl.classList.remove("is-landed");

    if (getDock() !== targetDock) {
      setDock(targetDock);
    } else {
      wrap.dataset.dock = targetDock;
    }

    if (prefersReducedMotion() || !fromRect) {
      return;
    }

    const toRect = barEl.getBoundingClientRect();
    const fromCx = fromRect.left + fromRect.width / 2;
    const fromCy = fromRect.top + fromRect.height / 2;
    const toCx = toRect.left + toRect.width / 2;
    const toCy = toRect.top + toRect.height / 2;
    const dx = Math.round(fromCx - toCx);
    const dy = Math.round(fromCy - toCy);
    const dist = Math.hypot(dx, dy);

    if (dist < 1.5 && Math.abs(fromScale - 1) < 0.005) {
      if (pulse) triggerLandedPulse();
      return;
    }

    const duration = Math.round(Math.max(240, Math.min(350, 220 + dist * 0.14)));

    wrap.classList.add("is-settling-dock");
    inner.style.transition = "none";
    inner.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${fromScale})`;
    void inner.offsetHeight;

    inner.style.transition = `transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    inner.style.transform = "translate3d(0, 0, 0) scale(1)";

    let finished = false;
    let thisSettleTimer = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      inner.removeEventListener("transitionend", onEnd);
      if (settleEndHandler === onEnd) settleEndHandler = null;
      if (settleTimer === thisSettleTimer) {
        clearTimeout(thisSettleTimer);
        settleTimer = null;
      }
      inner.style.transition = "";
      inner.style.transform = "";
      wrap.classList.remove("is-settling-dock");
      if (pulse) triggerLandedPulse();
    };

    const onEnd = (ev) => {
      if (ev.target === inner && ev.propertyName === "transform") finish();
    };
    inner.addEventListener("transitionend", onEnd);
    settleEndHandler = onEnd;
    thisSettleTimer = setTimeout(finish, duration + 60);
    settleTimer = thisSettleTimer;
  }

  function animateDockTo(targetDock = defaultDock) {
    if (dragging) return;
    const cur = getDock();
    if (cur === targetDock) {
      triggerLandedPulse();
      return;
    }
    const fromRect = barEl.getBoundingClientRect();
    playFlipSettle(fromRect, targetDock, { fromScale: 1, pulse: true });
  }

  function startDrag(ev, { immediate = false } = {}) {
    if (ev.button !== 0 || dragging) return;
    if (!immediate && ev.target.closest("button, input, a, select")) return;

    const startX = ev.clientX;
    const startY = ev.clientY;
    const activePointerId = typeof ev.pointerId === "number" ? ev.pointerId : null;
    const startDock = getDock();
    const startRect = barEl.getBoundingClientRect();
    const barSize = { width: Math.round(startRect.width), height: Math.round(startRect.height) };
    const halfBarW = barSize.width / 2;
    const halfBarH = barSize.height / 2;
    const threshold = immediate ? 3 : 5;
    const reducedMotion = prefersReducedMotion();
    const dragScale = reducedMotion ? 1 : 1.02;
    const dragScaleStr = dragScale.toFixed(3);

    let vpWidth = window.innerWidth;
    let vpHeight = window.innerHeight;
    let maxLeft = Math.max(8, vpWidth - barSize.width - 8);
    let maxTop = Math.max(8, vpHeight - barSize.height - 8);
    let dockTable = buildDockTable(barSize, vpWidth, vpHeight);
    let bestEntry = dockTable.find((entry) => entry.dock === startDock) || dockTable[0];

    let engaged = false;
    let pointerCaptured = false;
    let pointerX = startX;
    let pointerY = startY;
    let prevPointerX = startX;
    let tiltDeg = 0;
    const dragScheduler = createFrameScheduler(renderDragFrame, 0);

    let lastInnerTransform = "";
    let lastGhostWidth = "";
    let lastGhostHeight = "";
    let lastGhostDock = "";
    let lastGhostTransform = "";
    let activeGhostSlotLabel = null;
    let ghostInstantState = 0;
    let lastTetherAlpha = "";
    let lastTetherLineTransform = "";
    let lastTetherDotTransform = "";

    function positionGhost(entry, instant = false) {
      const { rect, dock: dockPos, label, ghostSlotLabel } = entry;
      const w = `${rect.width}px`;
      const h = `${rect.height}px`;
      if (w !== lastGhostWidth) {
        lastGhostWidth = w;
        ghost.style.width = w;
      }
      if (h !== lastGhostHeight) {
        lastGhostHeight = h;
        ghost.style.height = h;
      }
      if (dockPos !== lastGhostDock) {
        lastGhostDock = dockPos;
        if (activeGhostSlotLabel) activeGhostSlotLabel.classList.remove("is-active");
        if (ghostSlotLabel) ghostSlotLabel.classList.add("is-active");
        activeGhostSlotLabel = ghostSlotLabel;
        ghostLabel.textContent = label;
      }
      const nextTransform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
      if (instant) {
        ghost.classList.add("is-instant");
        ghostInstantState = 1;
      }
      if (nextTransform !== lastGhostTransform) {
        lastGhostTransform = nextTransform;
        ghost.style.transform = nextTransform;
      }
    }

    function updateTether(fromCx, fromCy, toCx, toCy) {
      const dx = toCx - fromCx;
      const dy = toCy - fromCy;
      const dist = Math.hypot(dx, dy);
      const alpha = Math.max(0, Math.min(0.68, (dist - 36) / 140));
      const opacity = alpha.toFixed(2);
      if (opacity !== lastTetherAlpha) {
        lastTetherAlpha = opacity;
        tetherLine.style.opacity = opacity;
        tetherEndDot.style.opacity = opacity;
      }
      if (alpha <= 0.01) return;

      const lineTransform = `translate3d(${fromCx.toFixed(1)}px, ${fromCy.toFixed(1)}px, 0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${(dist / TETHER_BASE_WIDTH).toFixed(4)})`;
      if (lineTransform !== lastTetherLineTransform) {
        lastTetherLineTransform = lineTransform;
        tetherLine.style.transform = lineTransform;
      }
      const dotTransform = `translate3d(${(toCx - 3.5).toFixed(1)}px, ${(toCy - 3.5).toFixed(1)}px, 0)`;
      if (dotTransform !== lastTetherDotTransform) {
        lastTetherDotTransform = dotTransform;
        tetherEndDot.style.transform = dotTransform;
      }
    }

    function syncViewportMetrics() {
      vpWidth = window.innerWidth;
      vpHeight = window.innerHeight;
      maxLeft = Math.max(8, vpWidth - barSize.width - 8);
      maxTop = Math.max(8, vpHeight - barSize.height - 8);
      dockTable = buildDockTable(barSize, vpWidth, vpHeight);
      bestEntry = dockTable.find((entry) => entry.dock === bestEntry.dock) || dockTable[0];
    }

    function engageDrag() {
      engaged = true;
      dragging = true;
      cancelSettleTimers();
      barEl.classList.remove("is-landed");
      if (onDragStart) onDragStart();
      emitDragEvent(true);

      wrap.classList.remove("is-settling-dock");
      wrap.classList.add("is-dragging-dock");
      inner.style.transition = "none";

      syncViewportMetrics();
      bestEntry = dockTable.find((entry) => entry.dock === startDock) || dockTable[0];
      for (const slotSpan of ghostSlotLabels.values()) {
        slotSpan.classList.remove("is-active");
      }
      positionGhost(bestEntry, true);
      for (const [pos, node] of zoneMap.entries()) {
        node.classList.toggle("is-hot", pos === bestEntry.dock);
      }
      dropzones.classList.add("is-dragging");

      if (activePointerId !== null && typeof dropScrim.setPointerCapture === "function") {
        try {
          dropScrim.setPointerCapture(activePointerId);
          pointerCaptured = true;
        } catch {
          pointerCaptured = false;
        }
      }

      dragScheduler.schedule();
    }

    function renderDragFrame(_ts, dt) {
      if (!engaged) return;

      if (ghostInstantState === 1) {
        ghostInstantState = 2;
      } else if (ghostInstantState === 2) {
        ghostInstantState = 0;
        ghost.classList.remove("is-instant");
      }

      const desiredLeft = startRect.left + (pointerX - startX);
      const desiredTop = startRect.top + (pointerY - startY);
      const clampedLeft = desiredLeft < 8 ? 8 : desiredLeft > maxLeft ? maxLeft : desiredLeft;
      const clampedTop = desiredTop < 8 ? 8 : desiredTop > maxTop ? maxTop : desiredTop;

      const centerX = clampedLeft + halfBarW;
      const centerY = clampedTop + halfBarH;

      let chosen = dockTable[0];
      let bestScore = Infinity;
      const currentDock = bestEntry.dock;
      for (let i = 0; i < dockTable.length; i += 1) {
        const entry = dockTable[i];
        const anchorDist = Math.hypot(pointerX - entry.anchorX, pointerY - entry.anchorY);
        const score = entry.dock === currentDock ? Math.max(0, anchorDist - DOCK_HYSTERESIS) : anchorDist;
        if (score < bestScore) {
          bestScore = score;
          chosen = entry;
        }
      }

      if (chosen !== bestEntry) {
        if (bestEntry.zoneNode) bestEntry.zoneNode.classList.remove("is-hot");
        if (chosen.zoneNode) chosen.zoneNode.classList.add("is-hot");
        bestEntry = chosen;
        positionGhost(bestEntry, false);
      }

      const distToBase = Math.hypot(pointerX - bestEntry.baseCx, pointerY - bestEntry.baseCy);
      const magnetStrength = Math.max(0, Math.min(1, 1 - distToBase / MAGNET_RADIUS));
      const pullFactor = magnetStrength > 0.3 ? (magnetStrength - 0.3) * 0.22 : 0;

      const pulledLeft = clampedLeft + (bestEntry.targetCx - centerX) * pullFactor;
      const pulledTop = clampedTop + (bestEntry.targetCy - centerY) * pullFactor;

      const tx = pulledLeft - startRect.left;
      const ty = pulledTop - startRect.top;

      tiltDeg = stepDockTilt(tiltDeg, pointerX - prevPointerX, dt, reducedMotion);
      prevPointerX = pointerX;

      const nextInnerTransform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${dragScaleStr}) rotate(${tiltDeg.toFixed(2)}deg)`;
      if (nextInnerTransform !== lastInnerTransform) {
        lastInnerTransform = nextInnerTransform;
        inner.style.transform = nextInnerTransform;
      }

      updateTether(pulledLeft + halfBarW, pulledTop + halfBarH, bestEntry.targetCx, bestEntry.targetCy);

      if (Math.abs(tiltDeg) > 0.05) {
        dragScheduler.schedule();
      }
    }

    function teardown(commit) {
      window.removeEventListener("pointermove", onMove, MOVE_LISTENER_OPTS);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onCancel);
      window.removeEventListener("resize", onResize, PASSIVE_LISTENER_OPTS);
      activeDragCleanup = null;

      if (pointerCaptured && activePointerId !== null && typeof dropScrim.releasePointerCapture === "function") {
        try {
          dropScrim.releasePointerCapture(activePointerId);
        } catch {
          // Ignore if browser already released capture
        }
        pointerCaptured = false;
      }

      if (!engaged) {
        dragScheduler.cancel();
        return;
      }
      if (commit) dragScheduler.flush();

      const dropRect = barEl.getBoundingClientRect();
      dragScheduler.cancel();
      engaged = false;
      dragging = false;
      emitDragEvent(false);

      ghost.classList.remove("is-instant");
      dropzones.classList.remove("is-dragging");
      tetherLine.style.opacity = "0";
      tetherEndDot.style.opacity = "0";
      if (bestEntry?.zoneNode) bestEntry.zoneNode.classList.remove("is-hot");

      const finalDock = commit ? bestEntry.dock : startDock;
      playFlipSettle(dropRect, finalDock, { fromScale: dragScale, pulse: commit });
      if (onDragEnd) onDragEnd(finalDock, commit);
    }

    const onMove = (mEv) => {
      pointerX = mEv.clientX;
      pointerY = mEv.clientY;
      if (!engaged) {
        if (Math.hypot(pointerX - startX, pointerY - startY) < threshold) return;
        engageDrag();
      }
      dragScheduler.schedule();
    };

    const onResize = () => {
      if (!engaged) return;
      syncViewportMetrics();
      positionGhost(bestEntry, true);
      dragScheduler.schedule();
    };

    const onUp = () => teardown(true);
    const onCancel = () => teardown(false);
    const onKeyDown = (kEv) => {
      if (kEv.key === "Escape") {
        kEv.preventDefault();
        kEv.stopPropagation();
        teardown(false);
      }
    };

    activeDragCleanup = () => teardown(false);
    window.addEventListener("pointermove", onMove, MOVE_LISTENER_OPTS);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onCancel, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onCancel);
    window.addEventListener("resize", onResize, PASSIVE_LISTENER_OPTS);
  }

  return {
    startDrag,
    animateDockTo,
    triggerLandedPulse,
    isDragging: () => dragging,
    destroy() {
      if (activeDragCleanup) activeDragCleanup();
      cancelSettleTimers();
      dropzones.remove();
    },
  };
}
