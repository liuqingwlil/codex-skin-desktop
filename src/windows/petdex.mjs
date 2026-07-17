import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, extname, join } from "node:path";

const PETDEX_ORIGIN = "https://petdex.dev";
const MANIFEST_URL = `${PETDEX_ORIGIN}/api/manifest`;
const MAX_MANIFEST_BYTES = 4 * 1024 * 1024;
const MAX_METADATA_BYTES = 128 * 1024;
const MAX_SPRITE_BYTES = 24 * 1024 * 1024;
const CACHE_TTL = 10 * 60 * 1000;
const ASSET_HOSTS = new Set(["assets.petdex.dev"]);

function cleanSlug(value) {
  if (typeof value !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    throw new Error("Petdex 宠物 ID 无效");
  }
  return value;
}

function assetUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !ASSET_HOSTS.has(url.hostname)) {
    throw new Error("Petdex 返回了不受信任的资源地址");
  }
  return url;
}

async function fetchLimited(url, maxBytes, asJson = false) {
  const response = await fetch(url, {
    headers: { Referer: `${PETDEX_ORIGIN}/`, "User-Agent": "Codex-Skin-Studio/0.4" },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error(`Petdex 请求失败 (${response.status})`);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("Petdex 资源超过允许大小");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error("Petdex 资源超过允许大小");
  if (!asJson) return buffer;
  try { return JSON.parse(buffer.toString("utf8")); }
  catch { throw new Error("Petdex 返回了无效 JSON"); }
}

function normalizeManifest(raw) {
  const pets = Array.isArray(raw?.pets) ? raw.pets : [];
  return pets.flatMap((pet) => {
    try {
      const slug = cleanSlug(pet.slug);
      const spritesheetUrl = assetUrl(pet.spritesheetUrl).href;
      const petJsonUrl = assetUrl(pet.petJsonUrl).href;
      const zipUrl = pet.zipUrl ? assetUrl(pet.zipUrl).href : null;
      return [{
        id: slug,
        slug,
        displayName: String(pet.displayName || slug).slice(0, 120),
        kind: String(pet.kind || "pet").slice(0, 40),
        submittedBy: String(pet.submittedBy || "Petdex creator").slice(0, 120),
        spritesheetUrl,
        petJsonUrl,
        zipUrl,
        pageUrl: `${PETDEX_ORIGIN}/zh/pets/${encodeURIComponent(slug)}`,
        repositoryUrl: "https://github.com/crafter-station/petdex"
      }];
    } catch { return []; }
  });
}

function findDesktopSection(lines) {
  let start = -1;
  let end = lines.length;
  for (let index = 0; index < lines.length; index += 1) {
    const section = lines[index].match(/^\s*\[([^\]]+)]\s*(?:#.*)?$/);
    if (!section) continue;
    if (section[1].trim() === "desktop") start = index;
    else if (start >= 0) { end = index; break; }
  }
  return { start, end };
}

function selectedAvatar(config) {
  const lines = config.split(/\r?\n/);
  const { start, end } = findDesktopSection(lines);
  if (start < 0) return null;
  for (let index = start + 1; index < end; index += 1) {
    const match = lines[index].match(/^\s*selected-avatar-id\s*=\s*["']([^"']+)["']/);
    if (match) return match[1];
  }
  return null;
}

function updateSelectedAvatar(config, slug) {
  const newline = config.includes("\r\n") ? "\r\n" : "\n";
  const lines = config.split(/\r?\n/);
  const { start, end } = findDesktopSection(lines);
  const setting = `selected-avatar-id = "custom:${slug}"`;
  if (start < 0) {
    if (lines.at(-1) !== "") lines.push("");
    lines.push("[desktop]", setting, "");
  } else {
    let replaced = false;
    for (let index = start + 1; index < end; index += 1) {
      if (/^\s*selected-avatar-id\s*=/.test(lines[index])) {
        lines[index] = setting;
        replaced = true;
        break;
      }
    }
    if (!replaced) lines.splice(end, 0, setting);
  }
  return lines.join(newline);
}

function spriteFileName(manifest, names) {
  const configured = typeof manifest?.spritesheetPath === "string" ? basename(manifest.spritesheetPath) : null;
  if (configured && names.includes(configured)) return configured;
  return names.find((name) => name === "spritesheet.webp" || name === "spritesheet.png") ?? null;
}

export class PetdexService {
  constructor(options = {}) {
    const home = options.home ?? homedir();
    this.codexRoot = options.codexRoot ?? join(home, ".codex");
    this.petRoot = join(this.codexRoot, "pets");
    this.configPath = join(this.codexRoot, "config.toml");
    this.manifest = [];
    this.manifestAt = 0;
  }

  async initialize() {
    await mkdir(this.petRoot, { recursive: true });
  }

  async catalog({ force = false } = {}) {
    if (!force && this.manifest.length && Date.now() - this.manifestAt < CACHE_TTL) return this.manifest;
    try {
      const raw = await fetchLimited(MANIFEST_URL, MAX_MANIFEST_BYTES, true);
      const entries = normalizeManifest(raw);
      if (!entries.length) throw new Error("Petdex 目录为空");
      this.manifest = entries;
      this.manifestAt = Date.now();
    } catch (error) {
      if (!this.manifest.length) throw error;
    }
    return this.manifest;
  }

  async listInstalled() {
    const active = await this.activeId();
    let entries = [];
    try { entries = await readdir(this.petRoot, { withFileTypes: true }); }
    catch { return []; }
    const pets = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(entry.name)) continue;
      const folder = join(this.petRoot, entry.name);
      try {
        const names = await readdir(folder);
        const manifest = JSON.parse(await readFile(join(folder, "pet.json"), "utf8"));
        const sprite = spriteFileName(manifest, names);
        if (!sprite) continue;
        const info = await stat(join(folder, sprite));
        if (!info.isFile() || info.size === 0 || info.size > MAX_SPRITE_BYTES) continue;
        const id = cleanSlug(entry.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-"));
        pets.push({
          id,
          manifestId: String(manifest.id || id).slice(0, 120),
          displayName: String(manifest.displayName || id).slice(0, 120),
          description: String(manifest.description || "本地 Codex 动画宠物").slice(0, 500),
          spriteVersionNumber: Number(manifest.spriteVersionNumber || 1),
          sprite,
          previewUrl: `pet-preview://${encodeURIComponent(entry.name)}`,
          active: id === active
        });
      } catch { /* Ignore incomplete local packages. */ }
    }
    return pets.sort((left, right) => left.displayName.localeCompare(right.displayName, "zh-CN"));
  }

  async activeId() {
    try {
      const value = selectedAvatar(await readFile(this.configPath, "utf8"));
      return value?.startsWith("custom:") ? value.slice(7) : null;
    } catch { return null; }
  }

  async detail(slug) {
    const entry = (await this.catalog()).find((pet) => pet.slug === cleanSlug(slug));
    if (!entry) throw new Error("Petdex 中未找到该宠物");
    const metadata = await fetchLimited(entry.petJsonUrl, MAX_METADATA_BYTES, true);
    return {
      ...entry,
      description: String(metadata.description || "Petdex 社区上传的 Codex 动画宠物").slice(0, 500),
      spriteVersionNumber: Number(metadata.spriteVersionNumber || 1),
      spritesheetPath: String(metadata.spritesheetPath || (extname(new URL(entry.spritesheetUrl).pathname) === ".png" ? "spritesheet.png" : "spritesheet.webp"))
    };
  }

  async install(slug) {
    const entry = (await this.catalog()).find((pet) => pet.slug === cleanSlug(slug));
    if (!entry) throw new Error("Petdex 中未找到该宠物");
    const [metadataBuffer, spriteBuffer] = await Promise.all([
      fetchLimited(entry.petJsonUrl, MAX_METADATA_BYTES),
      fetchLimited(entry.spritesheetUrl, MAX_SPRITE_BYTES)
    ]);
    let metadata;
    try { metadata = JSON.parse(metadataBuffer.toString("utf8")); }
    catch { throw new Error("宠物配置不是有效 JSON"); }
    const extension = entry.spritesheetUrl.toLowerCase().endsWith(".png") ? "png" : "webp";
    const signatureValid = extension === "png"
      ? spriteBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : spriteBuffer.subarray(0, 4).toString("ascii") === "RIFF" && spriteBuffer.subarray(8, 12).toString("ascii") === "WEBP";
    if (!signatureValid) throw new Error("宠物精灵图格式校验失败");
    const target = join(this.petRoot, entry.slug);
    const temporary = `${target}.partial-${randomUUID()}`;
    const backup = `${target}.backup-${randomUUID()}`;
    let backedUp = false;
    try {
      await mkdir(temporary, { recursive: true });
      const packaged = {
        ...metadata,
        id: entry.slug,
        displayName: String(metadata.displayName || entry.displayName),
        spritesheetPath: `spritesheet.${extension}`
      };
      await Promise.all([
        writeFile(join(temporary, "pet.json"), `${JSON.stringify(packaged, null, 2)}\n`, "utf8"),
        writeFile(join(temporary, `spritesheet.${extension}`), spriteBuffer)
      ]);
      try { await rename(target, backup); backedUp = true; } catch (error) { if (error.code !== "ENOENT") throw error; }
      await rename(temporary, target);
      if (backedUp) await rm(backup, { recursive: true, force: true });
      return entry.slug;
    } catch (error) {
      await rm(temporary, { recursive: true, force: true }).catch(() => {});
      if (backedUp) {
        await rm(target, { recursive: true, force: true }).catch(() => {});
        await rename(backup, target).catch(() => {});
      }
      throw error;
    }
  }

  async activate(slug) {
    const id = cleanSlug(slug);
    const folder = join(this.petRoot, id);
    const names = await readdir(folder).catch(() => []);
    if (!names.includes("pet.json") || !names.some((name) => /^spritesheet\.(?:webp|png)$/.test(name))) {
      throw new Error("请先下载该宠物");
    }
    await mkdir(dirname(this.configPath), { recursive: true });
    const current = await readFile(this.configPath, "utf8").catch(() => "");
    const next = updateSelectedAvatar(current, id);
    const temporary = `${this.configPath}.tmp-${randomUUID()}`;
    await writeFile(temporary, next, "utf8");
    await rename(temporary, this.configPath);
    return id;
  }

  async remove(slug) {
    const id = cleanSlug(slug);
    if (await this.activeId() === id) throw new Error("当前宠物正在使用，无法删除");
    await rm(join(this.petRoot, id), { recursive: true, force: true });
    return id;
  }

  async previewPath(folderName) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(folderName)) throw new Error("宠物路径无效");
    const folder = join(this.petRoot, folderName);
    const manifest = JSON.parse(await readFile(join(folder, "pet.json"), "utf8"));
    const names = await readdir(folder);
    const sprite = spriteFileName(manifest, names);
    if (!sprite) throw new Error("宠物精灵图不存在");
    return join(folder, sprite);
  }
}
