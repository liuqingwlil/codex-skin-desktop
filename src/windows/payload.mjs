import { readFile, readdir } from "node:fs/promises";
import { extname, join } from "node:path";

import { buildWindowsSkinCss } from "./skin-css.mjs";

const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif"
};

async function dataUrl(path) {
  const mime = MIME[extname(path).toLowerCase()];
  if (!mime) throw new Error(`unsupported image type: ${path}`);
  return `data:${mime};base64,${(await readFile(path)).toString("base64")}`;
}

function cleanupPrelude() {
  return `
    const previousHub = window.__CODEX_WINDOWS_SKIN_STUDIO__;
    if (previousHub?.cleanup) previousHub.cleanup();
  `;
}

function nativeExpression(manifest, css) {
  return `(() => {
    ${cleanupPrelude()}
    const skinId = ${JSON.stringify(manifest.id)};
    const styleId = "codex-windows-skin-studio-style";
    const ensure = () => {
      let style = document.getElementById(styleId);
      if (!style) {
        style = document.createElement("style");
        style.id = styleId;
        (document.head || document.documentElement).appendChild(style);
      }
      if (style.textContent !== ${JSON.stringify(css)}) style.textContent = ${JSON.stringify(css)};
      document.documentElement.dataset.codexWindowsSkin = skinId;
    };
    const observer = new MutationObserver(() => {
      if (!document.getElementById(styleId)) ensure();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const cleanup = () => {
      observer.disconnect();
      document.getElementById(styleId)?.remove();
      delete document.documentElement.dataset.codexWindowsSkin;
      delete window.__CODEX_WINDOWS_SKIN_STUDIO__;
      return true;
    };
    window.__CODEX_WINDOWS_SKIN_STUDIO__ = { skinId, cleanup, kind: "native" };
    ensure();
    return { installed: true, skinId, kind: "native" };
  })()`;
}

function stageExpression(manifest, css, animatedHero, fallback) {
  const stage = manifest.stage ?? {};
  const config = {
    id: manifest.id,
    brand: stage.brand ?? manifest.name,
    tagline: stage.tagline ?? "",
    ribbon: stage.ribbon ?? "",
    height: stage.height ?? 250,
    artPosition: stage.artPosition ?? "right",
    artScale: stage.artScale ?? 100,
    particles: stage.particles ?? "sparkles",
    showBadge: stage.showBadge !== false,
    accent: manifest.colors?.accent ?? "#24C9D7",
    secondary: manifest.colors?.secondary ?? "#EF8FD3"
  };
  const stageCss = `
#codex-windows-skin-stage {
  --stage-accent: ${config.accent};
  --stage-secondary: ${config.secondary};
  position: fixed; top: 58px; right: 28px; z-index: 8;
  width: min(720px, calc(100vw - 330px)); height: ${config.height}px;
  overflow: hidden; pointer-events: none; border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--stage-accent) 42%, transparent);
  background: color-mix(in srgb, white 74%, transparent);
  box-shadow: 0 18px 48px color-mix(in srgb, var(--stage-accent) 18%, transparent);
  backdrop-filter: blur(18px) saturate(1.08);
}
#codex-windows-skin-stage .stage-copy { position: absolute; z-index: 3; left: 32px; top: 34px; width: min(45%, 330px); }
#codex-windows-skin-stage .stage-brand { display: block; color: var(--skin-text); font: 750 28px/1.08 system-ui; }
#codex-windows-skin-stage .stage-tagline { margin-top: 12px; color: color-mix(in srgb, var(--skin-text) 76%, transparent); font: 500 13px/1.55 system-ui; }
#codex-windows-skin-stage .stage-ribbon { display: inline-flex; margin-top: 17px; padding: 6px 10px; color: white; background: var(--stage-accent); border-radius: 5px; font: 700 10px/1 system-ui; }
#codex-windows-skin-stage .stage-art { position: absolute; z-index: 2; top: 0; bottom: 0; ${config.artPosition === "left" ? "left: 0" : config.artPosition === "center" ? "left: 50%; transform: translateX(-50%)" : "right: 0"}; width: 58%; height: 100%; object-fit: contain; object-position: ${config.artPosition} center; scale: ${config.artScale / 100}; transform-origin: ${config.artPosition} center; }
#codex-windows-skin-stage .stage-badge { position: absolute; z-index: 4; right: 14px; top: 14px; padding: 5px 8px; color: var(--skin-text); background: rgba(255,255,255,.84); border-radius: 4px; font: 700 9px/1 system-ui; }
#codex-windows-skin-stage .stage-particle { position: absolute; z-index: 1; width: 7px; height: 7px; border-radius: ${config.particles === "confetti" ? "1px" : "50%"}; background: var(--stage-secondary); opacity: .72; animation: codex-stage-float 4.4s ease-in-out infinite alternate; }
#codex-windows-skin-stage .stage-particle:nth-child(2n) { background: var(--stage-accent); animation-delay: -1.5s; }
@keyframes codex-stage-float { to { translate: 8px -16px; rotate: 80deg; opacity: .28; } }
@media (max-width: 1100px), (max-height: 700px) { #codex-windows-skin-stage { display: none !important; } }
@media (prefers-reduced-motion: reduce) { #codex-windows-skin-stage .stage-particle { animation: none; } }
@media (forced-colors: active) { #codex-windows-skin-stage { display: none !important; } }
`;
  return `(() => {
    ${cleanupPrelude()}
    const config = ${JSON.stringify(config)};
    const skinId = config.id;
    const styleId = "codex-windows-skin-studio-style";
    const stageId = "codex-windows-skin-stage";
    const ensure = () => {
      let style = document.getElementById(styleId);
      if (!style) { style = document.createElement("style"); style.id = styleId; (document.head || document.documentElement).appendChild(style); }
      style.textContent = ${JSON.stringify(css + stageCss)};
      if (!document.getElementById(stageId)) {
        const stage = document.createElement("section"); stage.id = stageId; stage.setAttribute("aria-hidden", "true");
        const copy = document.createElement("div"); copy.className = "stage-copy";
        const brand = document.createElement("strong"); brand.className = "stage-brand"; brand.textContent = config.brand; copy.appendChild(brand);
        if (config.tagline) { const tagline = document.createElement("p"); tagline.className = "stage-tagline"; tagline.textContent = config.tagline; copy.appendChild(tagline); }
        if (config.ribbon) { const ribbon = document.createElement("span"); ribbon.className = "stage-ribbon"; ribbon.textContent = config.ribbon; copy.appendChild(ribbon); }
        stage.appendChild(copy);
        const art = document.createElement("img"); art.className = "stage-art"; art.alt = "";
        art.src = matchMedia("(prefers-reduced-motion: reduce)").matches ? ${JSON.stringify(fallback)} : ${JSON.stringify(animatedHero)};
        stage.appendChild(art);
        if (config.showBadge) { const badge = document.createElement("span"); badge.className = "stage-badge"; badge.textContent = "CODEX SKIN"; stage.appendChild(badge); }
        if (config.particles !== "none") for (let i = 0; i < 12; i += 1) { const dot = document.createElement("i"); dot.className = "stage-particle"; dot.style.left = (6 + ((i * 37) % 88)) + "%"; dot.style.top = (10 + ((i * 23) % 76)) + "%"; stage.appendChild(dot); }
        (document.body || document.documentElement).appendChild(stage);
      }
      const stage = document.getElementById(stageId);
      const home = document.querySelector('[role="main"] [data-testid="home-icon"], main.main-surface [data-testid="home-icon"]');
      if (stage) stage.hidden = !home;
      document.documentElement.dataset.codexWindowsSkin = skinId;
    };
    const observer = new MutationObserver(() => { if (!document.getElementById(styleId) || !document.getElementById(stageId)) ensure(); });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const cleanup = () => { observer.disconnect(); document.getElementById(styleId)?.remove(); document.getElementById(stageId)?.remove(); delete document.documentElement.dataset.codexWindowsSkin; delete window.__CODEX_WINDOWS_SKIN_STUDIO__; return true; };
    window.__CODEX_WINDOWS_SKIN_STUDIO__ = { skinId, cleanup, kind: "stage" };
    ensure();
    return { installed: true, skinId, kind: "stage" };
  })()`;
}

async function builderFiles(root, manifest) {
  const assetsRoot = join(root, manifest.builder.assetsRoot ?? "assets");
  const entries = await readdir(assetsRoot, { withFileTypes: true });
  const cssName = manifest.builder.css ?? entries.find((entry) => entry.isFile() && /-skin\.css$/i.test(entry.name))?.name;
  const rendererName = manifest.builder.renderer ?? "renderer-inject.js";
  if (!cssName) throw new Error("Builder skin CSS was not found");
  return {
    css: join(assetsRoot, cssName),
    renderer: join(assetsRoot, rendererName),
    animatedHero: join(root, manifest.builder.animatedHero),
    preview: join(root, manifest.builder.preview)
  };
}

async function builderExpression(root, manifest) {
  const files = await builderFiles(root, manifest);
  const [template, css, art, still] = await Promise.all([
    readFile(files.renderer, "utf8"),
    readFile(files.css, "utf8"),
    dataUrl(files.animatedHero),
    dataUrl(files.preview)
  ]);
  let payload = template
    .replace(/__[A-Z0-9_]+_CSS_JSON__/g, JSON.stringify(css))
    .replace(/__[A-Z0-9_]+_ART_JSON__/g, JSON.stringify(art))
    .replace(/__[A-Z0-9_]+_STILL_JSON__/g, JSON.stringify(still));
  if (/__[A-Z0-9_]+_(?:CSS|ART|STILL)_JSON__/.test(payload)) throw new Error("Builder renderer placeholders were not resolved");
  const responsiveGuard = `
    html, body, #root { max-width: 100vw !important; overflow-x: hidden !important; }
    #codex-monthly-salary-cat-skin-chrome, [id$="-skin-chrome"] { max-width: 100vw !important; pointer-events: none !important; }
    main, [role="main"] { min-width: 0 !important; }
    @media (max-width: 760px) {
      [id$="-skin-chrome"] { display: none !important; }
      .composer-surface-chrome { max-width: calc(100vw - 20px) !important; }
    }
    @media (forced-colors: active) {
      [id$="-skin-chrome"] { display: none !important; }
    }
  `;
  return `(() => {
    ${cleanupPrelude()}
    const skinId = ${JSON.stringify(manifest.id)};
    const before = new Set(Object.getOwnPropertyNames(window));
    const result = (0, eval)(${JSON.stringify(payload)});
    const guardId = "codex-windows-skin-studio-builder-guard";
    let guard = document.getElementById(guardId);
    if (!guard) { guard = document.createElement("style"); guard.id = guardId; (document.head || document.documentElement).appendChild(guard); }
    guard.textContent = ${JSON.stringify(responsiveGuard)};
    const managedKeys = Object.getOwnPropertyNames(window).filter((key) => {
      const value = window[key];
      return !before.has(key) && /^__CODEX_.*_SKIN_STATE__$/.test(key) && value?.cleanup;
    });
    const cleanup = () => {
      for (const key of managedKeys) {
        try { window[key]?.cleanup?.(); } catch {}
      }
      document.getElementById(guardId)?.remove();
      delete window.__CODEX_WINDOWS_SKIN_STUDIO__;
      return true;
    };
    window.__CODEX_WINDOWS_SKIN_STUDIO__ = { skinId, cleanup, kind: "builder", managedKeys };
    document.documentElement.dataset.codexWindowsSkin = skinId;
    return { installed: true, skinId, kind: "builder", result };
  })()`;
}

export async function buildSkinExpression(root, manifest) {
  if (manifest.runtime === "windows-css-v1") {
    const hero = await dataUrl(join(root, manifest.hero));
    return nativeExpression(manifest, buildWindowsSkinCss({ manifest, heroDataUrl: hero }));
  }
  if (manifest.runtime === "windows-stage-v1") {
    const [animatedHero, fallback] = await Promise.all([
      dataUrl(join(root, manifest.assets.animatedHero)),
      dataUrl(join(root, manifest.assets.fallback))
    ]);
    const css = buildWindowsSkinCss({ manifest, heroDataUrl: fallback });
    return stageExpression(manifest, css, animatedHero, fallback);
  }
  if (manifest.runtime === "builder-package-v1") return builderExpression(root, manifest);
  throw new Error(`unsupported Windows skin runtime: ${manifest.runtime}`);
}

export const CLEANUP_EXPRESSION = `(() => {
  const state = window.__CODEX_WINDOWS_SKIN_STUDIO__;
  if (state?.cleanup) state.cleanup();
  document.getElementById("codex-windows-skin-studio-style")?.remove();
  document.getElementById("codex-windows-skin-stage")?.remove();
  delete document.documentElement.dataset.codexWindowsSkin;
  return { removed: Boolean(state) };
})()`;

export function markerExpression(skinId) {
  return `window.__CODEX_WINDOWS_SKIN_STUDIO__?.skinId === ${JSON.stringify(skinId)}`;
}
