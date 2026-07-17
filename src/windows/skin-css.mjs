const HEX = /^#[0-9a-f]{6}$/i;
const POSITIONS = new Set(["left", "center", "right"]);
const FITS = new Set(["cover", "contain"]);

function color(value, fallback) {
  const result = value ?? fallback;
  if (!HEX.test(result)) throw new Error(`invalid color: ${result}`);
  return result.toUpperCase();
}

function number(value, fallback, min, max) {
  const result = value ?? fallback;
  if (!Number.isFinite(result) || result < min || result > max) throw new Error(`value must be between ${min} and ${max}`);
  return result;
}

export function normalizeDesign(input) {
  return {
    accent: color(input.colors?.accent, "#24C9D7"),
    secondary: color(input.colors?.secondary, "#EF8FD3"),
    surface: color(input.colors?.surface, "#F7FBFF"),
    text: color(input.colors?.text, "#17344F"),
    overlay: number(input.appearance?.overlay, 35, 0, 90),
    panelOpacity: number(input.appearance?.panelOpacity, 88, 40, 100),
    blur: number(input.appearance?.blur, 18, 0, 40),
    radius: number(input.appearance?.radius, 10, 0, 24),
    position: POSITIONS.has(input.appearance?.position) ? input.appearance.position : "right",
    fit: FITS.has(input.appearance?.fit) ? input.appearance.fit : "cover"
  };
}

export function buildWindowsSkinCss({ manifest, heroDataUrl }) {
  if (!/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(heroDataUrl)) throw new Error("hero must be a local image data URL");
  const design = normalizeDesign(manifest);
  const transparent = 100 - design.panelOpacity;
  return `/* CODEX_WINDOWS_SKIN:${String(manifest.id).replace(/[^a-z0-9_-]/gi, "")} */
:root[data-codex-window-type="electron"] {
  color-scheme: light !important;
  --skin-accent: ${design.accent};
  --skin-secondary: ${design.secondary};
  --skin-surface: ${design.surface};
  --skin-text: ${design.text};
  --color-background-surface: color-mix(in srgb, var(--skin-surface) ${design.panelOpacity}%, transparent) !important;
  --color-background-panel: color-mix(in srgb, var(--skin-surface) ${Math.min(100, design.panelOpacity + 5)}%, transparent) !important;
  --color-background-button-primary: var(--skin-accent) !important;
  --color-text-foreground: var(--skin-text) !important;
  --color-border: color-mix(in srgb, var(--skin-accent) 42%, transparent) !important;
}

#root {
  color: var(--skin-text) !important;
  background:
    linear-gradient(90deg, color-mix(in srgb, var(--skin-surface) ${100 - Math.round(design.overlay / 2)}%, transparent) 0 22%, transparent 48%),
    linear-gradient(180deg, rgba(255,255,255,${design.overlay / 100}) 0%, rgba(255,255,255,${Math.min(0.82, (design.overlay + 20) / 100)}) 100%),
    url(${JSON.stringify(heroDataUrl)}) ${design.position} center / ${design.fit} no-repeat fixed !important;
}

.app-shell-left-panel {
  background: color-mix(in srgb, var(--skin-surface) ${design.panelOpacity}%, transparent) !important;
  border-right: 1px solid color-mix(in srgb, var(--skin-accent) 38%, transparent) !important;
  backdrop-filter: blur(${design.blur}px) saturate(1.08);
}

.main-surface,
.browser-main-surface {
  background: linear-gradient(180deg, transparent 0 38%, color-mix(in srgb, var(--skin-surface) ${Math.max(45, design.panelOpacity - 18)}%, transparent) 100%) !important;
}

.composer-surface-chrome,
[data-user-message-bubble],
[data-local-conversation-final-assistant],
[data-codex-approval-surface] {
  color: var(--skin-text) !important;
  border-color: color-mix(in srgb, var(--skin-accent) 44%, transparent) !important;
  border-radius: ${design.radius}px !important;
  background: color-mix(in srgb, var(--skin-surface) ${design.panelOpacity}%, transparent) !important;
  box-shadow: 0 8px 26px color-mix(in srgb, var(--skin-accent) 15%, transparent) !important;
  backdrop-filter: blur(${design.blur}px) saturate(1.06);
}

[data-app-action-sidebar-thread-active="true"] {
  background: linear-gradient(90deg, color-mix(in srgb, var(--skin-accent) 22%, transparent), color-mix(in srgb, var(--skin-secondary) 14%, transparent)) !important;
}

[role="dialog"],
[role="menu"],
[role="listbox"],
[data-radix-popper-content-wrapper] > div {
  color: var(--skin-text) !important;
  border-color: color-mix(in srgb, var(--skin-accent) 34%, transparent) !important;
  background-color: color-mix(in srgb, var(--skin-surface) 97%, transparent) !important;
  backdrop-filter: blur(${Math.min(26, design.blur + 4)}px) saturate(1.04);
}

#root,
.main-surface,
.browser-main-surface,
[role="main"] {
  min-width: 0 !important;
  max-width: 100vw;
}

@media (max-width: 1000px) {
  #root {
    background:
      linear-gradient(180deg, rgba(255,255,255,${Math.min(0.8, (design.overlay + 28) / 100)}), rgba(255,255,255,${Math.min(0.9, (design.overlay + 38) / 100)})),
      url(${JSON.stringify(heroDataUrl)}) ${design.position} center / ${design.fit} no-repeat fixed !important;
  }
  .app-shell-left-panel,
  .composer-surface-chrome,
  [data-user-message-bubble],
  [data-local-conversation-final-assistant],
  [data-codex-approval-surface] {
    background: color-mix(in srgb, var(--skin-surface) ${Math.max(94, design.panelOpacity)}%, transparent) !important;
  }
}

@media (max-width: 720px) {
  #root { background-position: center center !important; }
  .app-shell-left-panel { backdrop-filter: blur(${Math.min(22, design.blur)}px) saturate(1.04); }
}

@media (min-width: 1800px) {
  .composer-surface-chrome,
  [data-user-message-bubble],
  [data-local-conversation-final-assistant] {
    backdrop-filter: blur(${Math.min(30, design.blur + 4)}px) saturate(1.06);
  }
}

@media (forced-colors: active) {
  #root { background-image: none !important; }
  .app-shell-left-panel,
  .composer-surface-chrome { backdrop-filter: none !important; }
}
`;
}
