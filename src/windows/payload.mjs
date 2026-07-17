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
  if (manifest.runtime === "builder-package-v1") return builderExpression(root, manifest);
  throw new Error(`unsupported Windows skin runtime: ${manifest.runtime}`);
}

export const CLEANUP_EXPRESSION = `(() => {
  const state = window.__CODEX_WINDOWS_SKIN_STUDIO__;
  if (state?.cleanup) state.cleanup();
  document.getElementById("codex-windows-skin-studio-style")?.remove();
  delete document.documentElement.dataset.codexWindowsSkin;
  return { removed: Boolean(state) };
})()`;

export function markerExpression(skinId) {
  return `window.__CODEX_WINDOWS_SKIN_STUDIO__?.skinId === ${JSON.stringify(skinId)}`;
}
