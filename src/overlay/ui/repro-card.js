import { el, clear, svgIcon, copyText } from "./dom-builder.js";
import {
  formatReproOffset,
  formatReproMarkdown,
  summarizeRepro,
} from "../core/repro-recorder.js";

function isIssueEvent(ev) {
  if (!ev) return false;
  if (ev.kind === "error") return true;
  if (ev.kind === "console" && (ev.level === "error" || ev.level === "warn")) return true;
  if (ev.kind === "network" && ev.failed) return true;
  return false;
}

function isActionEvent(ev) {
  if (!ev) return false;
  return (
    ev.kind === "click" ||
    ev.kind === "dblclick" ||
    ev.kind === "hover" ||
    ev.kind === "scroll" ||
    ev.kind === "input" ||
    ev.kind === "key" ||
    ev.kind === "mutation"
  );
}

function badgeMetaForEvent(ev) {
  if (ev.kind === "network") {
    const code = ev.status ? String(ev.status) : "ERR";
    return {
      text: `NET ${code}`,
      tone: ev.failed ? "is-net-fail" : "is-net",
    };
  }
  if (ev.kind === "error" || (ev.kind === "console" && ev.level === "error")) {
    return { text: "ERR", tone: "is-error" };
  }
  if (ev.kind === "console" && ev.level === "warn") {
    return { text: "WARN", tone: "is-warn" };
  }
  if (ev.kind === "click" || ev.kind === "dblclick") {
    return { text: ev.kind === "dblclick" ? "DBL" : "CLICK", tone: "is-action" };
  }
  if (ev.kind === "hover") return { text: "HOVER", tone: "is-subtle" };
  if (ev.kind === "scroll") return { text: "SCROLL", tone: "is-subtle" };
  if (ev.kind === "mutation") return { text: "DOM", tone: "is-dom" };
  if (ev.kind === "input") return { text: "INPUT", tone: "is-action" };
  if (ev.kind === "key") return { text: "KEY", tone: "is-subtle" };
  return { text: String(ev.kind || "EV").toUpperCase().slice(0, 6), tone: "is-subtle" };
}

function eventBodyText(ev) {
  if (ev.kind === "network") {
    const dur = Number.isFinite(ev.durationMs) ? ` · ${Math.round(ev.durationMs)}ms` : "";
    const detail = ev.detail ? ` — ${ev.detail}` : "";
    return `${ev.method || "GET"} ${ev.url || ""}${dur}${detail}`;
  }
  if (ev.kind === "console" || ev.kind === "error") {
    return ev.detail || "Runtime error";
  }
  if (ev.kind === "scroll") {
    return ev.detail || `y=${Math.round(ev.scrollY || 0)}`;
  }
  if (ev.kind === "mutation") {
    const target = ev.label || ev.selector || "";
    return target ? `${ev.detail || "state changed"} · ${target}` : ev.detail || "state changed";
  }
  const target = ev.label || ev.selector || "";
  const extra = ev.detail ? ` · ${ev.detail}` : "";
  return `${target}${extra}`.trim() || ev.kind;
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildReproCard(repro, {
  t,
  compact = false,
  onCopy,
  onRemove,
  onRerecord,
  onHighlightSelector,
  onClearHighlight,
} = {}) {
  if (!repro || typeof repro !== "object") return null;
  const tr = typeof t === "function" ? t : (_k, fb) => fb || _k;
  const events = Array.isArray(repro.events) ? repro.events : [];
  const summary = repro.summary || summarizeRepro(events, repro.durationMs || 0);
  const durSec = ((repro.durationMs || summary.durationMs || 0) / 1000).toFixed(1);
  const clipSrc = repro.clip?.blobUrl || repro.clip?.dataUrl || repro.clip?.url || "";
  const keyframes = Array.isArray(repro.keyframes) ? repro.keyframes.filter((k) => k && k.thumbUrl) : [];

  const issueCount = events.filter(isIssueEvent).length;
  const actionCount = events.filter(isActionEvent).length;
  let activeFilter = issueCount > 0 && compact ? "issues" : "all";
  let selectedFrameIdx = keyframes.length > 0 ? keyframes.length - 1 : -1;

  const card = el("div", { class: `rl-repro-card${compact ? " is-compact" : ""}` });

  const modeBadgeText = clipSrc
    ? tr("reproModeClip", "Clip + Trace")
    : keyframes.length > 0
      ? tr("reproModeFrames", "Frames + Trace")
      : tr("reproModeTrace", "Trace");

  const headerActions = el("div", { class: "rl-repro-head-actions" }, [
    el(
      "button",
      {
        class: "rl-icon-btn",
        type: "button",
        title: tr("reproCopyTrace", "Copy repro timeline"),
        "aria-label": tr("reproCopyTrace", "Copy repro timeline"),
        onClick: async () => {
          const md = formatReproMarkdown(repro);
          await copyText(md);
          if (typeof onCopy === "function") onCopy(md);
        },
      },
      [svgIcon("copy", 13)]
    ),
    typeof onRerecord === "function"
      ? el(
          "button",
          {
            class: "rl-icon-btn",
            type: "button",
            title: tr("reproRerecord", "Record again"),
            "aria-label": tr("reproRerecord", "Record again"),
            onClick: () => onRerecord(),
          },
          [svgIcon("refresh", 13)]
        )
      : null,
    typeof onRemove === "function"
      ? el(
          "button",
          {
            class: "rl-icon-btn is-danger",
            type: "button",
            title: tr("reproRemove", "Remove micro-repro"),
            "aria-label": tr("reproRemove", "Remove micro-repro"),
            onClick: () => onRemove(),
          },
          [svgIcon("close", 13)]
        )
      : null,
  ]);

  const head = el("div", { class: "rl-repro-head" }, [
    el("div", { class: "rl-repro-title-row" }, [
      el("span", { class: "rl-repro-badge" }, [
        svgIcon(clipSrc ? "video" : "activity", 12),
        el("span", { text: `${durSec}s` }),
      ]),
      el("span", { class: "rl-repro-mode", text: modeBadgeText }),
    ]),
    headerActions,
  ]);
  card.appendChild(head);

  // Metric counters strip
  const stats = el("div", { class: "rl-repro-stats" }, [
    el("span", {
      class: "rl-repro-stat",
      text: tr("reproStatActions", "{n} actions", { n: summary.interactions || 0 }),
    }),
    summary.mutations > 0
      ? el("span", {
          class: "rl-repro-stat",
          text: tr("reproStatDom", "{n} DOM", { n: summary.mutations }),
        })
      : null,
    el("span", {
      class: `rl-repro-stat${summary.consoleErrors > 0 ? " is-danger" : ""}`,
      text: tr("reproStatErrors", "{n} err", { n: summary.consoleErrors || 0 }),
    }),
    el("span", {
      class: `rl-repro-stat${summary.failedRequests > 0 ? " is-danger" : ""}`,
      text: tr("reproStatNet", "{n} 4xx/5xx", { n: summary.failedRequests || 0 }),
    }),
  ]);
  card.appendChild(stats);

  // Tab Video Clip Player OR Interactive Keyframe Filmstrip
  if (clipSrc) {
    const sizeText = formatBytes(repro.clip?.sizeBytes);
    const videoEl = el("video", {
      class: "rl-repro-video",
      src: clipSrc,
      controls: true,
      playsinline: true,
      muted: true,
      preload: "metadata",
    });
    card.appendChild(
      el("div", { class: "rl-repro-media" }, [
        videoEl,
        sizeText
          ? el("div", { class: "rl-repro-media-meta", text: `WebM · ${durSec}s · ${sizeText}` })
          : null,
      ])
    );
  } else if (keyframes.length > 0) {
    const filmWrap = el("div", { class: "rl-repro-filmstrip-wrap" });
    const stageSlot = el("div", { class: "rl-repro-frame-stage" });
    const stripRow = el("div", { class: "rl-repro-filmstrip" });

    function renderFilmstrip() {
      clear(stageSlot);
      clear(stripRow);
      const activeFrame = keyframes[selectedFrameIdx] || keyframes[0];
      if (activeFrame) {
        stageSlot.appendChild(
          el("div", { class: "rl-repro-stage-inner" }, [
            el("img", {
              src: activeFrame.thumbUrl,
              alt: activeFrame.label || tr("reproKeyframeAlt", "Captured repro keyframe"),
            }),
            el("span", {
              class: "rl-repro-stage-tag",
              text: `${formatReproOffset(activeFrame.tMs)}${activeFrame.label ? ` · ${activeFrame.label}` : ""}`,
            }),
          ])
        );
      }
      if (keyframes.length > 1) {
        keyframes.forEach((kf, idx) => {
          stripRow.appendChild(
            el(
              "button",
              {
                class: `rl-repro-thumb${idx === selectedFrameIdx ? " is-active" : ""}`,
                type: "button",
                title: `${formatReproOffset(kf.tMs)} ${kf.label || ""}`.trim(),
                onClick: () => {
                  selectedFrameIdx = idx;
                  renderFilmstrip();
                },
              },
              [
                el("img", { src: kf.thumbUrl, alt: formatReproOffset(kf.tMs) }),
                el("span", { class: "rl-repro-thumb-ts", text: formatReproOffset(kf.tMs) }),
              ]
            )
          );
        });
      }
    }

    renderFilmstrip();
    filmWrap.appendChild(stageSlot);
    if (keyframes.length > 1) filmWrap.appendChild(stripRow);
    card.appendChild(filmWrap);
  }

  // Detected Race Conditions / Bug Anomalies
  if (Array.isArray(summary.anomalies) && summary.anomalies.length > 0) {
    const anomWrap = el("div", { class: "rl-repro-anomalies" }, [
      el("div", {
        class: "rl-repro-anomalies-title",
        text: tr("reproSignalsTitle", "Detected signals"),
      }),
      ...summary.anomalies.slice(0, 3).map((msg) =>
        el("div", { class: "rl-repro-anomaly-item", text: msg })
      ),
    ]);
    card.appendChild(anomWrap);
  }

  // Filterable Chronological Timeline
  const timelineWrap = el("div", { class: "rl-repro-timeline-wrap" });
  const filterRow = el("div", { class: "rl-repro-filters", role: "tablist" });
  const listEl = el("div", { class: "rl-repro-list" });

  function renderTimeline() {
    clear(filterRow);
    clear(listEl);

    const tabs = [
      { id: "all", label: `${tr("all", "All")} (${events.length})` },
      { id: "issues", label: `${tr("reproFilterIssues", "Errors & Net")} (${issueCount})` },
      { id: "actions", label: `${tr("reproFilterActions", "Actions")} (${actionCount})` },
    ];
    for (const tab of tabs) {
      filterRow.appendChild(
        el("button", {
          class: `rl-repro-filter${activeFilter === tab.id ? " is-active" : ""}`,
          type: "button",
          role: "tab",
          "aria-selected": String(activeFilter === tab.id),
          text: tab.label,
          onClick: () => {
            activeFilter = tab.id;
            renderTimeline();
          },
        })
      );
    }

    const filtered =
      activeFilter === "issues"
        ? events.filter(isIssueEvent)
        : activeFilter === "actions"
          ? events.filter(isActionEvent)
          : events;

    if (!filtered.length) {
      listEl.appendChild(
        el("div", {
          class: "rl-repro-empty",
          text: tr("reproTimelineEmpty", "No events in this filter."),
        })
      );
      return;
    }

    for (const ev of filtered.slice(0, 40)) {
      const badge = badgeMetaForEvent(ev);
      const bodyTxt = eventBodyText(ev);
      const row = el(
        "div",
        {
          class: `rl-repro-ev ${badge.tone}`,
          title: ev.selector ? `${bodyTxt} (${ev.selector})` : bodyTxt,
          onMouseenter: () => {
            if (ev.selector && typeof onHighlightSelector === "function") {
              onHighlightSelector(ev.selector);
            }
          },
          onMouseleave: () => {
            if (typeof onClearHighlight === "function") onClearHighlight();
          },
        },
        [
          el("span", { class: "rl-repro-ts", text: formatReproOffset(ev.tMs) }),
          el("span", { class: `rl-repro-kind ${badge.tone}`, text: badge.text }),
          el("span", { class: "rl-repro-msg", text: bodyTxt }),
        ]
      );
      listEl.appendChild(row);
    }
  }

  renderTimeline();
  timelineWrap.appendChild(filterRow);
  timelineWrap.appendChild(listEl);
  card.appendChild(timelineWrap);

  return card;
}
