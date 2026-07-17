import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

const themes = [
  {
    id: "codex-light",
    name: "Codex Light",
    description: "清晰的浅色终端配色，适合白天阅读 Codex CLI 输出。",
    background: "#F7FBFF", foreground: "#17344F", cursor: "#24C9D7",
    black: "#17344F", red: "#B42318", green: "#087443", yellow: "#9A6700", blue: "#1D4ED8", purple: "#7C3AED", cyan: "#0E7490", white: "#F7FBFF",
    brightBlack: "#526579", brightRed: "#D92D20", brightGreen: "#099250", brightYellow: "#B54708", brightBlue: "#2563EB", brightPurple: "#9333EA", brightCyan: "#0891B2", brightWhite: "#FFFFFF"
  },
  {
    id: "codex-dark",
    name: "Codex Dark",
    description: "低眩光深色方案，Codex CLI 会继承宿主终端颜色。",
    background: "#101820", foreground: "#E6F4F1", cursor: "#56D7DF",
    black: "#101820", red: "#FF7B72", green: "#7EE787", yellow: "#F2CC60", blue: "#79C0FF", purple: "#D2A8FF", cyan: "#56D7DF", white: "#E6F4F1",
    brightBlack: "#52606D", brightRed: "#FFA198", brightGreen: "#A5F3A1", brightYellow: "#FFE08A", brightBlue: "#A5D8FF", brightPurple: "#E2C5FF", brightCyan: "#8BE9FD", brightWhite: "#FFFFFF"
  },
  {
    id: "codex-neon-workshop",
    name: "Neon Workshop",
    description: "青色与粉色高对比主题，适合长时间编程与演示。",
    background: "#111827", foreground: "#F8FAFC", cursor: "#24C9D7",
    black: "#111827", red: "#FB7185", green: "#34D399", yellow: "#FBBF24", blue: "#60A5FA", purple: "#C084FC", cyan: "#22D3EE", white: "#F8FAFC",
    brightBlack: "#475569", brightRed: "#FDA4AF", brightGreen: "#6EE7B7", brightYellow: "#FDE68A", brightBlue: "#93C5FD", brightPurple: "#E9D5FF", brightCyan: "#67E8F9", brightWhite: "#FFFFFF"
  }
];

function settingsCandidates() {
  const local = process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local");
  return [
    join(local, "Packages", "Microsoft.WindowsTerminal_8wekyb3d8bbwe", "LocalState", "settings.json"),
    join(local, "Packages", "Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe", "LocalState", "settings.json")
  ];
}

function scheme(theme) {
  const { id, name, description, ...colors } = theme;
  return { name: `Codex ${name}`, ...colors };
}

export class TerminalThemeService {
  constructor({ shell }) { this.shell = shell; }

  list() { return themes.map((theme) => ({ ...theme, scheme: scheme(theme) })); }

  async findSettings() {
    for (const path of settingsCandidates()) {
      try { await readFile(path, "utf8"); return path; } catch { /* try next */ }
    }
    return settingsCandidates()[0];
  }

  async install(id) {
    const theme = themes.find((item) => item.id === id);
    if (!theme) throw new Error("Unknown terminal theme");
    const path = await this.findSettings();
    let settings = {};
    try { settings = JSON.parse(await readFile(path, "utf8")); } catch (error) {
      if (error.code !== "ENOENT") throw new Error("Windows Terminal settings.json is not valid JSON");
    }
    if (!Array.isArray(settings.schemes)) settings.schemes = [];
    const next = scheme(theme);
    const existing = settings.schemes.findIndex((item) => item?.name === next.name);
    if (existing >= 0) settings.schemes[existing] = next;
    else settings.schemes.push(next);
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.codex-tmp`;
    try {
      try { await copyFile(path, `${path}.codex-backup`); } catch (error) { if (error.code !== "ENOENT") throw error; }
      await writeFile(temporary, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
      await rename(temporary, path);
    } finally {
      try { await rename(temporary, path); } catch { /* already moved */ }
    }
    return { path, theme: next };
  }

  async openSettings() {
    const path = await this.findSettings();
    await mkdir(dirname(path), { recursive: true });
    try { await readFile(path, "utf8"); } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await writeFile(path, "{}\n", "utf8");
    }
    await this.shell.openPath(path);
    return path;
  }
}
