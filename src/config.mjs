import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { defaultConfig, defaultStateRoot, expandHome } from "./paths.mjs";

export function resolveRuntimePaths(options = {}) {
  const stateDir = options.stateDir ?? options["state-dir"];
  const stateRoot = stateDir ? expandHome(stateDir) : defaultStateRoot();
  const configPath = options.config ? expandHome(options.config) : join(stateRoot, "config.json");
  return { stateRoot, configPath };
}

export async function loadConfig(configPath, { allowDefault = true } = {}) {
  try {
    const config = JSON.parse(await readFile(configPath, "utf8"));
    validateConfig(config);
    return config;
  } catch (error) {
    if (error.code === "ENOENT" && allowDefault) return defaultConfig();
    throw error;
  }
}

export function validateConfig(config) {
  if (config?.schemaVersion !== 1 || !Array.isArray(config.sources)) {
    throw new Error("config must use schemaVersion 1 and contain a sources array");
  }
  for (const source of config.sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)) throw new Error("each source must be an object");
    if (!["heige-studio", "skin-packages"].includes(source.type)) throw new Error(`unsupported source type: ${source.type}`);
    if (typeof source.root !== "string" || !source.root) throw new Error("source.root must be a non-empty string");
    if (source.userThemesRoot !== undefined && (typeof source.userThemesRoot !== "string" || !source.userThemesRoot)) {
      throw new Error("source.userThemesRoot must be a non-empty string");
    }
    if (source.port !== undefined && (!Number.isInteger(source.port) || source.port < 1024 || source.port > 65535)) {
      throw new Error("source.port must be between 1024 and 65535");
    }
    if (source.depth !== undefined && (!Number.isInteger(source.depth) || source.depth < 0 || source.depth > 8)) {
      throw new Error("source.depth must be between 0 and 8");
    }
  }
  return config;
}

export async function saveConfig(configPath, config) {
  validateConfig(config);
  await mkdir(dirname(configPath), { recursive: true });
  const temporary = `${configPath}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await rename(temporary, configPath);
  return config;
}
