// SPDX-License-Identifier: MIT
// Lightweight micro-repro constants and media cleanup helpers shared by core overlay UI
// without statically pulling the full 48 KB repro recorder into the initial bundle.

export const MIN_REPRO_MS = 3000;
export const MAX_REPRO_MS = 8000;
export const DEFAULT_REPRO_MS = 5000;
export const REPRO_DURATION_PRESETS = Object.freeze([3000, 5000, 8000]);
export const MAX_REPRO_EVENTS = 120;
export const MAX_REPRO_KEYFRAMES = 6;
export const MAX_CLIP_BYTES = 1_200_000;

export function clampReproDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n)) return DEFAULT_REPRO_MS;
  return Math.max(MIN_REPRO_MS, Math.min(MAX_REPRO_MS, Math.round(n)));
}

export function releaseReproMedia(item) {
  if (typeof URL === "undefined" || typeof URL.revokeObjectURL !== "function") return;
  const list = Array.isArray(item) ? item : [item];
  for (const entry of list) {
    const repro = entry?.repro || entry;
    const blobUrl = repro?.clip?.blobUrl;
    if (typeof blobUrl === "string" && blobUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
        // Ignore blob URL revoke errors
      }
    }
  }
}

export function supportsTabVideoCapture() {
  return (
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getDisplayMedia === "function" &&
    typeof globalThis.MediaRecorder !== "undefined"
  );
}
