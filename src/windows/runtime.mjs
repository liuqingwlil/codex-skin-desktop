import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { discoverTargets, evaluateTarget } from "./cdp-client.mjs";
import { findDebugEndpoint, restartCodexWithDebug, windowsCodexStatus } from "./codex-discovery.mjs";
import { buildSkinExpression, CLEANUP_EXPRESSION, markerExpression } from "./payload.mjs";

export class WindowsSkinRuntime {
  constructor({ statePath, loadSkin, watcherIntervalMs = 1600 }) {
    this.statePath = statePath;
    this.loadSkin = loadSkin;
    this.watcherIntervalMs = watcherIntervalMs;
    this.active = null;
    this.payload = null;
    this.timer = null;
    this.ticking = false;
  }

  async readState() {
    try { return JSON.parse(await readFile(this.statePath, "utf8")); }
    catch (error) {
      if (error.code === "ENOENT") return { schemaVersion: 1, activeSkinId: null, port: null };
      throw error;
    }
  }

  async writeState(value) {
    await mkdir(dirname(this.statePath), { recursive: true });
    const temporary = `${this.statePath}.tmp-${process.pid}`;
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(temporary, this.statePath);
  }

  async initialize() {
    const state = await this.readState();
    if (!state.activeSkinId) return;
    try {
      const skin = await this.loadSkin(state.activeSkinId);
      this.active = { skin, port: state.port ?? 9229 };
      this.payload = await buildSkinExpression(skin.root, skin.manifest);
      this.startWatcher();
      await this.tick();
    } catch {
      await this.writeState({ schemaVersion: 1, activeSkinId: null, port: null, updatedAt: new Date().toISOString() });
      this.active = null;
      this.payload = null;
    }
  }

  async status() {
    const codex = await windowsCodexStatus();
    return {
      codex,
      activeSkinId: this.active?.skin.manifest.id ?? (await this.readState()).activeSkinId,
      watcherRunning: Boolean(this.timer)
    };
  }

  async apply(skinId) {
    const skin = await this.loadSkin(skinId);
    let endpoint = await findDebugEndpoint();
    if (!endpoint) {
      const error = new Error("Codex is not running in skin mode. Restart Codex from the studio first.");
      error.code = "CODEX_DEBUG_UNAVAILABLE";
      throw error;
    }
    const payload = await buildSkinExpression(skin.root, skin.manifest);
    const previous = this.active ? { ...this.active, payload: this.payload } : null;
    const results = [];
    try {
      for (const target of endpoint.targets) results.push(await evaluateTarget(target, payload));
    } catch (error) {
      if (previous?.payload) {
        const rollbackErrors = [];
        for (const target of endpoint.targets) {
          try { await evaluateTarget(target, previous.payload); }
          catch (rollbackError) { rollbackErrors.push(rollbackError.message); }
        }
        if (rollbackErrors.length) throw new Error(`${error.message}; previous skin rollback failed: ${rollbackErrors.join("; ")}`);
      }
      throw error;
    }
    this.active = { skin, port: endpoint.port };
    this.payload = payload;
    await this.writeState({
      schemaVersion: 1,
      activeSkinId: skin.manifest.id,
      port: endpoint.port,
      updatedAt: new Date().toISOString()
    });
    this.startWatcher();
    return { skinId, port: endpoint.port, applied: results.length, results };
  }

  async restartCodex(port = null) {
    // 优先复用用户当前连接端口，避免不同安装环境被强制改回固定端口。
    const endpoint = await findDebugEndpoint();
    const state = await this.readState();
    const targetPort = port ?? endpoint?.port ?? state.port ?? 9229;
    const result = await restartCodexWithDebug({ port: targetPort });
    if (this.active) await this.tick();
    return result;
  }

  async deactivate() {
    const state = await this.readState();
    const endpoint = state.port ? { port: state.port, targets: await discoverTargets(state.port).catch(() => []) } : await findDebugEndpoint();
    const results = [];
    for (const target of endpoint?.targets ?? []) results.push(await evaluateTarget(target, CLEANUP_EXPRESSION));
    this.stopWatcher();
    this.active = null;
    this.payload = null;
    await this.writeState({ schemaVersion: 1, activeSkinId: null, port: null, updatedAt: new Date().toISOString() });
    return { removed: results.length };
  }

  startWatcher() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick().catch(() => {}), this.watcherIntervalMs);
  }

  stopWatcher() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    if (!this.active || !this.payload || this.ticking) return;
    this.ticking = true;
    try {
      let targets;
      try { targets = await discoverTargets(this.active.port, { timeoutMs: 900 }); }
      catch { return; }
      for (const target of targets) {
        try {
          const current = await evaluateTarget(target, markerExpression(this.active.skin.manifest.id));
          if (!current) await evaluateTarget(target, this.payload);
        } catch {
          // A renderer can disappear between discovery and connection.
        }
      }
    } finally {
      this.ticking = false;
    }
  }

  dispose() {
    this.stopWatcher();
  }
}
