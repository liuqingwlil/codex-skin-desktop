import { createHash, randomUUID } from "node:crypto";
import { cp, lstat, mkdir, readFile, readdir, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep, win32 } from "node:path";

import { normalizeDesign } from "./skin-css.mjs";
import { sourceMetadata } from "./catalog.mjs";

const HUB_MANIFEST = "hub.skin.json";
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const STATIC_IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function text(value, label, max = 100) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} must be a non-empty string`);
  return value.trim().slice(0, max);
}

function numberStage(value, fallback, min, max) {
  const result = value ?? fallback;
  if (!Number.isFinite(result) || result < min || result > max) throw new Error(`stage value must be between ${min} and ${max}`);
  return Math.round(result);
}

function skinId(value) {
  const id = text(value, "skin id", 64);
  if (!ID.test(id)) throw new Error("skin id must use lowercase letters, numbers, and hyphens");
  return id;
}

function relativePath(value, label) {
  const path = text(value, label, 300);
  if (isAbsolute(path) || win32.isAbsolute(path) || path.split(/[\\/]+/).includes("..")) {
    throw new Error(`${label} must stay inside the skin package`);
  }
  return path;
}

function inside(root, candidate) {
  const value = relative(root, candidate);
  return value !== "" && value !== ".." && !value.startsWith(`..${sep}`) && !isAbsolute(value);
}

async function asset(root, path, label) {
  const candidate = resolve(root, relativePath(path, label));
  const [realRoot, realCandidate] = await Promise.all([realpath(root), realpath(candidate)]);
  if (!inside(realRoot, realCandidate)) throw new Error(`${label} escapes the skin package`);
  const info = await stat(realCandidate);
  if (!info.isFile() || info.size === 0) throw new Error(`${label} is missing or empty`);
  return candidate;
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function scanForLinks(root) {
  const entries = await readdir(root, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(root, entry.name);
    const info = await lstat(path);
    if (info.isSymbolicLink()) throw new Error(`symbolic links are not allowed in imported skins: ${path}`);
    if (info.isDirectory()) await scanForLinks(path);
  }
}

async function findManifests(root, depth = 4) {
  const results = [];
  async function visit(directory, remaining) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const path = join(directory, entry.name);
      if (entry.isFile() && (entry.name === "theme.json" || entry.name === "skin.json")) results.push(path);
      else if (entry.isDirectory() && remaining > 0 && !["node_modules", ".git", "release"].includes(entry.name)) {
        await visit(path, remaining - 1);
      }
    }
  }
  await visit(root, depth);
  return results.sort();
}

function publicSkin(skin) {
  const { manifest } = skin;
  return {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description ?? "",
    runtime: manifest.runtime,
    origin: manifest.origin ?? "studio",
    previewUrl: `skin-preview://${encodeURIComponent(manifest.id)}`,
    createdAt: manifest.createdAt ?? null,
    source: manifest.source ?? null
  };
}

export class WindowsSkinLibrary {
  constructor(root) {
    this.root = resolve(root);
  }

  async initialize() {
    await mkdir(this.root, { recursive: true });
  }

  destination(id) {
    const safeId = skinId(id);
    const path = resolve(this.root, safeId);
    if (!inside(this.root, path)) throw new Error("skin path escapes the library");
    return path;
  }

  async list() {
    await this.initialize();
    const entries = await readdir(this.root, { withFileTypes: true });
    const skins = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try { skins.push(publicSkin(await this.load(entry.name))); } catch { /* Ignore incomplete imports. */ }
    }
    return skins.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }

  async load(id) {
    const root = this.destination(id);
    const manifest = await readJson(join(root, HUB_MANIFEST));
    if (manifest.schemaVersion !== 2 || manifest.id !== id) throw new Error("unsupported or mismatched skin manifest");
    if (!["windows-css-v1", "windows-stage-v1", "builder-package-v1"].includes(manifest.runtime)) throw new Error("unsupported skin runtime");
    await asset(root, manifest.preview, "preview");
    if (manifest.runtime === "windows-css-v1") await asset(root, manifest.hero, "hero");
    if (manifest.runtime === "windows-stage-v1") {
      await asset(root, manifest.assets?.animatedHero, "animated hero");
      await asset(root, manifest.assets?.fallback, "static fallback");
    }
    return { root, manifest };
  }

  async previewPath(id) {
    const skin = await this.load(id);
    return asset(skin.root, skin.manifest.preview, "preview");
  }

  async editorData(id) {
    const skin = await this.load(id);
    if (!["windows-css-v1", "windows-stage-v1"].includes(skin.manifest.runtime)) throw new Error("This skin runtime cannot be edited in the visual designer");
    return {
      manifest: skin.manifest,
      imagePath: await asset(skin.root, skin.manifest.runtime === "windows-stage-v1" ? skin.manifest.assets.animatedHero : skin.manifest.hero, "hero"),
      fallbackPath: skin.manifest.runtime === "windows-stage-v1"
        ? await asset(skin.root, skin.manifest.assets.fallback, "static fallback")
        : null
    };
  }

  async saveDesign(input, imagePath, fallbackPath = imagePath) {
    const id = skinId(input.id);
    const [imageInfo, fallbackInfo] = await Promise.all([stat(imagePath), stat(fallbackPath)]);
    const extension = extname(imagePath).toLowerCase();
    const fallbackExtension = extname(fallbackPath).toLowerCase();
    if (!imageInfo.isFile() || !IMAGE_EXTENSIONS.has(extension)) throw new Error("hero must be PNG, JPEG, WebP, or GIF");
    if (!fallbackInfo.isFile() || !STATIC_IMAGE_EXTENSIONS.has(fallbackExtension)) throw new Error("static fallback must be PNG, JPEG, or WebP");
    const name = text(input.name, "skin name");
    const design = normalizeDesign(input);
    const destination = this.destination(id);
    const temporary = `${destination}.tmp-${randomUUID()}`;
    const hero = `hero${extension}`;
    const fallback = `fallback${fallbackExtension}`;
    const stage = input.stage && typeof input.stage === "object" ? input.stage : {};
    const manifest = {
      schemaVersion: 2,
      id,
      name,
      description: typeof input.description === "string" ? input.description.trim().slice(0, 240) : "",
      runtime: "windows-stage-v1",
      origin: input.origin === "codex" ? "codex" : "studio",
      preview: `assets/${fallback}`,
      assets: { animatedHero: `assets/${hero}`, fallback: `assets/${fallback}` },
      stage: {
        brand: text(stage.brand ?? name, "stage brand", 80),
        tagline: typeof stage.tagline === "string" ? stage.tagline.trim().slice(0, 160) : "",
        ribbon: typeof stage.ribbon === "string" ? stage.ribbon.trim().slice(0, 60) : "",
        height: numberStage(stage.height, 250, 140, 420),
        artPosition: ["left", "center", "right"].includes(stage.artPosition) ? stage.artPosition : "right",
        artScale: numberStage(stage.artScale, 100, 55, 150),
        particles: ["none", "sparkles", "confetti"].includes(stage.particles) ? stage.particles : "sparkles",
        showBadge: stage.showBadge !== false
      },
      colors: {
        accent: design.accent,
        secondary: design.secondary,
        surface: design.surface,
        text: design.text
      },
      appearance: {
        overlay: design.overlay,
        panelOpacity: design.panelOpacity,
        blur: design.blur,
        radius: design.radius,
        position: design.position,
        fit: design.fit
      },
      createdAt: new Date().toISOString()
    };
    await rm(temporary, { recursive: true, force: true });
    await mkdir(temporary, { recursive: true });
    try {
      await mkdir(join(temporary, "assets"), { recursive: true });
      await cp(imagePath, join(temporary, "assets", hero));
      await cp(fallbackPath, join(temporary, "assets", fallback));
      await writeFile(join(temporary, HUB_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
      await rm(destination, { recursive: true, force: true });
      await rename(temporary, destination);
    } catch (error) {
      await rm(temporary, { recursive: true, force: true });
      throw error;
    }
    return publicSkin({ root: destination, manifest });
  }

  async importDirectory(selectedRoot) {
    const manifests = await findManifests(resolve(selectedRoot));
    if (!manifests.length) throw new Error("No theme.json or skin.json was found in the selected directory");
    const imported = [];
    const errors = [];
    for (const path of manifests) {
      try {
        const value = await readJson(path);
        if (basename(path) === "theme.json") imported.push(await this.importHeige(dirname(path), value));
        else if (value.scripts && value.animatedHero) imported.push(await this.importBuilder(dirname(path), value));
      } catch (error) {
        errors.push({ path, message: error.message });
      }
    }
    if (!imported.length) throw new Error(errors[0]?.message ?? "No supported skins were found");
    return { imported, errors };
  }

  async importHeige(sourceRoot, source) {
    if (source.schemaVersion !== 1) throw new Error("unsupported HeiGe theme schema");
    const sourceId = skinId(source.id);
    const sourceHero = await asset(sourceRoot, source.hero, "theme hero");
    const extension = extname(sourceHero).toLowerCase();
    const id = skinId(`heige-${sourceId}`);
    const destination = this.destination(id);
    const temporary = `${destination}.tmp-${randomUUID()}`;
    const hero = `hero${extension}`;
    const design = normalizeDesign(source);
    const manifest = {
      schemaVersion: 2,
      id,
      name: text(source.name, "theme name"),
      description: source.copy?.tagline ?? "Imported from HeiGe Codex Skin Studio",
      runtime: "windows-css-v1",
      origin: "heige",
      source: sourceMetadata("heige", sourceId),
      hero,
      preview: hero,
      colors: {
        accent: design.accent,
        secondary: design.secondary,
        surface: design.surface,
        text: design.text
      },
      appearance: { ...normalizeDesign({}), position: "right", fit: "cover" },
      createdAt: new Date().toISOString()
    };
    delete manifest.appearance.accent;
    delete manifest.appearance.secondary;
    delete manifest.appearance.surface;
    delete manifest.appearance.text;
    await rm(temporary, { recursive: true, force: true });
    await mkdir(temporary, { recursive: true });
    await cp(sourceHero, join(temporary, hero));
    await writeFile(join(temporary, HUB_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await rm(destination, { recursive: true, force: true });
    await rename(temporary, destination);
    return publicSkin({ root: destination, manifest });
  }

  async importBuilder(sourceRoot, source) {
    if (source.schemaVersion !== 1) throw new Error("unsupported Builder skin schema");
    const sourceId = skinId(source.id);
    await Promise.all([
      asset(sourceRoot, source.preview, "Builder preview"),
      asset(sourceRoot, source.animatedHero, "Builder animated hero")
    ]);
    await scanForLinks(sourceRoot);
    const id = skinId(`builder-${sourceId}`);
    const destination = this.destination(id);
    const temporary = `${destination}.tmp-${randomUUID()}`;
    await rm(temporary, { recursive: true, force: true });
    await cp(sourceRoot, temporary, { recursive: true, dereference: false });
    const manifest = {
      schemaVersion: 2,
      id,
      name: text(source.name, "Builder skin name"),
      description: typeof source.description === "string" ? source.description : "Imported from Codex Skin Builder",
      runtime: "builder-package-v1",
      origin: "builder",
      source: sourceMetadata("builder", sourceId),
      preview: relativePath(source.preview, "Builder preview"),
      builder: {
        assetsRoot: "assets",
        renderer: "renderer-inject.js",
        animatedHero: relativePath(source.animatedHero, "Builder animated hero"),
        preview: relativePath(source.preview, "Builder preview")
      },
      sourceDigest: createHash("sha256").update(JSON.stringify(source)).digest("hex"),
      createdAt: new Date().toISOString()
    };
    await writeFile(join(temporary, HUB_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await rm(destination, { recursive: true, force: true });
    await rename(temporary, destination);
    return publicSkin({ root: destination, manifest });
  }

  async remove(id) {
    const path = this.destination(id);
    await rm(path, { recursive: true, force: true });
    return { removed: id };
  }
}
