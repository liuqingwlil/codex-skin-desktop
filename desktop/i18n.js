(function initializeI18n() {
  const translations = new Map(Object.entries({
    "资源": "Resources", "创作": "Create", "皮肤库": "Skin Library", "GitHub 皮肤": "GitHub Skins",
    "宠物库": "Pet Library", "CLI 主题": "CLI Themes", "Codex CLI 主题": "Codex CLI Themes",
    "Codex 生成": "Codex Generator", "皮肤设计": "Skin Designer", "宠物设计": "Pet Designer", "生态工具": "Ecosystem Tools",
    "本地皮肤": "Local Skins", "本地宠物": "Local Pets", "GitHub 皮肤目录": "GitHub Skin Catalog",
    "Petdex 宠物目录": "Petdex Pet Catalog", "终端主题": "Terminal Themes", "皮肤生态工具": "Skin Ecosystem Tools",
    "提示词生成皮肤": "Prompt-to-Skin", "新建皮肤": "New Skin", "新建宠物": "New Pet", "动作预览": "Animation Preview",
    "导入": "Import", "新建设计": "New Design", "浏览 Petdex": "Browse Petdex", "打开 Windows Terminal 设置": "Open Windows Terminal Settings",
    "导入主题文件": "Import Theme File", "恢复原生": "Restore Default", "详情": "Details", "查看详情": "View Details",
    "应用": "Apply", "当前": "Active", "编辑": "Edit", "删除": "Delete", "取消": "Cancel", "保存": "Save",
    "保存并应用": "Save and Apply", "生成并保存": "Generate and Save", "生成并应用": "Generate and Apply",
    "设置": "Settings", "常规": "General", "语言": "Language", "界面主题": "Appearance", "跟随系统": "Use system setting",
    "切换到 English": "Switch to English", "Switch to 简体中文": "切换到简体中文",
    "浅色": "Light", "深色": "Dark", "更新": "Updates", "当前版本": "Current version", "最新版本": "Latest version",
    "启动时自动检查更新": "Automatically check for updates at startup", "检查更新": "Check for updates", "下载更新": "Download update",
    "关闭": "Close", "确认操作": "Confirm action", "确认": "Confirm", "正在处理": "Working", "正在准备操作": "Preparing operation",
    "准备": "Preparing", "检测中": "Checking", "正在连接 Codex": "Connecting to Codex", "启用皮肤模式": "Enable skin mode",
    "Codex 已连接": "Codex connected", "等待皮肤模式": "Waiting for skin mode", "未找到 Codex": "Codex not found",
    "重启 Codex": "Restart Codex", "启动 Codex": "Start Codex", "本机 Codex 已就绪": "Local Codex is ready",
    "Codex CLI 尚未登录": "Codex CLI is not signed in", "未找到 Codex CLI": "Codex CLI not found",
    "搜索本地皮肤": "Search local skins", "搜索本地宠物": "Search local pets", "搜索名称或仓库": "Search names or repositories",
    "搜索名称、作者或类型": "Search names, authors, or types", "搜索工具或作者": "Search tools or authors",
    "还没有本地皮肤": "No local skins yet", "还没有本地宠物": "No local pets yet", "打开 Petdex 目录": "Open Petdex catalog",
    "浏览 GitHub 目录": "Browse GitHub catalog", "全部": "All", "社区": "Community", "加载更多": "Load more",
    "功能": "Features", "来源": "Source", "项目": "Project", "格式": "Format", "平台": "Platform", "返回": "Back",
    "背景位置": "Background position", "背景适配": "Background fit", "左": "Left", "居中": "Center", "右": "Right",
    "铺满": "Cover", "完整": "Contain", "基本信息": "Basic information", "名称": "Name", "说明": "Description",
    "主视觉": "Hero artwork", "颜色": "Colors", "外观": "Appearance", "宠物信息": "Pet information", "动作选择": "Animation selection",
    "打开项目仓库": "Open project repository", "打开设置": "Open settings", "应用链接与设置": "App links and settings", "检查失败": "Update check failed",
    "正在检查更新": "Checking for updates", "已是最新版本": "You're up to date", "发现新版本": "New version available",
    "尚未检查": "Not checked yet", "未获取": "Not available", "已保存设置": "Settings saved",
    "太阳与月亮": "Sun and moon", "切换到深色主题": "Switch to dark theme", "切换到浅色主题": "Switch to light theme",
    "自定义背景": "Custom background", "未设置图片": "No image selected", "选择自定义背景": "Choose custom background",
    "选择图片": "Choose image", "更换图片": "Change image", "移除自定义背景": "Remove custom background", "自定义背景已应用": "Custom background applied", "自定义背景已移除": "Custom background removed",
    "调整应用的显示语言与界面外观。": "Choose the application language and appearance.",
    "只检查 GitHub Release，不会自动安装。": "Checks GitHub Releases only and never installs automatically.",
    "偏好设置仅保存在当前 Windows 用户中。": "Preferences are stored for the current Windows user only.",
    "Codex CLI 会继承 Windows Terminal 的颜色。安装后请在终端配置中选择对应的 Codex 配色方案。": "Codex CLI uses Windows Terminal colors. Select the installed Codex scheme in your terminal profile.",
    "TextMate 与 Windows Terminal 配色可从详情页导入；实验性 CLI 源码项目只提供审阅和下载入口。": "Import TextMate and Windows Terminal themes from their detail pages. Experimental CLI projects provide source and download links only.",
    "从 Petdex 选择资源，下载后即可应用到 Codex。": "Choose a Petdex resource, then download and apply it to Codex.",
    "这里仅收录制作器、管理器、Skill、市场和规范项目。工具不会再出现在皮肤目录中。": "This section lists builders, managers, skills, markets, and specifications. Tools are kept separate from usable skins.",
    "描述想要的布局、颜色和界面氛围，并添加一张你有权使用的参考图。本机 Codex 会生成可继续编辑的结构化皮肤，而不是只把图片贴到窗口上。": "Describe the layout, colors, and mood, then add an image you are allowed to use. Local Codex generates an editable structured skin instead of placing a flat image over the window.",
    "用一张角色图交给已登录的本地 Codex 孵化完整宠物，或导入现成的 v2 图集。生成结果会先留在 Studio 中预览，确认保存后才会写入本地宠物库。": "Use one character image with your signed-in local Codex, or import an existing v2 atlas. Results stay in Studio for review and are written to the local pet library only after you save.",
    "颜色系统、舞台布局、标题文案、装饰效果和响应式参数。生成后会进入皮肤设计器继续微调。": "Colors, stage layout, copy, effects, and responsive values. The result opens in Skin Designer for further editing.",
    "16 方向检查": "16-direction inspection", "Windows 适配": "Windows compatibility", "安装到 Windows Terminal": "Install to Windows Terminal",
    "保存宠物": "Save pet", "背景遮罩": "Background overlay", "玻璃模糊": "Glass blur", "参考图": "Reference image",
    "本机创作": "Created locally", "本机可安装配色": "Installable local schemes", "宠物设计器": "Pet Designer",
    "打开 Codex CLI 主题目录": "Open Codex CLI theme folder", "打开宠物目录": "Open pet folder", "打开皮肤目录": "Open skin folder",
    "动作预览": "Animation preview", "辅色": "Secondary color", "副标题": "Subtitle", "个宠物": "pets", "个工具": "tools",
    "个皮肤": "skins", "个在线资源": "online resources", "光点": "Sparkles", "徽章文案": "Badge text", "加载更多": "Load more",
    "检测本机 Codex": "Checking local Codex", "减少动态效果时使用": "Used when reduced motion is enabled", "角色缩放": "Artwork scale",
    "界面质感": "Interface finish", "来源筛选": "Filter by source", "连接 petdex.dev": "Connecting to petdex.dev",
    "面板": "Panel", "面板不透明度": "Panel opacity", "品牌标题": "Brand title", "圆角": "Corner radius",
    "生成任务": "Generation task", "生成依据": "Generation input", "输出内容": "Output", "舞台高度": "Stage height",
    "舞台内容": "Stage content", "显示 CODEX SKIN 徽章": "Show CODEX SKIN badge", "响应式窗口": "Responsive window",
    "在线 Codex CLI 主题项目": "Online Codex CLI theme projects", "暂时无法读取 Petdex": "Petdex is temporarily unavailable",
    "顺时针 22.5°": "22.5° clockwise", "搜索 GitHub 皮肤": "Search GitHub skins", "搜索 Petdex 宠物": "Search Petdex pets",
    "提示词 + 参考图 + 本地 Codex": "Prompt + reference image + local Codex", "完整皮肤 · 真实预览": "Complete skins · authentic previews",
    "详情 · 导入 · 源码": "Details · Import · Source", "设计 · 生成 · 管理 · 分发": "Design · Generate · Manage · Distribute",
    "写入 Windows Terminal": "Write to Windows Terminal", "选择背景或参考图": "Choose background or reference image",
    "选择动态主视觉": "Choose animated hero", "选择静态回退图": "Choose static fallback", "选择图片后在这里预览": "Your selected image appears here",
    "一句简短的主题文案": "A short theme tagline", "预览暂不可用": "Preview unavailable", "正在生成": "Generating",
    "取消生成": "Cancel generation", "重置": "Reset", "主题需求": "Theme request", "装饰效果": "Decoration effect",
    "我确认拥有该图片及相关素材的必要使用权": "I confirm that I have the rights required to use this image and its assets",
    "选择 1536 × 2288 图集": "Choose a 1536 × 2288 atlas", "PNG · WebP，单元格 192 × 208": "PNG · WebP, 192 × 208 cells",
    "单图孵化": "Hatch from image", "调用本地 Codex 生成完整动作": "Use local Codex to create all animations",
    "导入完整图集": "Import complete atlas", "导入图集": "Import atlas", "载入已有 1536 × 2288 文件": "Load an existing 1536 × 2288 file",
    "本地创作工作区": "Local creative workspace", "编辑面板": "Editor", "未保存": "Unsaved", "校验通过": "Validated", "需要修复": "Needs attention",
    "宠物档案": "Pet profile", "角色来源": "Character source", "角色参考": "Character reference", "创作要求": "Creative direction",
    "一句话描述宠物的性格和外观": "Describe the pet's personality and appearance", "正在检查本地 Codex": "Checking local Codex", "不会要求输入 API Key": "No API key is required",
    "选择一张角色图": "Choose one character image", "PNG · JPEG · WebP，最大 40 MB": "PNG · JPEG · WebP, up to 40 MB",
    "补充描述": "Additional notes", "视觉风格": "Visual style", "自动": "Auto", "像素": "Pixel", "毛绒": "Plush", "黏土": "Clay", "贴纸": "Sticker", "玩具": "Toy",
    "我确认拥有参考图和相关素材的必要使用权": "I confirm that I have the rights required to use the reference image and related assets",
    "开始孵化": "Start hatching", "取消任务": "Cancel task", "准备角色": "Prepare character", "确定主形象": "Define main look",
    "生成动作与方向": "Generate poses and directions", "组装并校验": "Assemble and validate", "等待本地 Codex": "Waiting for local Codex",
    "结构校验": "Structure validation", "等待生成或导入图集": "Waiting for a generated or imported atlas", "等待本地 Codex 生成图集": "Waiting for local Codex to generate an atlas",
    "适用于已经完成 9 个标准动作和 16 个观察方向的 Pet v2 图集。": "For Pet v2 atlases that already contain 9 standard animations and 16 look directions.",
    "生成完成后可逐项检查动作": "Inspect every animation after generation", "动作": "Motion", "方向": "Directions", "方向预览": "Direction preview",
    "本地 Codex 尚未登录": "Local Codex is not signed in", "缺少宠物生成 Skill": "Pet generation skills are missing",
    "尚未选择图集": "No atlas selected", "等待图集": "Waiting for atlas", "你的新皮肤": "Your new skin",
    "例如：霓虹工作台": "Example: Neon Workbench", "例如：霓虹助手": "Example: Neon Assistant", "例如：月薪喵工作台": "Example: Moonlit Workbench",
    "例如：制作冷绿色任务控制主题，主体在右侧，左侧保持清晰，标题使用“深空工作台”": "Example: Create a cool green mission-control theme with the subject on the right, a clear left side, and the title Deep Space Workbench"
  }));
  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  let language = "zh-CN";
  let translating = false;

  function translated(value) {
    return language === "en" ? translations.get(value) || value : value;
  }

  function translateTextNode(node) {
    const current = node.nodeValue;
    const compact = current.trim();
    if (!compact) return;
    if (language === "en") {
      const result = translations.get(compact);
      if (!result) return;
      textSources.set(node, current);
      node.nodeValue = current.replace(compact, result);
    } else if (textSources.has(node)) {
      node.nodeValue = textSources.get(node);
      textSources.delete(node);
    }
  }

  function translateElement(element) {
    for (const attribute of ["title", "aria-label", "placeholder"]) {
      if (language === "en") {
        const source = element.getAttribute(attribute);
        const result = source && translations.get(source);
        if (!result) continue;
        const saved = attributeSources.get(element) || {};
        saved[attribute] = source;
        attributeSources.set(element, saved);
        element.setAttribute(attribute, result);
      } else {
        const saved = attributeSources.get(element);
        if (saved?.[attribute]) element.setAttribute(attribute, saved[attribute]);
      }
    }
  }

  function translateTree(root = document.body) {
    if (!root || translating) return;
    translating = true;
    if (root.nodeType === Node.TEXT_NODE) translateTextNode(root);
    if (root.nodeType === Node.ELEMENT_NODE) translateElement(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
      else translateElement(node);
    }
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    translating = false;
  }

  // 动态卡片和运行状态由 app.js 重绘，因此在英文模式下继续翻译新增节点。
  const observer = new MutationObserver((changes) => {
    if (translating || language !== "en") return;
    for (const change of changes) {
      if (change.type === "characterData") translateTree(change.target);
      for (const node of change.addedNodes) translateTree(node);
    }
  });

  function setLanguage(nextLanguage) {
    language = nextLanguage === "en" ? "en" : "zh-CN";
    translateTree(document.body);
  }

  window.studioI18n = { setLanguage, t: translated, getLanguage: () => language, translate: translateTree };
  window.addEventListener("DOMContentLoaded", () => observer.observe(document.body, { childList: true, subtree: true, characterData: true }));
})();
