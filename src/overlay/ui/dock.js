import { el, clear, svgIcon } from "./dom-builder.js";
import { formatHotkey } from "../core/hotkeys.js";
import { createMagneticDockController } from "./magnetic-dock.js";
import { REPRO_DURATION_PRESETS, supportsTabVideoCapture } from "../core/repro-recorder.js";
import {
  ZOOM_PRESETS,
  isEnvSimActive,
  formatSimStateSummary,
} from "../core/state-simulator.js";

export function createDock(root, { store, t, actions }) {
  const wrap = el("div", { class: "rl-dock-wrap" });
  const inner = el("div", { class: "rl-dock-inner" });
  const ribbonSlot = el("div", { class: "rl-ribbon-slot" });
  const dockEl = el("div", {
    class: "rl-dock",
    role: "toolbar",
    "aria-label": t("toolbarAria", "Redline Atelier Toolbar"),
  });
  inner.appendChild(ribbonSlot);
  inner.appendChild(dockEl);
  wrap.appendChild(inner);
  root.appendChild(wrap);

  const puck = el("button", {
    class: "rl-puck",
    type: "button",
    style: { display: "none" },
    onClick: () => actions.setMinimized(false),
  });
  root.appendChild(puck);

  let vpMenu = null;
  let vpAnchorBtn = null;
  let hudRefs = null;
  let dockRecTimerEl = null;
  let lastDockRenderKey = "";

  function closeVpMenu() {
    if (vpMenu) {
      vpMenu.remove();
      vpMenu = null;
    }
  }

  const magnetic = createMagneticDockController(root, {
    wrap,
    inner,
    barEl: dockEl,
    getDock: () => store.getState().settings.dock,
    setDock: (nextDock) => actions.setDock(nextDock),
    defaultDock: "bottom-center",
    t,
    onDragStart: () => {
      closeVpMenu();
      if (store.getState().viewportMenuOpen) {
        store.setState({ viewportMenuOpen: false });
      }
    },
  });

  dockEl.addEventListener("pointerdown", (ev) => {
    if (ev.target === dockEl || ev.target.closest(".rl-brand-mark")) {
      magnetic.startDrag(ev, { immediate: false });
    }
  });

  function updateReproHudInPlace(state) {
    if (!hudRefs) return;
    const durMs = Math.max(3000, Number(state.reproDurationMs) || 5000);
    const elapsedMs = Math.max(0, Math.min(durMs, Number(state.reproElapsedMs) || 0));
    const pct = Math.min(100, Math.round((elapsedMs / durMs) * 100));
    const counts = state.reproCounts || { interactions: 0, errors: 0, failedNet: 0, hasTabClip: false };

    hudRefs.timerEl.textContent = `${(elapsedMs / 1000).toFixed(1)}s / ${Math.round(durMs / 1000)}s`;
    hudRefs.progressFill.style.width = `${pct}%`;

    for (const item of hudRefs.presetBtns) {
      item.btn.classList.toggle("is-active", durMs === item.ms);
    }

    hudRefs.actCountEl.textContent = t("reproLiveAct", "{n} act", { n: counts.interactions || 0 });
    if (counts.errors > 0) {
      hudRefs.errCountEl.textContent = `· ${counts.errors} err`;
      hudRefs.errCountEl.style.display = "";
    } else {
      hudRefs.errCountEl.style.display = "none";
    }
    if (counts.failedNet > 0) {
      hudRefs.netCountEl.textContent = `· ${counts.failedNet} net`;
      hudRefs.netCountEl.style.display = "";
    } else {
      hudRefs.netCountEl.style.display = "none";
    }

    if (hudRefs.clipBtn && hudRefs.clipLabelEl) {
      hudRefs.clipBtn.classList.toggle("is-clip-on", Boolean(counts.hasTabClip));
      hudRefs.clipLabelEl.textContent = counts.hasTabClip
        ? t("reproClipOn", "Clip ON")
        : t("reproAddClip", "+ Clip");
    }
    if (dockRecTimerEl) {
      dockRecTimerEl.textContent = `${(elapsedMs / 1000).toFixed(1)}s`;
    }
  }

  function renderRibbon(state) {
    const {
      mode,
      rulerOn,
      groupSelection,
      viewportWidth,
      reproRecording,
    } = state;

    if (reproRecording) {
      if (hudRefs && hudRefs.rootEl.isConnected) {
        updateReproHudInPlace(state);
        return;
      }
      clear(ribbonSlot);
      const presetBtns = REPRO_DURATION_PRESETS.map((ms) => {
        const btn = el("button", {
          class: "rl-repro-preset",
          type: "button",
          text: `${Math.round(ms / 1000)}s`,
          onClick: () => actions.setReproDuration(ms),
        });
        return { ms, btn };
      });
      const presetWrap = el(
        "div",
        { class: "rl-repro-presets", role: "group", "aria-label": t("reproDurationAria", "Clip duration") },
        presetBtns.map((p) => p.btn)
      );

      const timerEl = el("span", { class: "rl-repro-timer rl-mono" });
      const actCountEl = el("span");
      const errCountEl = el("span", { class: "is-danger", style: { display: "none" } });
      const netCountEl = el("span", { class: "is-danger", style: { display: "none" } });
      const progressFill = el("div", { class: "rl-repro-progress-fill" });

      const canTabClip = supportsTabVideoCapture();
      const clipLabelEl = canTabClip ? el("span") : null;
      const clipBtn = canTabClip
        ? el(
            "button",
            {
              class: "rl-ribbon-action",
              type: "button",
              title: t("reproTabClipTitle", "Optionally record browser tab video clip"),
              onClick: () => actions.enableReproTabClip(),
            },
            [svgIcon("video", 12), clipLabelEl]
          )
        : null;

      const hud = el("div", { class: "rl-ribbon rl-repro-hud", role: "status", "aria-live": "polite" }, [
        el("div", { class: "rl-repro-hud-row" }, [
          el("span", { class: "rl-rec-indicator" }, [
            el("span", { class: "rl-rec-dot" }),
            el("span", { text: "REC" }),
          ]),
          timerEl,
          presetWrap,
          el("span", { class: "rl-repro-live-counts rl-mono" }, [actCountEl, errCountEl, netCountEl]),
          clipBtn,
          el(
            "button",
            {
              class: "rl-ribbon-action is-primary",
              type: "button",
              onClick: () => actions.stopReproRecording(),
            },
            [svgIcon("stop", 11), el("span", { text: t("reproStopAttach", "Stop & Attach") })]
          ),
          el("button", {
            class: "rl-ribbon-action",
            type: "button",
            title: t("cancel", "Cancel"),
            text: "Esc",
            onClick: () => actions.cancelReproRecording(),
          }),
        ]),
        el("div", { class: "rl-repro-progress-track" }, [progressFill]),
      ]);
      hudRefs = {
        rootEl: hud,
        timerEl,
        presetBtns,
        actCountEl,
        errCountEl,
        netCountEl,
        clipBtn,
        clipLabelEl,
        progressFill,
      };
      ribbonSlot.appendChild(hud);
      updateReproHudInPlace(state);
      return;
    }

    hudRefs = null;
    clear(ribbonSlot);
    if (state.viewportMenuOpen) return;

    let tag = "";
    let hint = "";
    let extraBtn = null;

    if (mode === "repro-pick") {
      tag = t("modeReproPick", "Attach Repro");
      hint = t("hintReproPick", "Click any element to attach the captured micro-repro · Esc cancels");
    } else if (mode === "reference-snap") {
      tag = t("modeRefSnap", "Align Mockup");
      hint = t("hintRefSnap", "Click any element to align the reference overlay over it · Esc cancels");
    } else if (mode === "comment") {
      tag = t("modeComment", "Comment");
      hint = t("hintComment", "Click any element to drop a pin · Hold Alt to measure");
    } else if (mode === "adjust") {
      tag = t("modeAdjust", "Style Workbench");
      hint = t("hintAdjust", "Click an element to inspect Box Model, Tokens & CSS");
    } else if (mode === "group") {
      tag = `${t("modeGroup", "Group")} (${groupSelection.length})`;
      hint = t("hintGroup", "Select multiple elements, then annotate them together");
      if (groupSelection.length >= 2) {
        extraBtn = el("button", {
          class: "rl-ribbon-action is-primary",
          type: "button",
          text: t("groupConfirm", "Comment on {n}", { n: groupSelection.length }),
          onClick: () => actions.confirmGroup(),
        });
      }
    } else if (mode === "draw") {
      tag = t("modeDraw", "Draw Studio");
      hint = t("hintDraw", "Sketch callouts · Hold Shift for 15° snap · Esc to exit");
    } else if (mode === "audit") {
      tag = t("modeAudit", "A11y Audit");
      hint = t("hintAudit", "Review contrast, alt text, tap targets & overflow");
    } else if (rulerOn) {
      tag = t("ruler", "Optical Ruler");
      hint = t("hintRuler", "Hover elements to inspect Margin, Padding & Flex Gaps");
    } else if (isEnvSimActive(state.envSim) || viewportWidth) {
      const simSummary = formatSimStateSummary(state.envSim);
      const parts = [];
      if (viewportWidth) parts.push(`${viewportWidth}px`);
      if (simSummary) parts.push(simSummary);
      const reflow = state.envReflow || { clippedCount: 0, horizontalOverflowPx: 0 };
      if (reflow.clippedCount > 0) {
        parts.push(t("simClippedShort", "{n} clipped", { n: reflow.clippedCount }));
      }
      tag = t("simRibbonTag", "State Sim");
      hint = parts.join(" · ");
      extraBtn = el("button", {
        class: "rl-ribbon-action",
        type: "button",
        text: t("reset", "Reset"),
        onClick: () => actions.resetAllSimulations(),
      });
    } else {
      return;
    }

    const bar = el("div", { class: "rl-ribbon" }, [
      el("span", { class: "rl-ribbon-tag", text: tag }),
      el("span", { class: "rl-ribbon-sep", text: "·" }),
      el("span", { class: "rl-ribbon-hint", text: hint }),
      extraBtn,
      mode !== "idle" || rulerOn
        ? el("button", {
            class: "rl-ribbon-action",
            type: "button",
            text: "Esc",
            onClick: () => actions.exitMode(),
          })
        : null,
    ]);
    ribbonSlot.appendChild(bar);
  }

  function renderVpMenu(state) {
    closeVpMenu();
    if (!state.viewportMenuOpen || !vpAnchorBtn || magnetic.isDragging()) return;
    const rect = vpAnchorBtn.getBoundingClientRect();
    const isTop = state.settings.dock.startsWith("top");
    const env = state.envSim || { colorScheme: "auto", zoom: 1, textSpacing: false, reducedMotion: false };
    const reflow = state.envReflow || { horizontalOverflowPx: 0, clippedCount: 0, clipped: [] };
    const anySimActive = Boolean(state.viewportWidth || isEnvSimActive(env));

    const menu = el("div", {
      class: "rl-vp-menu is-env-studio",
      role: "dialog",
      "aria-label": t("simStudioTitle", "States & WCAG Simulator"),
    });

    // Header
    menu.appendChild(
      el("div", { class: "rl-env-head" }, [
        el("span", { class: "rl-env-title", text: t("simStudioTitle", "States & WCAG Simulator") }),
        anySimActive
          ? el("button", {
              class: "rl-env-reset-btn",
              type: "button",
              text: t("reset", "Reset"),
              onClick: () => actions.resetAllSimulations(),
            })
          : null,
      ])
    );

    // 1. Page Color Scheme (Auto | Light | Dark)
    const schemeRow = el("div", { class: "rl-env-seg", role: "group", "aria-label": t("simColorSchemeLabel", "Page color scheme") });
    for (const sc of [
      { id: "auto", label: t("simSchemeAutoOpt", "Auto") },
      { id: "light", label: t("simSchemeLight", "Light") },
      { id: "dark", label: t("simSchemeDark", "Dark") },
    ]) {
      schemeRow.appendChild(
        el("button", {
          class: `rl-env-seg-btn${env.colorScheme === sc.id ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(env.colorScheme === sc.id),
          text: sc.label,
          onClick: () => actions.updateEnvSim({ colorScheme: sc.id }),
        })
      );
    }
    const schemeMeta =
      env.colorScheme !== "auto"
        ? state.envSchemeRules > 0
          ? t("simSchemeRulesApplied", "{n} native @media rule(s) active", { n: state.envSchemeRules })
          : t("simSchemeTokenApplied", "color-scheme & root theme active")
        : "";
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("div", { class: "rl-env-label-row" }, [
          el("span", { class: "rl-env-label", text: t("simColorSchemeLabel", "Page Color Scheme") }),
          schemeMeta ? el("span", { class: "rl-env-meta", text: schemeMeta }) : null,
        ]),
        schemeRow,
      ])
    );

    // 2. Zoom / Resize Text (WCAG 1.4.4)
    const zoomRow = el("div", { class: "rl-env-seg", role: "group", "aria-label": t("simZoomLabel", "Page Zoom (WCAG 1.4.4)") });
    for (const z of ZOOM_PRESETS) {
      zoomRow.appendChild(
        el("button", {
          class: `rl-env-seg-btn rl-mono${env.zoom === z ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(env.zoom === z),
          text: `${Math.round(z * 100)}%`,
          onClick: () => actions.updateEnvSim({ zoom: z }),
        })
      );
    }
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("div", { class: "rl-env-label-row" }, [
          el("span", { class: "rl-env-label", text: t("simZoomLabel", "Zoom / Reflow") }),
          el("span", { class: "rl-env-meta rl-mono", text: "WCAG 1.4.4" }),
        ]),
        zoomRow,
      ])
    );

    // 3. WCAG 1.4.12 Text Spacing & Reduced Motion toggles
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("button", {
          class: `rl-env-toggle-row${env.textSpacing ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(Boolean(env.textSpacing)),
          onClick: () => actions.updateEnvSim({ textSpacing: !env.textSpacing }),
        }, [
          el("div", { class: "rl-env-toggle-copy" }, [
            el("span", { class: "rl-env-toggle-title", text: t("simTextSpacingTitle", "Text Spacing (WCAG 1.4.12)") }),
            el("span", { class: "rl-env-toggle-sub rl-mono", text: "1.5× line · 0.12em · 0.16em word" }),
          ]),
          el("span", { class: "rl-env-switch", text: env.textSpacing ? t("toggleOn", "On") : t("toggleOff", "Off") }),
        ]),
        el("button", {
          class: `rl-env-toggle-row${env.reducedMotion ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(Boolean(env.reducedMotion)),
          onClick: () => actions.updateEnvSim({ reducedMotion: !env.reducedMotion }),
        }, [
          el("div", { class: "rl-env-toggle-copy" }, [
            el("span", { class: "rl-env-toggle-title", text: t("simReducedMotionTitle", "Reduced Motion") }),
            el("span", { class: "rl-env-toggle-sub rl-mono", text: "prefers-reduced-motion: reduce" }),
          ]),
          el("span", { class: "rl-env-switch", text: env.reducedMotion ? t("toggleOn", "On") : t("toggleOff", "Off") }),
        ]),
      ])
    );

    // 4. Live Reflow & Clipping Diagnostics (when Zoom > 100%, Text Spacing, or Viewport Width active)
    if (env.zoom > 1 || env.textSpacing || state.viewportWidth) {
      const hasIssues = reflow.clippedCount > 0 || reflow.horizontalOverflowPx > 0;
      const diagChildren = [
        el("div", { class: "rl-env-diag-head" }, [
          el("span", {
            class: `rl-env-diag-status${hasIssues ? " is-warn" : " is-ok"}`,
            text: hasIssues
              ? t("simReflowIssues", "{c} clipped · {x}px horiz. overflow", {
                  c: reflow.clippedCount,
                  x: reflow.horizontalOverflowPx,
                })
              : t("simReflowClean", "Clean reflow · 0 clipped"),
          }),
          el("button", {
            class: "rl-env-link-btn",
            type: "button",
            text: t("simOpenAudit", "A11y Audit"),
            onClick: () => {
              store.setState({ viewportMenuOpen: false });
              actions.toggleMode("audit");
            },
          }),
        ]),
      ];
      if (Array.isArray(reflow.clipped) && reflow.clipped.length > 0) {
        const list = el("div", { class: "rl-env-clipped-list" });
        for (const item of reflow.clipped.slice(0, 3)) {
          list.appendChild(
            el("button", {
              class: "rl-env-clipped-item",
              type: "button",
              title: item.selector,
              onMouseenter: () => item.element && actions.highlightElement(item.element),
              onMouseleave: () => actions.clearHighlight(),
              onClick: () => {
                store.setState({ viewportMenuOpen: false });
                if (item.element) {
                  item.element.scrollIntoView({ behavior: "smooth", block: "center" });
                  actions.pulseElement(item.element);
                  actions.openStyleWorkbench(item.element);
                }
              },
            }, [
              el("span", { class: "rl-env-clipped-lbl rl-mono", text: item.label }),
              el("span", {
                class: "rl-env-clipped-ov rl-mono",
                text: item.overflowY > 0 ? `+${item.overflowY}px Y` : `+${item.overflowX}px X`,
              }),
            ])
          );
        }
        diagChildren.push(list);
      }
      menu.appendChild(el("div", { class: "rl-env-diag" }, diagChildren));
    }

    // 5. Responsive Viewport Width Presets
    const vpSeg = el("div", { class: "rl-env-vp-grid", role: "group", "aria-label": t("viewportLabel", "Preview width") });
    const presets = [
      { label: "100%", width: null },
      ...state.settings.viewportPresets.map((w) => ({ label: `${w}`, width: w })),
    ];
    for (const p of presets) {
      const selected = state.viewportWidth === p.width;
      vpSeg.appendChild(
        el("button", {
          class: `rl-env-seg-btn rl-mono${selected ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(selected),
          text: p.label,
          onClick: () => actions.setViewport(p.width),
        })
      );
    }
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("div", { class: "rl-env-label-row" }, [
          el("span", { class: "rl-env-label", text: t("viewportLabel", "Preview Width") }),
          el("span", { class: "rl-env-meta rl-mono", text: state.viewportWidth ? `${state.viewportWidth}px` : "100%" }),
        ]),
        vpSeg,
      ])
    );

    const menuW = Math.min(308, window.innerWidth - 20);
    const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.left + rect.width / 2 - menuW / 2));
    menu.style.width = `${Math.round(menuW)}px`;
    menu.style.left = `${Math.round(left)}px`;
    if (isTop) {
      menu.style.top = `${Math.round(rect.bottom + 8)}px`;
    } else {
      menu.style.bottom = `${Math.round(window.innerHeight - rect.top + 8)}px`;
    }

    vpMenu = menu;
    root.appendChild(menu);
  }

  function themeDisplayName(theme) {
    if (theme === "light") return t("themeLight", "Light");
    if (theme === "hc") return t("themeContrast", "High contrast");
    return t("themeDark", "Dark");
  }

  function render() {
    if (magnetic.isDragging()) return;
    const state = store.getState();
    const { settings, mode, rulerOn, pinsHidden, minimized, pins, baselines, activeDiffId, ledgerOpen, viewportWidth } = state;
    const openCount = pins.filter((p) => !p.resolved && p.kind !== "draw").length;
    const baselineCount = Array.isArray(baselines) ? baselines.length : 0;

    dockEl.setAttribute("aria-label", t("toolbarAria", "Redline Atelier Toolbar"));

    if (minimized) {
      hudRefs = null;
      dockRecTimerEl = null;
      lastDockRenderKey = "";
      wrap.style.display = "none";
      closeVpMenu();
      clear(puck);
      puck.style.display = "flex";
      puck.setAttribute("title", t("toolbarHiddenTitle", "Show toolbar"));
      puck.appendChild(el("span", { class: "rl-brand-mark" }, [svgIcon("brand", 13)]));
      puck.appendChild(el("span", { text: "Redline" }));
      if (openCount > 0) {
        puck.appendChild(el("span", { class: "rl-count", text: String(openCount) }));
      }
      return;
    }

    puck.style.display = "none";
    wrap.style.display = "flex";
    wrap.dataset.dock = settings.dock;

    renderRibbon(state);

    const dockKey = JSON.stringify([
      settings.dock,
      settings.theme,
      settings.language,
      settings.hotkeys,
      mode,
      rulerOn,
      pinsHidden,
      openCount,
      baselineCount,
      activeDiffId,
      ledgerOpen,
      viewportWidth,
      state.viewportMenuOpen,
      state.reproRecording,
      state.referenceOpen,
      state.referenceActive,
      state.referenceLocked,
      state.envSim,
      state.envSchemeRules,
      state.envReflow?.clippedCount || 0,
      state.envReflow?.horizontalOverflowPx || 0,
    ]);
    if (dockKey === lastDockRenderKey && dockEl.childElementCount > 0) {
      if (state.reproRecording && dockRecTimerEl) {
        dockRecTimerEl.textContent = `${((state.reproElapsedMs || 0) / 1000).toFixed(1)}s`;
      }
      return;
    }
    lastDockRenderKey = dockKey;
    dockRecTimerEl = null;
    clear(dockEl);

    const grip = el(
      "button",
      {
        class: "rl-grip",
        type: "button",
        title: t("dragDock", "Drag to move toolbar · Double-click to recenter"),
        "aria-label": t("toolbarMoveAria", "Move toolbar"),
      },
      [svgIcon("grip", 14)]
    );
    grip.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      magnetic.startDrag(ev, { immediate: true });
    });
    grip.addEventListener("dblclick", (ev) => {
      ev.preventDefault();
      magnetic.animateDockTo("bottom-center");
    });

    const brand = el(
      "div",
      {
        class: "rl-brand-mark",
        title: t("dragDockBrand", "Redline Atelier · Drag to move"),
      },
      [svgIcon("brand", 14)]
    );

    const hk = settings.hotkeys;
    const recBtnText = el("span", {
      class: "rl-btn-text",
      text: state.reproRecording
        ? `${((state.reproElapsedMs || 0) / 1000).toFixed(1)}s`
        : t("reproTool", "Repro"),
    });
    if (state.reproRecording) {
      dockRecTimerEl = recBtnText;
    }

    const primaryTrack = el(
      "div",
      { class: "rl-seg-track", role: "group", "aria-label": t("primaryToolsAria", "Primary Tools") },
      [
        toolBtn({
          icon: "comment",
          label: t("commentTool", "Comment"),
          kbd: formatHotkey(hk.comment),
          active: mode === "comment",
          title: `${t("commentTool", "Comment")} (${formatHotkey(hk.comment)})`,
          onClick: () => actions.toggleMode("comment"),
        }),
        toolBtn({
          icon: "sliders",
          label: t("adjustTool", "Style"),
          kbd: formatHotkey(hk.adjust),
          active: mode === "adjust",
          title: `${t("modeAdjust", "Style Workbench")} (${formatHotkey(hk.adjust)})`,
          onClick: () => actions.toggleMode("adjust"),
        }),
        toolBtn({
          icon: "draw",
          label: t("drawTool", "Draw"),
          kbd: formatHotkey(hk.draw),
          active: mode === "draw",
          title: `${t("modeDraw", "Draw Studio")} (${formatHotkey(hk.draw)})`,
          onClick: () => actions.toggleMode("draw"),
        }),
        el(
          "button",
          {
            class: `rl-tool-btn rl-rec-btn${state.reproRecording ? " is-recording" : mode === "repro-pick" ? " is-active" : ""}`,
            type: "button",
            title: state.reproRecording
              ? `${t("reproStopAttach", "Stop & Attach")} (${formatHotkey(hk.repro || "b")})`
              : `${t("toolReproTitle", "Record Bug Micro-Repro (3–8s + Trace)")} (${formatHotkey(hk.repro || "b")})`,
            "aria-label": state.reproRecording
              ? t("reproStopAttach", "Stop & Attach")
              : t("toolReproTitle", "Record Bug Micro-Repro (3–8s + Trace)"),
            "aria-pressed": String(Boolean(state.reproRecording || mode === "repro-pick")),
            onClick: () => {
              if (state.reproRecording) {
                actions.stopReproRecording();
              } else {
                actions.startReproRecording();
              }
            },
          },
          [
            state.reproRecording
              ? el("span", { class: "rl-rec-dot" })
              : svgIcon("record", 15),
            recBtnText,
            !state.reproRecording
              ? el("span", { class: "rl-kbd", text: formatHotkey(hk.repro || "b") })
              : null,
          ]
        ),
      ]
    );

    const groupBtn = toolBtn({
      icon: "group",
      iconOnly: true,
      active: mode === "group",
      title: `${t("toolGroup", "Multi-element group")} (${formatHotkey(hk.group)})`,
      onClick: () => actions.toggleMode("group"),
    });
    const rulerBtn = toolBtn({
      icon: "ruler",
      iconOnly: true,
      passive: rulerOn,
      title: `${t("toolRuler", "Optical Box-Model Ruler")} (${formatHotkey(hk.ruler)})`,
      onClick: () => actions.toggleRuler(),
    });
    const auditBtn = toolBtn({
      icon: "audit",
      iconOnly: true,
      active: mode === "audit",
      title: `${t("toolAudit", "Page A11y & Overflow Audit")} (${formatHotkey(hk.audit)})`,
      onClick: () => actions.toggleMode("audit"),
    });

    const refBtn = toolBtn({
      icon: "layers",
      iconOnly: true,
      active: Boolean(state.referenceOpen || mode === "reference-snap"),
      passive: Boolean(!state.referenceOpen && state.referenceActive),
      title: `${t("toolReference", "Figma / Reference Overlay (Onion-Skin)")} (${formatHotkey(hk.reference || "o")})`,
      onClick: () => actions.toggleReferenceOverlay(),
    });
    if (state.referenceActive) {
      refBtn.classList.add("has-ref-active");
    }

    const ledgerBtn = el(
      "button",
      {
        class: `rl-tool-btn has-count${ledgerOpen ? " is-passive" : ""}`,
        type: "button",
        title: `${t("toolLedger", "Pin Ledger")} (${formatHotkey(hk.ledger)})`,
        "aria-label": `${t("toolLedger", "Pin Ledger")} (${openCount})`,
        "aria-pressed": String(Boolean(ledgerOpen)),
        onClick: () => actions.toggleLedger(),
      },
      [svgIcon("ledger", 15), el("span", { class: "rl-count", text: String(openCount) })]
    );

    const diffBtn =
      baselineCount > 0
        ? el(
            "button",
            {
              class: `rl-tool-btn has-count has-diff-ready${activeDiffId ? " is-active" : ""}`,
              type: "button",
              title: t("toolVisualDiff", "Before / After Visual Diff ({n} baseline)", { n: baselineCount }),
              "aria-label": t("toolVisualDiff", "Before / After Visual Diff ({n} baseline)", { n: baselineCount }),
              "aria-pressed": String(Boolean(activeDiffId)),
              onClick: () => actions.toggleVisualDiff(),
            },
            [svgIcon("compare", 15), el("span", { class: "rl-count is-diff", text: String(baselineCount) })]
          )
        : null;

    const envActive = isEnvSimActive(state.envSim);
    const vpShortTag = state.envSim?.zoom > 1
      ? `${Math.round(state.envSim.zoom * 100)}%`
      : state.envSim?.textSpacing
        ? "1.4.12"
        : state.envSim?.colorScheme && state.envSim.colorScheme !== "auto"
          ? state.envSim.colorScheme === "dark" ? t("simSchemeDark", "Dark") : t("simSchemeLight", "Light")
          : viewportWidth
            ? `${viewportWidth}`
            : "";

    vpAnchorBtn = toolBtn({
      icon: "viewport",
      iconOnly: !vpShortTag,
      label: vpShortTag,
      passive: Boolean(viewportWidth || envActive || state.viewportMenuOpen),
      title: `${t("simStudioTitle", "States & WCAG Simulator")} (${formatHotkey(hk.states || "s")})`,
      onClick: () => actions.toggleEnvMenu(),
    });

    const themeIcon =
      settings.theme === "light" ? "themeLight" : settings.theme === "hc" ? "themeHc" : "themeDark";
    const themeBtn = toolBtn({
      icon: themeIcon,
      iconOnly: true,
      title: t("toolThemeCycle", "Theme: {theme} (click to cycle)", {
        theme: themeDisplayName(settings.theme),
      }),
      onClick: () => actions.cycleTheme(),
    });

    const hideBtn = toolBtn({
      icon: pinsHidden ? "eyeOff" : "eye",
      iconOnly: true,
      passive: pinsHidden,
      title: `${t("eyeTitle", "Show/hide pins")} (${formatHotkey(hk.hidePins)})`,
      onClick: () => actions.togglePinsHidden(),
    });

    const minBtn = toolBtn({
      icon: "minimize",
      iconOnly: true,
      title: t("toolbarHideTitle", "Hide toolbar"),
      onClick: () => actions.setMinimized(true),
    });

    dockEl.appendChild(grip);
    dockEl.appendChild(brand);
    dockEl.appendChild(primaryTrack);
    dockEl.appendChild(el("span", { class: "rl-divider" }));
    dockEl.appendChild(groupBtn);
    dockEl.appendChild(rulerBtn);
    dockEl.appendChild(auditBtn);
    dockEl.appendChild(refBtn);
    dockEl.appendChild(ledgerBtn);
    if (diffBtn) dockEl.appendChild(diffBtn);
    dockEl.appendChild(el("span", { class: "rl-divider" }));
    dockEl.appendChild(vpAnchorBtn);
    dockEl.appendChild(themeBtn);
    dockEl.appendChild(hideBtn);
    dockEl.appendChild(minBtn);

    renderVpMenu(state);
  }

  function toolBtn({ icon, label, kbd, iconOnly, active, passive, title, onClick }) {
    const classes = ["rl-tool-btn"];
    if (iconOnly) classes.push("is-icon");
    if (active) classes.push("is-active");
    else if (passive) classes.push("is-passive");

    return el(
      "button",
      {
        class: classes.join(" "),
        type: "button",
        title: title || label || "",
        "aria-label": title || label || icon,
        "aria-pressed": String(Boolean(active || passive)),
        onClick,
      },
      [
        svgIcon(icon, 15),
        !iconOnly && label ? el("span", { class: "rl-btn-text", text: label }) : null,
        !iconOnly && kbd ? el("span", { class: "rl-kbd", text: kbd }) : null,
      ]
    );
  }

  const unsub = store.subscribe(render);
  render();

  return {
    render,
    closeVpMenu,
    animateDockTo: (target) => magnetic.animateDockTo(target),
    isDragging: () => magnetic.isDragging(),
    destroy() {
      magnetic.destroy();
      unsub();
      closeVpMenu();
      wrap.remove();
      puck.remove();
    },
  };
}
