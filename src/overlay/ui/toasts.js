// SPDX-License-Identifier: MIT
// Lightweight toast notification stack kept in the core overlay bundle.

import { el } from "./dom-builder.js";

export function createToastManager(root) {
  const stack = el("div", { class: "rl-toast-stack", role: "status", "aria-live": "polite" });
  root.appendChild(stack);
  let seq = 1;
  const active = new Map();

  function dismiss(id) {
    const entry = active.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    entry.node.remove();
    active.delete(id);
  }

  function show(message, opts = {}) {
    const id = seq++;
    const duration = Number.isFinite(opts.duration) ? opts.duration : opts.action ? 5200 : 2800;
    const node = el("div", { class: "rl-toast" }, [
      el("span", { text: message }),
      opts.action
        ? el("button", {
            class: "rl-toast-action",
            type: "button",
            text: opts.actionLabel || "Undo",
            onClick: () => {
              dismiss(id);
              opts.action();
            },
          })
        : null,
    ]);
    stack.appendChild(node);
    const timer = setTimeout(() => dismiss(id), duration);
    active.set(id, { node, timer });
    while (active.size > 3) {
      const oldest = active.keys().next().value;
      dismiss(oldest);
    }
    return id;
  }

  return {
    show,
    dismiss,
    destroy() {
      for (const id of Array.from(active.keys())) dismiss(id);
      stack.remove();
    },
  };
}
