import { mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const EMPTY_STATE = {
  schemaVersion: 1,
  revision: 0,
  activeSkinId: null,
  status: "idle",
  lastTransition: null
};

export class StateStore {
  constructor(root) {
    this.root = root;
    this.statePath = join(root, "state.json");
    this.lockPath = join(root, "switch.lock");
  }

  async read() {
    try {
      const value = JSON.parse(await readFile(this.statePath, "utf8"));
      return value.schemaVersion === 1 ? value : { ...EMPTY_STATE };
    } catch (error) {
      if (error.code === "ENOENT") return { ...EMPTY_STATE };
      throw error;
    }
  }

  async write(next) {
    await mkdir(this.root, { recursive: true });
    const temporary = `${this.statePath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(temporary, this.statePath);
    return next;
  }

  async withLock(callback, { staleMs = 180_000 } = {}) {
    await mkdir(this.root, { recursive: true });
    let handle;
    try {
      handle = await open(this.lockPath, "wx", 0o600);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let lock;
      try { lock = JSON.parse(await readFile(this.lockPath, "utf8")); } catch { lock = null; }
      if (!lock?.createdAt || Date.now() - Date.parse(lock.createdAt) <= staleMs) {
        throw new Error("another skin switch is already running");
      }
      await rm(this.lockPath, { force: true });
      handle = await open(this.lockPath, "wx", 0o600);
    }
    try {
      await handle.writeFile(JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() }));
      return await callback();
    } finally {
      await handle.close();
      await rm(this.lockPath, { force: true });
    }
  }
}
