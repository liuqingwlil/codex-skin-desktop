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
  platforms: ["macOS 原版", "Windows renderer 适配"],
  previewUrl: "https://raw.githubusercontent.com/kongxcer555/codex-skin-builder/main/assets/reference-skin/assets/salary-cat-source.png",
  repositoryUrl: BUILDER_REPOSITORY,
  sourceUrl: `${BUILDER_REPOSITORY}/tree/main/assets/reference-skin`,
  downloadUrl: BUILDER_DOWNLOAD,
  features: ["12 帧循环 GIF", "自定义 renderer DOM", "路由变化自动修复", "静态图片回退"],
  compatibility: "包含 renderer JavaScript。下载并导入后，首次应用需要确认信任；Codex 更新后应重新检查 DOM 适配。",
  rights: "代码许可与图片素材权利边界以源仓库 LICENSE 和 NOTICE 为准。"
};

const communityRepositories = [
  ["Fei-Away/Codex-Dream-Skin", "Codex Dream Skin", "社区主题项目，提供 Codex 桌面端视觉主题与使用说明。", "主题项目"],
  ["xnydl/codex-dream-skin", "Codex Dream Skin 社区版", "面向 Codex 桌面端的主题资源与安装方案。", "主题项目"],
  ["aiwenjie777/codex-skin-skill", "Codex Skin Skill", "使用自动化工作流生成和维护 Codex 皮肤的项目。", "生成工具"],
  ["Finderchangchang/codex-autoskin", "Codex AutoSkin", "自动化安装与切换 Codex 皮肤的社区工具。", "管理工具"],
  ["ZhjGo/codex-skin-manager", "Codex Skin Manager", "用于整理、安装和切换 Codex 皮肤的管理器。", "管理工具"],
  ["aithink001/Codex-Dream-Skin-Themes", "Dream Skin Themes", "Codex Dream Skin 的社区主题集合。", "主题集合"],
  ["fantuan-lab/codex-skin-market", "Codex Skin Market", "面向 Codex 皮肤发现与分发的社区市场项目。", "主题市场"],
  ["ismoshushi/codex-skinkit", "Codex SkinKit", "用于制作 Codex 皮肤包的工具与规范。", "制作工具"],
  ["Wangnov/awesome-codex-skins", "Awesome Codex Skins", "社区维护的 Codex 皮肤与相关工具索引。", "资源索引"],
  ["qwertysc/Codex-Skin-Workshop", "Codex Skin Workshop", "可视化制作和调试 Codex 皮肤的社区工作台。", "制作工具"]
];

function communityEntry([repository, name, description, category]) {
  const repositoryUrl = `https://github.com/${repository}`;
  return {
    id: `catalog-community-${repository.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name,
    description,
    provider: repository.split("/")[0],
    providerKey: "community",
    format: category,
    runtime: "请查看项目说明",
    platforms: ["以源仓库说明为准"],
    previewUrl: `https://opengraph.githubassets.com/1/${repository}`,
    repositoryUrl,
    sourceUrl: repositoryUrl,
    downloadUrl: `${repositoryUrl}/archive/HEAD.zip`,
    features: [category, "GitHub 源地址", "独立下载与许可说明"],
    compatibility: "此条目仅提供项目发现和外部跳转，不会内置或自动执行第三方内容。下载后请依据项目详情确认 Windows 与当前 Codex 版本兼容性。",
    rights: "代码许可和图片、角色、品牌素材权利边界以对应 GitHub 仓库的 LICENSE、NOTICE 与作者说明为准。"
  };
}

const catalog = [...heigeThemes.map(heigeEntry), builderEntry, ...communityRepositories.map(communityEntry)];

export function catalogEntries() {
  return catalog.map((entry) => ({ ...entry, features: [...entry.features], platforms: [...entry.platforms] }));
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
