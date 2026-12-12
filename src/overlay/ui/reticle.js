import { el, clear } from "./dom-builder.js";
import { quickLabel } from "../core/dom.js";
import { inspectElementSource } from "../core/component-source.js";
import {
  roundPx,
  boxModelOf,
  marginBandsFor,
  paddingBandsFor,
  gapBandsFor,
  measureBetween,
} from "../core/geometry.js";
import { computeGridTrackOverlay, computeFlexOverlay } from "../core/workbench-engine.js";
import { createFrameScheduler } from "../core/raf.js";

export function createReticle(root) {
  const layer = el("div", { class: "rl-reticle-layer" });
  const layoutBox = el("div", { class: "rl-layout-overlay" });
  const bandsBox = el("div");
  const guidesBox = el("div");
  const groupBox = el("div");
  const reticle = el("div", { class: "rl-reticle", style: { display: "none" } }, [
    el("span", { class: "rl-bracket nw" }),
    el("span", { class: "rl-bracket ne" }),
    el("span", { class: "rl-bracket sw" }),
    el("span", { class: "rl-bracket se" }),
  ]);
  const loupe = el("div", { class: "rl-loupe", style: { display: "none" } });

  layer.appendChild(layoutBox);
  layer.appendChild(bandsBox);
  layer.appendChild(groupBox);
  layer.appendChild(reticle);
  layer.appendChild(guidesBox);
  layer.appendChild(loupe);
  root.appendChild(layer);

  let activeLayoutTarget = null;
  let layoutListenersBound = false;

  const layoutScheduler = createFrameScheduler(() => {
    if (activeLayoutTarget) renderLayoutOverlayNow(activeLayoutTarget);
  }, 60);

  function onLayoutViewportChange() {
    if (activeLayoutTarget) layoutScheduler.schedule();
  }

  function bindLayoutListeners() {
    if (layoutListenersBound) return;
    layoutListenersBound = true;
    window.addEventListener("scroll", onLayoutViewportChange, { passive: true, capture: true });
    window.addEventListener("resize", onLayoutViewportChange, { passive: true });
  }

  function unbindLayoutListeners() {
    if (!layoutListenersBound) return;
    layoutListenersBound = false;
    window.removeEventListener("scroll", onLayoutViewportChange, true);
    window.removeEventListener("resize", onLayoutViewportChange);
    layoutScheduler.cancel();
  }

  function clearLayoutOverlay() {
    activeLayoutTarget = null;
    unbindLayoutListeners();
    clear(layoutBox);
  }

  function renderLayoutOverlayNow(target) {
    clear(layoutBox);
    if (!target || !target.isConnected || typeof target.getBoundingClientRect !== "function") {
      return false;
    }
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    const cs = window.getComputedStyle(target);
    if (!cs) return false;
    const disp = String(cs.display || "").toLowerCase();
    const isGrid = disp === "grid" || disp === "inline-grid";
    const isFlex = disp === "flex" || disp === "inline-flex";
    if (!isGrid && !isFlex) return false;

    const styles = {
      gridTemplateColumns: cs.gridTemplateColumns,
      gridTemplateRows: cs.gridTemplateRows,
      flexDirection: cs.flexDirection,
      flexWrap: cs.flexWrap,
      justifyContent: cs.justifyContent,
      alignItems: cs.alignItems,
      gap: cs.gap,
      columnGap: cs.columnGap,
      rowGap: cs.rowGap,
      paddingTop: cs.paddingTop,
      paddingRight: cs.paddingRight,
      paddingBottom: cs.paddingBottom,
      paddingLeft: cs.paddingLeft,
      borderTopWidth: cs.borderTopWidth,
      borderRightWidth: cs.borderRightWidth,
      borderBottomWidth: cs.borderBottomWidth,
      borderLeftWidth: cs.borderLeftWidth,
    };

    const summaryTop = rect.top > 28 ? Math.round(rect.top - 24) : Math.round(rect.top + 4);
    const summaryLeft = Math.max(8, Math.min(window.innerWidth - 260, Math.round(rect.left)));

    if (isGrid) {
      const data = computeGridTrackOverlay(rect, styles);
      if (!data) return false;

      layoutBox.appendChild(
        el("div", {
          class: "rl-lo-frame is-grid",
          style: {
            left: `${Math.round(rect.left)}px`,
            top: `${Math.round(rect.top)}px`,
            width: `${Math.round(rect.width)}px`,
            height: `${Math.round(rect.height)}px`,
          },
        })
      );

      for (const col of data.columns) {
        if (col.width < 2 || col.height < 2) continue;
        const badgeText = col.width >= 68 ? `${col.index} · ${col.sizePx}px` : String(col.index);
        layoutBox.appendChild(
          el("div", {
            class: "rl-lo-track is-col",
            style: {
              left: `${col.left}px`,
              top: `${col.top}px`,
              width: `${col.width}px`,
              height: `${col.height}px`,
            },
          }, [
            col.width >= 26
              ? el("span", { class: "rl-lo-track-badge is-col", text: badgeText })
              : null,
          ])
        );
      }

      if (data.rows.length > 1) {
        for (const row of data.rows) {
          if (row.height < 2 || row.width < 2) continue;
          layoutBox.appendChild(
            el("div", {
              class: "rl-lo-track is-row",
              style: {
                left: `${row.left}px`,
                top: `${row.top}px`,
                width: `${row.width}px`,
                height: `${row.height}px`,
              },
            }, [
              row.height >= 26
                ? el("span", { class: "rl-lo-track-badge is-row", text: `R${row.index} · ${row.sizePx}px` })
                : null,
            ])
          );
        }
      }

      for (const g of data.colGaps) {
        layoutBox.appendChild(
          el("div", {
            class: "rl-lo-gap is-grid",
            text: g.width >= 16 && g.height >= 16 ? `${g.gapPx}` : "",
            style: {
              left: `${g.left}px`,
              top: `${g.top}px`,
              width: `${g.width}px`,
              height: `${g.height}px`,
            },
          })
        );
      }

      for (const g of data.rowGaps) {
        layoutBox.appendChild(
          el("div", {
            class: "rl-lo-gap is-grid",
            text: g.height >= 14 && g.width >= 24 ? `${g.gapPx}` : "",
            style: {
              left: `${g.left}px`,
              top: `${g.top}px`,
              width: `${g.width}px`,
              height: `${g.height}px`,
            },
          })
        );
      }

      layoutBox.appendChild(
        el("div", {
          class: "rl-lo-summary is-grid",
          text: data.summary,
          style: { left: `${summaryLeft}px`, top: `${summaryTop}px` },
        })
      );
      return true;
    }

    // Flex container overlay
    const childRects = Array.from(target.children || [])
      .filter((ch) => ch && ch.nodeType === 1 && typeof ch.getBoundingClientRect === "function")
      .map((ch) => ch.getBoundingClientRect());
    const data = computeFlexOverlay(rect, childRects, styles);
    if (!data) return false;

    layoutBox.appendChild(
      el("div", {
        class: "rl-lo-frame is-flex",
        style: {
          left: `${Math.round(rect.left)}px`,
          top: `${Math.round(rect.top)}px`,
          width: `${Math.round(rect.width)}px`,
          height: `${Math.round(rect.height)}px`,
        },
      })
    );

    if (data.crossLine) {
      layoutBox.appendChild(
        el("div", {
          class: `rl-lo-axis-line is-${data.crossLine.orientation}`,
          style: {
            left: `${data.crossLine.left}px`,
            top: `${data.crossLine.top}px`,
            width: `${Math.max(1, data.crossLine.width)}px`,
            height: `${Math.max(1, data.crossLine.height)}px`,
          },
        })
      );
    }

    for (const item of data.items) {
      layoutBox.appendChild(
        el("div", {
          class: "rl-lo-flex-item",
          style: {
            left: `${item.left}px`,
            top: `${item.top}px`,
            width: `${item.width}px`,
            height: `${item.height}px`,
          },
        })
      );
    }

    for (const g of data.gaps) {
      const showLbl = (g.width >= 14 && g.height >= 12) || (g.height >= 14 && g.width >= 12);
      layoutBox.appendChild(
        el("div", {
          class: "rl-lo-gap is-flex",
          text: showLbl ? `${g.gapPx}` : "",
          style: {
            left: `${g.left}px`,
            top: `${g.top}px`,
            width: `${g.width}px`,
            height: `${g.height}px`,
          },
        })
      );
    }

    const alignTag =
      data.alignItems && data.alignItems !== "normal" ? ` · ${data.alignItems}` : "";
    layoutBox.appendChild(
      el("div", {
        class: "rl-lo-summary is-flex",
        text: `${data.summary}${alignTag}`,
        style: { left: `${summaryLeft}px`, top: `${summaryTop}px` },
      })
    );
    return true;
  }

  function showLayoutOverlay(target) {
    if (!target || !target.isConnected) {
      clearLayoutOverlay();
      return false;
    }
    activeLayoutTarget = target;
    bindLayoutListeners();
    return renderLayoutOverlayNow(target);
  }

  function refreshLayoutOverlay() {
    if (!activeLayoutTarget) return false;
    return renderLayoutOverlayNow(activeLayoutTarget);
  }

  function hide() {
    reticle.style.display = "none";
    loupe.style.display = "none";
    clear(bandsBox);
    clear(guidesBox);
  }

  function renderBand(band, cls) {
    if (band.width < 1 || band.height < 1) return;
    const showVal = band.value >= 4 && ((band.width >= 18 && band.height >= 12) || (band.height >= 18 && band.width >= 12));
    bandsBox.appendChild(
      el("div", {
        class: `rl-band ${cls}`,
        text: showVal ? String(band.value) : "",
        style: {
          left: `${Math.round(band.left)}px`,
          top: `${Math.round(band.top)}px`,
          width: `${Math.round(band.width)}px`,
          height: `${Math.round(band.height)}px`,
        },
      })
    );
  }

  function showHover(target, opts = {}) {
    if (!target || typeof target.getBoundingClientRect !== "function") {
      hide();
      return;
    }
    const r = target.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      hide();
      return;
    }

    reticle.style.display = "block";
    reticle.classList.toggle("is-group", opts.mode === "group");
    reticle.style.left = `${Math.round(r.left)}px`;
    reticle.style.top = `${Math.round(r.top)}px`;
    reticle.style.width = `${Math.round(r.width)}px`;
    reticle.style.height = `${Math.round(r.height)}px`;

    // Dual-row optical Loupe HUD
    clear(loupe);
    const label = quickLabel(target);
    const source = inspectElementSource(target);
    const comp = source?.component || "";
    const shortLoc = source?.shortLocation || "";
    const cs = window.getComputedStyle(target);
    const fontSize = cs ? cs.fontSize : "";
    const dims = `${roundPx(r.width)} × ${roundPx(r.height)} px`;

    const row1 = el("div", { class: "rl-loupe-row1" }, [
      el("span", { text: label }),
      comp ? el("span", { class: "rl-loupe-comp", text: `· <${comp}>` }) : null,
    ]);
    const row2 = el("div", { class: "rl-loupe-row2" }, [
      shortLoc ? el("span", { class: "rl-loupe-src", text: shortLoc }) : null,
      source?.rsc ? el("span", { class: "rl-loupe-rsc", text: "RSC" }) : null,
      el("span", { text: dims }),
      fontSize ? el("span", { text: `· ${fontSize}` }) : null,
    ]);
    loupe.appendChild(row1);
    loupe.appendChild(row2);
    loupe.style.display = "flex";

    const loupeH = 46;
    const row1Chars = label.length + (comp ? comp.length + 5 : 0);
    const row2Chars = dims.length + (fontSize ? fontSize.length + 3 : 0) + (shortLoc ? shortLoc.length + 4 : 0) + (source?.rsc ? 5 : 0);
    const loupeW = Math.min(390, Math.max(160, Math.max(row1Chars, row2Chars) * 6.9 + 28));
    let lx = r.left;
    let ly = r.top - loupeH - 8;
    if (ly < 8) ly = r.bottom + 8;
    if (ly + loupeH > window.innerHeight - 8) ly = Math.max(8, r.top + 8);
    if (lx + loupeW > window.innerWidth - 8) lx = Math.max(8, window.innerWidth - loupeW - 8);
    if (lx < 8) lx = 8;
    loupe.style.left = `${Math.round(lx)}px`;
    loupe.style.top = `${Math.round(ly)}px`;

    // Box-Model overlay bands when rulerOn or adjust mode
    clear(bandsBox);
    if (opts.rulerOn || opts.mode === "adjust") {
      const bm = boxModelOf(target);
      if (bm) {
        for (const b of marginBandsFor(r, bm)) renderBand(b, "rl-band-margin");
        for (const b of paddingBandsFor(r, bm)) renderBand(b, "rl-band-padding");
        for (const b of gapBandsFor(target, bm)) renderBand(b, "rl-band-gap");
      }
    }

    // Alt-hold Figma-style spacing guides against reference element
    clear(guidesBox);
    if (opts.measureRef && opts.measureRef !== target && typeof opts.measureRef.getBoundingClientRect === "function") {
      const refRect = opts.measureRef.getBoundingClientRect();
      const segs = measureBetween(r, refRect);
      for (const seg of segs) {
        if (seg.axis === "h") {
          const w = Math.max(1, seg.end - seg.start);
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide",
              style: { left: `${Math.round(seg.start)}px`, top: `${Math.round(seg.y)}px`, width: `${Math.round(w)}px`, height: "1.5px" },
            })
          );
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide-label",
              text: `${seg.distance}px`,
              style: { left: `${Math.round((seg.start + seg.end) / 2)}px`, top: `${Math.round(seg.y)}px` },
            })
          );
        } else {
          const h = Math.max(1, seg.end - seg.start);
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide",
              style: { left: `${Math.round(seg.x)}px`, top: `${Math.round(seg.start)}px`, width: "1.5px", height: `${Math.round(h)}px` },
            })
          );
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide-label",
              text: `${seg.distance}px`,
              style: { left: `${Math.round(seg.x)}px`, top: `${Math.round((seg.start + seg.end) / 2)}px` },
            })
          );
        }
      }
    }
  }

  function renderGroupSelection(elements = []) {
    clear(groupBox);
    elements.forEach((node, i) => {
      if (!node || typeof node.getBoundingClientRect !== "function") return;
      const r = node.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      groupBox.appendChild(
        el("div", {
          class: "rl-group-outline",
          style: {
            left: `${Math.round(r.left)}px`,
            top: `${Math.round(r.top)}px`,
            width: `${Math.round(r.width)}px`,
            height: `${Math.round(r.height)}px`,
          },
        }, [el("span", { class: "rl-group-index", text: String(i + 1) })])
      );
    });
  }

  function pulseElement(target, variant = "") {
    if (!target || typeof target.getBoundingClientRect !== "function") return;
    const r = target.getBoundingClientRect();
    const ring = el("div", {
      class: variant === "fix" ? "rl-radar-ring is-fix" : "rl-radar-ring",
      style: {
        left: `${Math.round(r.left - 4)}px`,
        top: `${Math.round(r.top - 4)}px`,
        width: `${Math.round(r.width + 8)}px`,
        height: `${Math.round(r.height + 8)}px`,
      },
    });
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 880);
  }

  return {
    showHover,
    hide,
    showLayoutOverlay,
    refreshLayoutOverlay,
    clearLayoutOverlay,
    renderGroupSelection,
    pulseElement,
    destroy() {
      clearLayoutOverlay();
      layer.remove();
    },
  };
}
