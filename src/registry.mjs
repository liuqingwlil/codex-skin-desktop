import { readdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";

import {
  assertContainedFiles,
  manifestRoot,
  normalizeHeigeManifest,
  normalizePackageManifest,
  readJson
} from "./manifest.mjs";
import { expandHome } from "./paths.mjs";

async function isDirectory(path) {
  try {
    return (await stat(path)).isDirectory();
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function findManifests(root, filename, depth) {
  if (!(await isDirectory(root))) return [];
  const found = [];
  async function visit(directory, remaining) {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EACCES") return;
      throw error;
    }
    for (const entry of entries) {
      const path = join(directory, entry.name);
      if (entry.isFile() && entry.name === filename) found.push(path);
      else if (entry.isDirectory() && !entry.isSymbolicLink() && remaining > 0) await visit(path, remaining - 1);
    }
  }
  await visit(root, depth);
  return found.sort();
}

async function discoverHeige(source) {
  const studioRoot = expandHome(source.root);
  if (!(await isDirectory(studioRoot))) return { skins: [], warnings: [] };
  const lifecycleScripts = [join(studioRoot, "scripts", "apply.command"), join(studioRoot, "scripts", "pause.command")];
  for (const path of lifecycleScripts) {
    if (!(await isFile(path))) return { skins: [], warnings: [{ path, message: "HeiGe lifecycle script not found" }] };
  }
  const roots = [join(studioRoot, "themes")];
  if (source.userThemesRoot) roots.push(expandHome(source.userThemesRoot));
  const manifests = [];
  for (const root of roots) manifests.push(...await findManifests(root, "theme.json", 1));
  const skins = [];
  const warnings = [];
  for (const path of manifests) {
    try {
      skins.push(await assertContainedFiles(normalizeHeigeManifest(await readJson(path), manifestRoot(path), {
        studioRoot,
        port: source.port ?? 9341
      })));
    } catch (error) {
      warnings.push({ path, message: error.message });
    }
  }
  return { skins, warnings };
}

async function discoverPackages(source) {
  const root = expandHome(source.root);
  const manifests = await findManifests(root, "skin.json", source.depth ?? 2);
  const skins = [];
  const warnings = [];
  for (const path of manifests) {
    try {
      skins.push(await assertContainedFiles(normalizePackageManifest(await readJson(path), manifestRoot(path))));
    } catch (error) {
      warnings.push({ path, message: error.message });
    }
  }
  return { skins, warnings };
}

export async function discoverSkins(config) {
  if (config?.schemaVersion !== 1 || !Array.isArray(config.sources)) throw new Error("unsupported hub config");
  const skins = [];
  const warnings = [];
  for (const source of config.sources) {
    let result;
    if (source.type === "heige-studio") result = await discoverHeige(source);
    else if (source.type === "skin-packages") result = await discoverPackages(source);
    else {
      warnings.push({ path: source.root ?? null, message: `unknown source type: ${source.type}` });
      continue;
    }
    skins.push(...result.skins);
    warnings.push(...result.warnings);
  }
  const unique = new Map();
  for (const skin of skins) {
    if (unique.has(skin.id)) {
      warnings.push({ path: skin.root, message: `duplicate skin id ignored: ${skin.id}` });
      continue;
    }
    unique.set(skin.id, skin);
  }
  return {
    skins: [...unique.values()].sort((a, b) => a.name.localeCompare(b.name)),
    warnings
  };
}

export function publicSkin(skin) {
  return {
    id: skin.id,
    sourceId: skin.sourceId,
    kind: skin.kind,
    name: skin.name,
    description: skin.description,
    version: skin.version,
    author: skin.author,
    platforms: skin.platforms,
    previewUrl: skin.previewPath ? `/api/v1/skins/${encodeURIComponent(skin.id)}/preview` : null
  };
}
