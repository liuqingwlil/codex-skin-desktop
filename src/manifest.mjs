import { lstat, readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep, win32 } from "node:path";

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_EXTENSIONS = /\.(?:png|jpe?g|webp|gif)$/i;
const SCRIPT_KEYS = ["install", "activate", "deactivate", "verify"];

function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredText(value, label) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} must be a non-empty string`);
  return value.trim();
}

function validId(value) {
  const id = requiredText(value, "manifest id");
  if (!ID.test(id)) throw new Error("manifest id must use lowercase letters, numbers, and hyphens");
  return id;
}

function relativeAsset(value, label, pattern = null) {
  const path = requiredText(value, label);
  if (isAbsolute(path) || win32.isAbsolute(path) || path.split(/[\\/]+/).includes("..")) {
    throw new Error(`${label} must stay inside its package`);
  }
  if (pattern && !pattern.test(path)) throw new Error(`${label} has an unsupported file type`);
  return path;
}

export function normalizeHeigeManifest(input, root, { port = 9341, studioRoot } = {}) {
  if (!record(input) || input.schemaVersion !== 1) throw new Error("unsupported HeiGe theme manifest");
  const id = validId(input.id);
  return {
    id: `heige:${id}`,
    sourceId: id,
    kind: "heige-theme",
    name: requiredText(input.name, "theme name"),
    description: input.copy?.tagline ?? "HeiGe Codex Skin Studio theme",
    version: null,
    author: null,
    platforms: ["macos"],
    previewPath: resolve(root, relativeAsset(input.hero, "theme hero", IMAGE_EXTENSIONS)),
    root: resolve(root),
    studioRoot: resolve(studioRoot),
    port
  };
}

export function normalizePackageManifest(input, root) {
  if (!record(input) || input.schemaVersion !== 1) throw new Error("unsupported skin package manifest");
  const sourceId = validId(input.id);
  if (!record(input.scripts)) throw new Error("skin scripts must be an object");
  const scripts = {};
  for (const key of SCRIPT_KEYS) {
    if (input.scripts[key] !== undefined) scripts[key] = resolve(root, relativeAsset(input.scripts[key], `scripts.${key}`));
  }
  if (!scripts.activate || !scripts.deactivate) throw new Error("skin package requires activate and deactivate scripts");
  const port = input.requirements?.defaultPort ?? 9335;
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("defaultPort must be between 1024 and 65535");
  return {
    id: `package:${sourceId}`,
    sourceId,
    kind: "skin-package",
    name: requiredText(input.name, "skin name"),
    description: typeof input.description === "string" ? input.description : "Packaged Codex skin",
    version: typeof input.version === "string" ? input.version : null,
    author: typeof input.author === "string" ? input.author : null,
    platforms: Array.isArray(input.platforms) ? input.platforms.filter((item) => typeof item === "string") : ["macos"],
    previewPath: input.preview ? resolve(root, relativeAsset(input.preview, "preview", IMAGE_EXTENSIONS)) : null,
    root: resolve(root),
    scripts,
    port
  };
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export async function assertContainedFiles(skin) {
  const realRoot = await realpath(skin.root);
  const candidates = [skin.previewPath, ...Object.values(skin.scripts ?? {})].filter(Boolean);
  for (const candidate of candidates) {
    const realCandidate = await realpath(candidate);
    const rel = relative(realRoot, realCandidate);
    if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
      throw new Error(`manifest path escapes package: ${candidate}`);
    }
    const info = await lstat(realCandidate);
    if (!info.isFile()) throw new Error(`manifest path is not a file: ${candidate}`);
  }
  return skin;
}

export function manifestRoot(path) {
  return dirname(resolve(path));
}
