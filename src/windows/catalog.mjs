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

const catalog = [...heigeThemes.map(heigeEntry), builderEntry];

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
