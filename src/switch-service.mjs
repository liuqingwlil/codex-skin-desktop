import { platform } from "node:os";

import { activationCommand, deactivationCommand, formatCommand } from "./adapters.mjs";
import { runCommand } from "./command-runner.mjs";

function transition(state, values) {
  return {
    ...state,
    ...values,
    schemaVersion: 1,
    revision: (state.revision ?? 0) + 1,
    lastTransition: {
      at: new Date().toISOString(),
      ...values.lastTransition
    }
  };
}

export class SwitchService {
  constructor({ registry, stateStore, runner = runCommand, os = platform() }) {
    this.registry = registry;
    this.stateStore = stateStore;
    this.runner = runner;
    this.os = os;
  }

  async status() {
    return this.stateStore.read();
  }

  async plan(targetId) {
    const state = await this.stateStore.read();
    const current = state.activeSkinId ? this.registry.get(state.activeSkinId) : null;
    const target = targetId ? this.registry.get(targetId) : null;
    if (targetId && !target) throw new Error(`skin not found: ${targetId}`);
    if (state.activeSkinId && !current) throw new Error(`active skin is no longer discoverable: ${state.activeSkinId}`);
    const commands = [];
    if (current && (!target || current.kind !== "heige-theme" || target.kind !== "heige-theme")) {
      commands.push({ phase: "deactivate", skinId: current.id, command: deactivationCommand(current) });
    }
    if (target && target.id !== current?.id) commands.push({ phase: "activate", skinId: target.id, command: activationCommand(target) });
    return { state, current, target, commands };
  }

  async switchTo(targetId, { dryRun = false, onOutput } = {}) {
    return this.stateStore.withLock(async () => {
      const plan = await this.plan(targetId);
      const publicPlan = plan.commands.map((item) => ({
        phase: item.phase,
        skinId: item.skinId,
        command: formatCommand(item.command)
      }));
      if (dryRun) return { changed: plan.current?.id !== plan.target?.id, dryRun: true, plan: publicPlan, state: plan.state };
      if (this.os !== "darwin") throw new Error("live skin switching is supported on macOS only; use --dry-run to inspect the plan");
      if (plan.current?.id === plan.target?.id) return { changed: false, state: plan.state, plan: [] };

      let deactivated = false;
      try {
        for (const item of plan.commands) {
          await this.runner(item.command, { onOutput });
          if (item.phase === "deactivate") deactivated = true;
        }
        const next = transition(plan.state, {
          activeSkinId: plan.target?.id ?? null,
          status: plan.target ? "active" : "idle",
          lastTransition: { action: plan.target ? "switch" : "deactivate", from: plan.current?.id ?? null, to: plan.target?.id ?? null, ok: true }
        });
        await this.stateStore.write(next);
        return { changed: true, state: next, plan: publicPlan };
      } catch (error) {
        let rollbackError = null;
        if (deactivated && plan.current) {
          try { await this.runner(activationCommand(plan.current), { onOutput }); }
          catch (rollback) { rollbackError = rollback; }
        }
        const next = transition(plan.state, {
          activeSkinId: rollbackError ? null : plan.current?.id ?? null,
          status: rollbackError ? "error" : plan.current ? "active" : "idle",
          lastTransition: {
            action: "switch",
            from: plan.current?.id ?? null,
            to: plan.target?.id ?? null,
            ok: false,
            error: error.message,
            rollbackError: rollbackError?.message ?? null
          }
        });
        await this.stateStore.write(next);
        throw Object.assign(new Error(rollbackError ? `${error.message}; rollback failed: ${rollbackError.message}` : error.message), { state: next });
      }
    });
  }
}

export function registryMap(skins) {
  return new Map(skins.map((skin) => [skin.id, skin]));
}
