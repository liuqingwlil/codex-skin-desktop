import { loadConfig, resolveRuntimePaths } from "./config.mjs";
import { discoverSkins } from "./registry.mjs";
import { StateStore } from "./state-store.mjs";
import { registryMap, SwitchService } from "./switch-service.mjs";

export async function createAppContext(options = {}) {
  const paths = resolveRuntimePaths(options);
  const config = await loadConfig(paths.configPath);
  const discovery = await discoverSkins(config);
  const stateStore = new StateStore(paths.stateRoot);
  const service = new SwitchService({ registry: registryMap(discovery.skins), stateStore });
  return { ...paths, config, discovery, stateStore, service };
}
