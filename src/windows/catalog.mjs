const HEIGE_REPOSITORY = "https://github.com/HeiGeAi/heige-codex-skin-studio";
const HEIGE_DOWNLOAD = `${HEIGE_REPOSITORY}/archive/refs/heads/main.zip`;
const BUILDER_REPOSITORY = "https://github.com/kongxcer555/codex-skin-builder";
const BUILDER_DOWNLOAD = `${BUILDER_REPOSITORY}/archive/refs/heads/main.zip`;

const heigeThemes = [
  ["miku-488137", "Miku 488137", "和初音未来一起，把灵感写成代码", "hero.webp", ["主题主视觉", "四角色彩系统", "自定义品牌文案"]],
  ["genshin-dawn", "原神 · 晨曦", "明亮开放世界氛围与轻盈蓝金配色", "hero.webp", ["明亮背景", "蓝金色板", "轻量 CSS 转换"]],
  ["genshin-night", "原神 · 星夜", "深色璃月夜景与暖金高亮", "hero.webp", ["夜景背景", "暖金强调色", "轻量 CSS 转换"]],
  ["wuthering-echo", "鸣潮 · 共鸣", "暗色共鸣场景与冷蓝面板", "hero.webp", ["暗色背景", "冷蓝色板", "轻量 CSS 转换"]],
  ["wuthering-tide", "鸣潮 · 声骸", "荒野声骸场景与低饱和工作区", "hero.webp", ["荒野背景", "低饱和面板", "轻量 CSS 转换"]],
  ["naruto-hokage", "火影 · 鸣人", "暖色木叶场景与橙色强调", "hero.webp", ["木叶背景", "橙色强调色", "轻量 CSS 转换"]],
  ["naruto-sasuke", "火影 · 佐助", "深色雷光场景与红蓝对比", "hero.webp", ["雷光背景", "红蓝对比", "轻量 CSS 转换"]],
  ["deepspace-dawn", "恋与深空 · 晨曦", "柔和晨光场景与通透浅色面板", "hero.webp", ["晨光背景", "浅色面板", "轻量 CSS 转换"]],
  ["deepspace-star", "恋与深空 · 星辰", "星空场景与冷紫色工作氛围", "hero.webp", ["星空背景", "冷紫色板", "轻量 CSS 转换"]]
];

function heigeEntry([sourceId, name, description, hero, features]) {
  const sourcePath = `themes/${sourceId}`;
  return {
    id: `catalog-heige-${sourceId}`,
    importId: `heige-${sourceId}`,
    name,
    description,
    provider: "HeiGe Codex Skin Studio",
    providerKey: "heige",
    format: "theme.json",
    runtime: "Windows CSS 转换",
    installMode: "studio-import",
    platforms: ["macOS 原版", "Windows 转换支持"],
    previewUrl: `https://raw.githubusercontent.com/HeiGeAi/heige-codex-skin-studio/main/${sourcePath}/${hero}`,
    repositoryUrl: HEIGE_REPOSITORY,
    sourceUrl: `${HEIGE_REPOSITORY}/tree/main/${sourcePath}`,
    downloadUrl: HEIGE_DOWNLOAD,
    features,
    compatibility: "Windows 导入后使用受控 CSS 运行时，不执行上游脚本。窗口与全屏布局由本 Studio 的响应式样式负责。",
    rights: "代码许可与角色、图片素材权利边界以源仓库 LICENSE 和 NOTICE 为准。"
  };
}

const builderEntry = {
  id: "catalog-builder-codex-monthly-salary-cat-skin",
  importId: "builder-codex-monthly-salary-cat-skin",
  name: "Codex 月薪喵",
  description: "12 帧循环 GIF、原生功能卡和可恢复 renderer 注入的 Builder 参考皮肤。",
  provider: "Codex Skin Builder",
  providerKey: "builder",
  format: "skin.json",
  runtime: "Builder 增强运行时",
  installMode: "studio-import",
  platforms: ["macOS 原版", "Windows renderer 适配"],
  previewUrl: "https://raw.githubusercontent.com/kongxcer555/codex-skin-builder/main/assets/reference-skin/assets/salary-cat-source.png",
  repositoryUrl: BUILDER_REPOSITORY,
  sourceUrl: `${BUILDER_REPOSITORY}/tree/main/assets/reference-skin`,
  downloadUrl: BUILDER_DOWNLOAD,
  features: ["12 帧循环 GIF", "自定义 renderer DOM", "路由变化自动修复", "静态图片回退"],
  compatibility: "包含 renderer JavaScript。下载并导入后，首次应用需要确认信任；Codex 更新后应重新检查 DOM 适配。",
  rights: "代码许可与图片素材权利边界以源仓库 LICENSE 和 NOTICE 为准。"
};

const dreamSkinEntry = {
  id: "catalog-community-fei-away-codex-dream-skin",
  name: "Codex Dream Skin",
  description: "面向官方 Codex 桌面应用的完整主题系统，包含 Windows CDP 注入、托盘控制、主题保存与恢复。",
  provider: "Fei-Away",
  providerKey: "community",
  format: "theme.json + CSS + renderer",
  runtime: "Windows CDP 增强皮肤",
  installMode: "external-package",
  platforms: ["Windows", "macOS"],
  previewUrl: "https://raw.githubusercontent.com/Fei-Away/Codex-Dream-Skin/main/docs/images/screenshot-windows-hero.png",
  repositoryUrl: "https://github.com/Fei-Away/Codex-Dream-Skin",
  sourceUrl: "https://github.com/Fei-Away/Codex-Dream-Skin/tree/main/windows",
  downloadUrl: "https://github.com/Fei-Away/Codex-Dream-Skin/archive/refs/heads/main.zip",
  features: ["Windows 专用 CDP 运行时", "主题托盘与快捷方式", "背景导入和主题保存", "纯背景提示词与参考图指南", "恢复官方外观", "首页与任务页分别适配"],
  compatibility: "Windows 版本要求官方 Microsoft Store Codex、Node.js 22+ 和 PowerShell 5.1+，并使用源仓库自己的安装脚本。Studio 只提供详情与下载入口，不会自动执行该仓库脚本。",
  rights: "仓库未声明统一 SPDX 许可证；代码、图片、角色和品牌素材的使用边界以源仓库 README、NOTICE 与作者说明为准。"
};

const marketSkins = [
  {
    id: "bamboo-panda",
    name: "竹影熊猫",
    description: "熊猫、竹影与成都松弛感主题，提供独立 Windows Beta 安装、验证和恢复入口。",
    preview: "docs/images/bamboo-panda-codex-workspace-preview.jpg",
    source: "codex-skin/bamboo-panda/windows",
    download: "https://github.com/fantuan-lab/codex-skin-market/releases/download/bamboo-panda-v0.1.0-beta.1/codex-bamboo-panda-windows-beta1.zip"
  },
  {
    id: "moon-spirit",
    name: "月影灵编",
    description: "月下灵光与冷紫工作台主题，提供独立 Windows Beta 安装、验证和恢复入口。",
    preview: "docs/images/moon-spirit-codex-workspace-preview.png",
    source: "codex-skin/moon-spirit/windows",
    download: "https://github.com/fantuan-lab/codex-skin-market/releases/download/v0.1.0-beta.1/codex-moon-spirit-windows-beta1.zip"
  }
].map((skin) => ({
  id: `catalog-market-${skin.id}`,
  name: skin.name,
  description: skin.description,
  provider: "Codex Skin Lab",
  providerKey: "community",
  format: "Windows ZIP 皮肤包",
  runtime: "Windows CDP 完整皮肤",
  installMode: "external-package",
  platforms: ["Windows 10", "Windows 11"],
  previewUrl: `https://raw.githubusercontent.com/fantuan-lab/codex-skin-market/main/${skin.preview}`,
  repositoryUrl: "https://github.com/fantuan-lab/codex-skin-market",
  sourceUrl: `https://github.com/fantuan-lab/codex-skin-market/tree/main/${skin.source}`,
  downloadUrl: skin.download,
  features: ["独立 Windows 发布包", "安装与启动入口", "验证截图流程", "完整恢复入口"],
  compatibility: "公开 Beta 皮肤，使用本机回环 CDP，不修改 WindowsApps 或 app.asar。下载后使用皮肤包自带的 Windows 安装和恢复入口。",
  rights: "衍生代码遵循仓库声明，原创图片许可见各皮肤包内 ARTWORK-LICENSE；安装前应核对 Release SHA256。"
}));

const skinKitProfiles = [
  ["open-portal", "Open Portal", "绿色传送门与深色开发工作台。", "profiles/open-portal/open-portal.png"],
  ["deep-space", "Deep Space Mission Control", "地球辉光与轨道任务控制主题。", "assets/readme/deep-space-preview.png"],
  ["world-cup", "World Cup Night", "球场灯光下的深蓝比赛日工作台。", "assets/readme/world-cup-night-preview.png"],
  ["aurora-veil", "Aurora Veil", "极光夜空与青紫色创作工作台。", "assets/readme/aurora-veil-preview.png"],
  ["ember-bloom", "Ember Bloom", "暖光花瓣与柔和橙红面板主题。", "assets/readme/ember-bloom-preview.png"]
].map(([id, name, description, preview]) => ({
  id: `catalog-skinkit-${id}`,
  name,
  description,
  provider: "Codex SkinKit",
  providerKey: "community",
  format: "SkinKit theme.json",
  runtime: "SkinKit Windows 主题",
  installMode: "external-package",
  platforms: ["Windows 10/11 x64"],
  previewUrl: `https://raw.githubusercontent.com/ismoshushi/codex-skinkit/main/${preview}`,
  repositoryUrl: "https://github.com/ismoshushi/codex-skinkit",
  sourceUrl: `https://github.com/ismoshushi/codex-skinkit/tree/main/profiles/${id}`,
  downloadUrl: "https://github.com/ismoshushi/codex-skinkit/archive/refs/heads/main.zip",
  features: ["完整 SkinKit 主题配置", "Windows 主题切换", "验证截图", "恢复官方外观"],
  compatibility: "通过 Codex SkinKit 管理中心安装和切换，要求 Microsoft Store Codex、Windows x64 与 PowerShell 5.1+。",
  rights: "SkinKit 代码采用 MIT License；用户图片和第三方素材仍由各自权利人所有。"
}));

const awesomePacks = [
  ["asuka-eva02", "NERV EVA-02 Asuka Terminal", "明日香与 EVA 二号机的 NERV 指挥中心主题。", "asuka-eva02-1.0.0.codexskin", "537a6ed1e62eb2acb391e24aa050d03f8859c0bcfa1783c484f64e0e22434e57"],
  ["guts-terminal", "TPC GUTS Command Terminal", "迪迦奥特曼 TPC/GUTS 素材化指挥终端主题。", "guts-terminal-1.0.0.codexskin", "7fb016c046454339c17860def086e05694723df6419ec2ea3c0e8c06d5526979"],
  ["kaworu-mark06", "SEELE Mark.06 Kaworu Terminal", "渚薰与 Mark.06 的深紫月光 Terminal Dogma 主题。", "kaworu-mark06-1.0.0.codexskin", "9f499674f376f4fe22f9d8314ac30f6d55ad18f4b1868bdd5712e4b7ae89ca46"],
  ["rei-eva00", "NERV EVA-00 Rei Prototype", "绫波丽与 EVA 零号机的冷静原型机实验终端。", "rei-eva00-1.0.0.codexskin", "95b8df2fb95b6fc37a9908bc55be91a505aaebc8a745d76b3b862c6ce3b756e0"],
  ["shinji-eva01", "NERV EVA-01 Shinji Terminal", "碇真嗣与 EVA 初号机的同步诊断主题。", "shinji-eva01-1.0.0.codexskin", "4639d8734b3e6999776b715c5427a0b4cd57c8e7ef14088d8782fc61f0ba0870"]
].map(([id, name, description, pack, digest]) => ({
  id: `catalog-awesome-${id}`,
  name,
  description,
  provider: "Awesome Codex Skins",
  providerKey: "community",
  format: ".codexskin v1",
  runtime: "打包验证皮肤",
  installMode: "external-package",
  platforms: ["Codex App Manager", "Codex Theme Studio CLI"],
  previewUrl: `https://raw.githubusercontent.com/Wangnov/awesome-codex-skins/main/dist-catalog/previews/${id}.webp`,
  repositoryUrl: "https://github.com/Wangnov/awesome-codex-skins",
  sourceUrl: `https://github.com/Wangnov/awesome-codex-skins/tree/main/skins/${id}`,
  downloadUrl: `https://github.com/Wangnov/awesome-codex-skins/raw/refs/heads/main/dist-catalog/packs/${pack}`,
  features: ["已生成 .codexskin 包", "真机截图预览", "目录质量门", `SHA256 ${digest.slice(0, 12)}…`],
  compatibility: "目录包已针对 Codex 26.707.91948 生成。Windows 推荐使用 Codex App Manager 导入；Studio 当前不直接执行该外部运行时。",
  rights: "代码采用 MIT License；涉及角色或 IP 的皮肤标记为 personal-use，须遵守仓库 DISCLAIMER 与非商业使用边界。"
}));

const ssyaiDream = {
  id: "catalog-community-ssyai-dream",
  name: "世事宜梦境",
  description: "粉紫星光、角色主视觉和氛围化工作台组成的 Windows Dream Skin。",
  provider: "xnydl",
  providerKey: "community",
  format: "theme.json + CSS + renderer",
  runtime: "Windows CDP 完整皮肤",
  installMode: "external-package",
  platforms: ["Windows", "macOS"],
  previewUrl: "https://raw.githubusercontent.com/xnydl/codex-dream-skin/main/windows/assets/dream-reference.jpg",
  repositoryUrl: "https://github.com/xnydl/codex-dream-skin",
  sourceUrl: "https://github.com/xnydl/codex-dream-skin/tree/main/windows",
  downloadUrl: "https://github.com/xnydl/codex-dream-skin/archive/refs/heads/main.zip",
  features: ["Windows CDP 注入", "角色主视觉", "主题文案", "安装与恢复脚本"],
  compatibility: "使用源仓库 Windows 安装流程；运行要求和当前 Codex 兼容边界以仓库 README 为准。",
  rights: "项目代码采用 MIT License；角色图片和其他视觉素材不因代码许可自动获得再分发授权。"
};

const toolRepositories = [
  ["HeiGeAi/heige-codex-skin-studio", "HeiGe Skin Studio", "皮肤设计与主题集合", "设计器"],
  ["kongxcer555/codex-skin-builder", "Codex Skin Builder", "增强皮肤参考实现与构建工具", "构建工具"],
  ["aiwenjie777/codex-skin-skill", "Codex Skin Skill", "通过 Agent Skill 生成和维护皮肤", "Agent Skill"],
  ["Finderchangchang/codex-autoskin", "Codex AutoSkin", "从参考图生成皮肤的自动化引擎", "生成工具"],
  ["ZhjGo/codex-skin-manager", "Codex Skin Manager", "安装、整理和切换皮肤的管理器", "管理器"],
  ["fantuan-lab/codex-skin-market", "Codex Skin Lab", "提供皮肤发布包和安全说明的社区市场", "皮肤市场"],
  ["ismoshushi/codex-skinkit", "Codex SkinKit", "包含五套主题的 Windows 管理工具包", "Windows 工具包"],
  ["Wangnov/awesome-codex-skins", "Awesome Codex Skins", ".codexskin 规范、画廊和制作流水线", "规范与画廊"],
  ["qwertysc/Codex-Skin-Workshop", "Codex Skin Workshop", "可视化制作和调试 Codex 皮肤", "制作工具"],
  ["aithink001/Codex-Dream-Skin-Themes", "Dream Skin Themes Skill", "Dream Skin 提示词和 Agent Skill 集合", "提示词与 Skill"]
];

function toolEntry([repository, name, description, category]) {
  const repositoryUrl = `https://github.com/${repository}`;
  return {
    id: `tool-${repository.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name,
    description,
    category,
    provider: repository.split("/")[0],
    repositoryUrl,
    sourceUrl: repositoryUrl,
    downloadUrl: `${repositoryUrl}/archive/HEAD.zip`
  };
}

const catalog = [
  dreamSkinEntry,
  ...marketSkins,
  ...skinKitProfiles,
  ...awesomePacks,
  ssyaiDream,
  ...heigeThemes.map(heigeEntry),
  builderEntry
];

const tools = toolRepositories.map(toolEntry);

export function catalogEntries() {
  return catalog.map((entry) => ({ ...entry, features: [...entry.features], platforms: [...entry.platforms] }));
}

export function toolCatalogEntries() {
  return tools.map((entry) => ({ ...entry }));
}

export function sourceMetadata(origin, sourceId) {
  if (origin === "heige") {
    const entry = catalog.find((item) => item.providerKey === "heige" && item.importId === `heige-${sourceId}`);
    if (entry) return { repositoryUrl: entry.repositoryUrl, sourceUrl: entry.sourceUrl, downloadUrl: entry.downloadUrl };
  }
  if (origin === "builder") {
    return { repositoryUrl: builderEntry.repositoryUrl, sourceUrl: builderEntry.sourceUrl, downloadUrl: builderEntry.downloadUrl };
  }
  return null;
}
