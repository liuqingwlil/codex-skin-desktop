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

const catalog = [
  {
    id: "cli-theme-codex-terminal-themes",
    name: "Codex Terminal Themes",
    description: "包含 204 个 TextMate 主题、在线画廊和可选 npm 安装器的 Codex 终端主题库。",
    provider: "Nick2bad4u",
    providerKey: "cli-community",
    format: ".tmTheme + metadata JSON",
    runtime: "Codex CLI TextMate 主题",
    platforms: ["Windows", "macOS", "Linux"],
    previewUrl: "https://raw.githubusercontent.com/Nick2bad4u/codex-terminal-themes/main/docs/assets/theme-gallery-header.png",
    repositoryUrl: "https://github.com/Nick2bad4u/codex-terminal-themes",
    sourceUrl: "https://github.com/Nick2bad4u/codex-terminal-themes/tree/main/themes",
    downloadUrl: "https://github.com/Nick2bad4u/codex-terminal-themes/archive/refs/heads/main.zip",
    features: ["204 个 TextMate 主题", "Codex Noir 系列", "在线主题画廊", "npm 选择与安装工具"],
    compatibility: "主题文件可放入用户级 .codex/themes，也可供 bat 等支持 TextMate 的终端工具使用。应用只提供来源入口，不执行 npm 命令。",
    rights: "项目代码和主题集合采用 MIT 许可证；第三方派生主题仍应遵循各自的来源和许可说明。"
  },
  {
    id: "cli-theme-codex-neon-backup",
    name: "Codex Neon Terminal",
    description: "Windows Terminal 的 Codex Neon 配色、PowerShell 提示符和可回滚恢复脚本备份。",
    provider: "GaussNoob",
    providerKey: "cli-community",
    format: "Windows Terminal JSON + PowerShell",
    runtime: "Windows Terminal 主题",
    platforms: ["Windows"],
    previewUrl: "https://opengraph.githubassets.com/1/GaussNoob/terminal-theme-codex-neon-backup",
    repositoryUrl: "https://github.com/GaussNoob/terminal-theme-codex-neon-backup",
    sourceUrl: "https://github.com/GaussNoob/terminal-theme-codex-neon-backup/blob/master/windows-terminal-settings.json",
    downloadUrl: "https://github.com/GaussNoob/terminal-theme-codex-neon-backup/archive/refs/heads/master.zip",
    features: ["Codex Neon 色板", "PowerShell PSReadLine 配色", "Git 提示符", "写入前时间戳备份"],
    compatibility: "这是 Windows Terminal 和 PowerShell 宿主主题，不是 Codex 原生配置。运行恢复脚本前应查看脚本内容并备份现有终端设置。",
    rights: "源仓库未声明 SPDX 许可证；复制、修改和分发前应向作者确认许可范围。"
  },
  {
    id: "cli-theme-codex-cli-ultra",
    name: "Codex CLI Ultra",
    description: "探索 Codex CLI 本地化、状态栏和声明式主题包的早期实验框架。",
    provider: "Cec1c",
    providerKey: "cli-community",
    format: "Rust + Fluent/FTL + PowerShell",
    runtime: "实验性 CLI 主题框架",
    platforms: ["Windows 11 优先"],
    previewUrl: "https://opengraph.githubassets.com/1/Cec1c/codex-cli-ultra",
    repositoryUrl: "https://github.com/Cec1c/codex-cli-ultra",
    sourceUrl: "https://github.com/Cec1c/codex-cli-ultra/tree/main/docs",
    downloadUrl: "https://github.com/Cec1c/codex-cli-ultra/archive/refs/heads/main.zip",
    features: ["声明式语言包", "状态栏主题方向", "版本锚点校验", "事务安装与回滚"],
    compatibility: "项目明确标记为早期实验，当前锁定特定 Codex CLI 版本且需要源码构建，不应替代官方发行版。",
    rights: "项目采用 GPL-3.0 许可证，使用或分发衍生版本时必须遵守相应开源义务。"
  },
  {
    id: "cli-theme-dragon-codex",
    name: "Dragon Codex",
    description: "基于 Codex CLI 源码修改品牌标题和深色消息气泡的 Dragon 定制版本。",
    provider: "Zhanghaohao666",
    providerKey: "cli-community",
    format: "Rust source patch",
    runtime: "Codex CLI 源码定制",
    platforms: ["需要 Rust 工具链"],
    previewUrl: "https://opengraph.githubassets.com/1/Zhanghaohao666/dragon-codex",
    repositoryUrl: "https://github.com/Zhanghaohao666/dragon-codex",
    sourceUrl: "https://github.com/Zhanghaohao666/dragon-codex/tree/master/patches",
    downloadUrl: "https://github.com/Zhanghaohao666/dragon-codex/archive/refs/heads/master.zip",
    features: ["Dragon 品牌标题", "深蓝灰消息气泡", "少量 Rust 源码补丁", "可查看的构建脚本"],
    compatibility: "这是针对特定 Codex CLI 版本的源码分支，需要 Rust 编译和手动替换。Codex 更新后必须重新核对补丁，不支持从 Studio 一键安装。",
    rights: "源仓库未声明 SPDX 许可证；上游 Codex 代码与定制补丁分别受其来源许可证约束。"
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

  catalog() { return catalog.map((entry) => ({ ...entry, features: [...entry.features], platforms: [...entry.platforms] })); }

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
