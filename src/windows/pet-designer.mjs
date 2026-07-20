import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { extname, join } from "node:path";

import { nativeImage } from "electron";

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 2288;
const CELL_WIDTH = 192;
const CELL_HEIGHT = 208;
const MAX_ATLAS_BYTES = 40 * 1024 * 1024;
const USED_COLUMNS = [6, 8, 8, 4, 5, 8, 6, 6, 6, 8, 8];

function cleanId(value) {
  const id = String(value || "").trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 64) {
    throw new Error("宠物 ID 只能包含小写字母、数字和连字符");
  }
  return id;
}

function alphaStats(bitmap, row, column) {
  let visible = 0;
  const startX = column * CELL_WIDTH;
  const startY = row * CELL_HEIGHT;
  for (let y = startY; y < startY + CELL_HEIGHT; y += 1) {
    let offset = (y * ATLAS_WIDTH + startX) * 4 + 3;
    for (let x = 0; x < CELL_WIDTH; x += 1, offset += 4) {
      if (bitmap[offset] !== 0) visible += 1;
    }
  }
  return visible;
}

export class PetDesignerService {
  constructor(petRoot) {
    this.petRoot = petRoot;
  }

  async validateAtlas(path) {
    const extension = extname(path).toLowerCase();
    if (!new Set([".png", ".webp"]).has(extension)) throw new Error("宠物图集只支持 PNG 或 WebP");
    const source = await readFile(path);
    if (!source.length || source.length > MAX_ATLAS_BYTES) throw new Error("宠物图集必须小于 40 MB");
    const image = nativeImage.createFromBuffer(source);
    if (image.isEmpty()) throw new Error("无法读取宠物图集");
    const size = image.getSize();
    const checks = [
      { label: "Codex Pet v2 图集尺寸", ok: size.width === ATLAS_WIDTH && size.height === ATLAS_HEIGHT, detail: `${size.width} × ${size.height}` },
      { label: "透明通道", ok: image.hasAlphaChannel(), detail: image.hasAlphaChannel() ? "已检测到 Alpha 通道" : "缺少透明通道" }
    ];
    if (size.width !== ATLAS_WIDTH || size.height !== ATLAS_HEIGHT) {
      return { ok: false, width: size.width, height: size.height, checks, rows: [] };
    }

    const bitmap = image.toBitmap();
    const rows = [];
    for (let row = 0; row < USED_COLUMNS.length; row += 1) {
      const used = USED_COLUMNS[row];
      const missing = [];
      const occupiedUnused = [];
      for (let column = 0; column < 8; column += 1) {
        const visible = alphaStats(bitmap, row, column);
        if (column < used && visible === 0) missing.push(column + 1);
        if (column >= used && visible !== 0) occupiedUnused.push(column + 1);
      }
      rows.push({ row, used, ok: !missing.length && !occupiedUnused.length, missing, occupiedUnused });
    }
    const rowsOk = rows.every((row) => row.ok);
    checks.push({
      label: "动作帧与保留空格",
      ok: rowsOk,
      detail: rowsOk ? "9 个动作和 16 个观察方向结构完整" : "存在空动作帧或非透明保留格"
    });
    return { ok: checks.every((check) => check.ok), width: size.width, height: size.height, checks, rows };
  }

  async save(payload, sourcePath) {
    const validation = await this.validateAtlas(sourcePath);
    if (!validation.ok) throw new Error("宠物图集未通过 Codex Pet v2 校验");
    const id = cleanId(payload?.id);
    const displayName = String(payload?.displayName || "").trim().slice(0, 100);
    if (!displayName) throw new Error("请输入宠物名称");
    const extension = extname(sourcePath).toLowerCase();
    const spriteName = `spritesheet${extension}`;
    const target = join(this.petRoot, id);
    const temporary = `${target}.partial-${randomUUID()}`;
    const backup = `${target}.backup-${randomUUID()}`;
    let backedUp = false;
    try {
      await mkdir(temporary, { recursive: true });
      const manifest = {
        id,
        displayName,
        description: String(payload?.description || "自定义 Codex 动画宠物").trim().slice(0, 500),
        author: String(payload?.author || "本机创作").trim().slice(0, 100),
        spriteVersionNumber: 2,
        spritesheetPath: spriteName
      };
      await Promise.all([
        copyFile(sourcePath, join(temporary, spriteName)),
        writeFile(join(temporary, "pet.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
      ]);
      try {
        await rename(target, backup);
        backedUp = true;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      await rename(temporary, target);
      if (backedUp) await rm(backup, { recursive: true, force: true });
      return { id, validation };
    } catch (error) {
      await rm(temporary, { recursive: true, force: true }).catch(() => {});
      if (backedUp) {
        await rm(target, { recursive: true, force: true }).catch(() => {});
        await rename(backup, target).catch(() => {});
      }
      throw error;
    }
  }
}
