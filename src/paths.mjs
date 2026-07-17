import { homedir, platform } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

export function expandHome(value, home = homedir()) {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError("path must be a non-empty string");
  }
  if (value === "~") return home;
  if (value.startsWith("~/") || value.startsWith("~\\")) {
    return resolve(home, value.slice(2));
  }
  return isAbsolute(value) ? resolve(value) : resolve(value);
}

export function defaultStateRoot({ home = homedir(), os = platform(), env = process.env } = {}) {
  if (env.CODEX_SKIN_HUB_HOME) return expandHome(env.CODEX_SKIN_HUB_HOME, home);
  if (os === "darwin") return join(home, "Library", "Application Support", "CodexSkinHub");
  if (os === "win32" && env.APPDATA) return join(env.APPDATA, "CodexSkinHub");
  return join(home, ".local", "state", "codex-skin-hub");
}

export function defaultConfig({ home = homedir() } = {}) {
  return {
    schemaVersion: 1,
    sources: [
      {
        type: "heige-studio",
        root: join(home, ".codex", "heige-codex-skin-studio"),
        userThemesRoot: join(home, "Library", "Application Support", "HeiGeCodexSkinStudio", "themes"),
        port: 9341
      },
      {
        type: "skin-packages",
        root: join(home, ".codex", "skills"),
        depth: 2
      }
    ]
  };
}
