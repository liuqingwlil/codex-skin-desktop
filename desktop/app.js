const api = window.skinStudio;
const i18n = window.studioI18n;
const REPOSITORY_URL = "https://github.com/liuqingwlil/codex-skin-desktop";
const SETTINGS_KEY = "codex-skin-studio.preferences.v1";
const ui = {
  views: [...document.querySelectorAll(".view")],
  nav: [...document.querySelectorAll(".nav-button")],
  grid: document.querySelector("#skin-grid"),
  catalogGrid: document.querySelector("#catalog-grid"),
  toolGrid: document.querySelector("#tool-grid"),
  petGrid: document.querySelector("#pet-grid"),
  petdexGrid: document.querySelector("#petdex-grid"),
  skinTemplate: document.querySelector("#skin-card-template"),
  catalogTemplate: document.querySelector("#catalog-card-template"),
  toolTemplate: document.querySelector("#tool-card-template"),
  petTemplate: document.querySelector("#pet-card-template"),
  petdexTemplate: document.querySelector("#petdex-card-template"),
  empty: document.querySelector("#empty-state"),
  count: document.querySelector("#skin-count"),
  runtimeDot: document.querySelector("#runtime-dot"),
  runtimeTitle: document.querySelector("#runtime-title"),
  runtimeDetail: document.querySelector("#runtime-detail"),
  restart: document.querySelector("#restart-codex"),
  toast: document.querySelector("#toast"),
  dialog: document.querySelector("#confirm-dialog"),
  confirmTitle: document.querySelector("#confirm-title"),
  confirmMessage: document.querySelector("#confirm-message"),
  confirmAction: document.querySelector("#confirm-action"),
  operationDialog: document.querySelector("#operation-dialog"),
  operationTitle: document.querySelector("#operation-title"),
  operationDetail: document.querySelector("#operation-detail"),
  operationProgress: document.querySelector("#operation-progress"),
  operationStage: document.querySelector("#operation-stage"),
  operationPercent: document.querySelector("#operation-percent"),
  settingsDialog: document.querySelector("#settings-dialog"),
  languageToggle: document.querySelector("#language-toggle"),
  themeToggle: document.querySelector("#theme-toggle"),
  themeToggleLabel: document.querySelector("#theme-toggle-label"),
  appearanceImageName: document.querySelector("#appearance-image-name"),
  wallpaperPreview: document.querySelector("#wallpaper-preview"),
  removeAppearanceImage: document.querySelector("#remove-appearance-image"),
  autoUpdateSetting: document.querySelector("#auto-update-setting"),
  updateSummary: document.querySelector("#update-summary"),
  currentVersion: document.querySelector("#current-version"),
  latestVersion: document.querySelector("#latest-version"),
  checkUpdate: document.querySelector("#check-update"),
  downloadUpdate: document.querySelector("#download-update")
};

let appState = { skins: [], catalog: [], tools: [], pets: [], petdexCatalog: [], petdexError: null, runtime: null };
let busy = false;
let currentView = "library";
let detailReturnView = "library";
let detailRecord = null;
let imageSelection = null;
let fallbackSelection = null;
let terminalThemes = [];
let cliThemeCatalog = [];
let generatorStatus = { installed: false, authenticated: false, version: null };
let generationReference = null;
let generationActive = false;
let petAtlasSelection = null;
let petReferenceSelection = null;
let petHatchJobId = null;
let petHatchActive = false;
let petHatchStyle = "auto";
let petDesignerMode = "hatch";
let petHatchStatus = { installed: false, authenticated: false, hatchPetInstalled: false, imagegenInstalled: false };
let petDesignIdTouched = false;
let petPreviewTimer = null;
let petActionRow = 0;
let petActionFrame = 0;
let petPreviewMode = "motion";
let petDirectionIndex = 0;
let designerPosition = "right";
let designerFit = "cover";
let idTouched = false;
let pendingConfirmation = null;
let providerFilter = "all";
let petdexVisible = 72;
let updateResult = null;
let checkingUpdate = false;
let themeAnimating = false;
let appearanceImageState = { enabled: false, name: null, url: null };
let preferences = loadPreferences();
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const spriteObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const element = entry.target;
    element.style.backgroundImage = `url(${JSON.stringify(element.dataset.previewUrl)})`;
    spriteObserver.unobserve(element);
  }
}, { root: document.querySelector(".main-content"), rootMargin: "320px" });

const PET_ACTIONS = [
  { name: "待机", key: "idle", row: 0, frames: 6 },
  { name: "向右跑", key: "running-right", row: 1, frames: 8 },
  { name: "向左跑", key: "running-left", row: 2, frames: 8 },
  { name: "挥手", key: "waving", row: 3, frames: 4 },
  { name: "跳跃", key: "jumping", row: 4, frames: 5 },
  { name: "失败", key: "failed", row: 5, frames: 8 },
  { name: "等待", key: "waiting", row: 6, frames: 6 },
  { name: "处理中", key: "running", row: 7, frames: 6 },
  { name: "检查", key: "review", row: 8, frames: 6 }
];
const PET_DIRECTIONS = ["000", "022.5", "045", "067.5", "090", "112.5", "135", "157.5", "180", "202.5", "225", "247.5", "270", "292.5", "315", "337.5"];

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return {
      language: saved.language === "en" ? "en" : "zh-CN",
      theme: ["system", "light", "dark"].includes(saved.theme) ? saved.theme : "system",
      autoCheckUpdates: saved.autoCheckUpdates !== false
    };
  } catch {
    return { language: "zh-CN", theme: "system", autoCheckUpdates: true };
  }
}

function savePreferences() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(preferences));
}

function activeTheme() {
  return preferences.theme === "system" ? (systemTheme.matches ? "dark" : "light") : preferences.theme;
}

function applyTheme() {
  const theme = activeTheme();
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  ui.themeToggle.classList.toggle("is-dark", theme === "dark");
  ui.themeToggle.setAttribute("aria-checked", String(theme === "dark"));
  ui.themeToggle.setAttribute("aria-label", updateStatusText(theme === "dark" ? "切换到浅色主题" : "切换到深色主题", theme === "dark" ? "Switch to light theme" : "Switch to dark theme"));
  ui.themeToggleLabel.textContent = updateStatusText(theme === "dark" ? "深色" : "浅色", theme === "dark" ? "Dark" : "Light");
}

function applyPreferences() {
  ui.autoUpdateSetting.checked = preferences.autoCheckUpdates;
  syncLanguageToggle();
  applyTheme();
  i18n.setLanguage(preferences.language);
}

function syncLanguageToggle({ animate = false } = {}) {
  const english = preferences.language === "en";
  ui.languageToggle.classList.toggle("is-english", english);
  ui.languageToggle.setAttribute("aria-checked", String(english));
  ui.languageToggle.setAttribute("aria-label", english ? "Switch to 简体中文" : "切换到 English");
  if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    ui.languageToggle.classList.remove("is-switching");
    void ui.languageToggle.offsetWidth;
    ui.languageToggle.classList.add("is-switching");
    setTimeout(() => ui.languageToggle.classList.remove("is-switching"), 520);
  }
}

function animateThemeChange() {
  if (themeAnimating) return;
  const nextTheme = activeTheme() === "dark" ? "light" : "dark";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) {
    preferences.theme = nextTheme;
    savePreferences();
    applyTheme();
    return;
  }
  themeAnimating = true;
  ui.themeToggle.disabled = true;
  const rect = ui.themeToggle.getBoundingClientRect();
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(originX, innerWidth - originX), Math.max(originY, innerHeight - originY));
  const veil = document.createElement("div");
  veil.className = `theme-transition-veil ${nextTheme}`;
  veil.innerHTML = `<img src="assets/${nextTheme === "dark" ? "moon" : "sun"}.svg" alt="">`;
  document.body.append(veil);
  const expansion = veil.animate([
    { clipPath: `circle(0 at ${originX}px ${originY}px)` },
    { clipPath: `circle(${radius}px at ${originX}px ${originY}px)` }
  ], { duration: 560, easing: "cubic-bezier(.22,.8,.24,1)", fill: "forwards" });
  setTimeout(() => {
    preferences.theme = nextTheme;
    savePreferences();
    applyTheme();
  }, 280);
  expansion.finished
    .then(() => veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190, easing: "ease-out", fill: "forwards" }).finished)
    .finally(() => {
      veil.remove();
      themeAnimating = false;
      ui.themeToggle.disabled = false;
    });
}

function applyAppearanceImage(state) {
  appearanceImageState = state || { enabled: false, name: null, url: null };
  const enabled = appearanceImageState.enabled === true;
  document.documentElement.classList.toggle("has-custom-wallpaper", enabled);
  const previewUrl = enabled ? `${appearanceImageState.url}?v=${Date.now()}` : "";
  document.documentElement.style.setProperty("--appearance-wallpaper", enabled ? `url(${JSON.stringify(previewUrl)})` : "none");
  ui.wallpaperPreview.classList.toggle("has-image", enabled);
  ui.wallpaperPreview.style.backgroundImage = enabled ? `url(${JSON.stringify(previewUrl)})` : "none";
  ui.appearanceImageName.textContent = enabled ? appearanceImageState.name : updateStatusText("未设置图片", "No image selected");
  ui.removeAppearanceImage.hidden = !enabled;
}

async function loadAppearanceImage() {
  try {
    applyAppearanceImage(await api.getAppearanceImage());
  } catch (error) {
    applyAppearanceImage(null);
    toast(cleanError(error), true);
  }
}

function updateStatusText(zh, en) {
  return preferences.language === "en" ? en : zh;
}

function renderUpdateStatus() {
  ui.checkUpdate.disabled = checkingUpdate;
  document.querySelector("#open-settings").classList.toggle("is-checking", checkingUpdate);
  ui.checkUpdate.textContent = checkingUpdate ? updateStatusText("正在检查更新", "Checking for updates") : updateStatusText("检查更新", "Check for updates");
  ui.currentVersion.textContent = updateResult?.currentVersion ? `v${updateResult.currentVersion} · ${updateResult.architecture}` : "—";
  ui.latestVersion.textContent = updateResult?.ok ? `v${updateResult.latestVersion}` : updateStatusText("未获取", "Not available");
  ui.downloadUpdate.hidden = !updateResult?.ok || !updateResult.updateAvailable;
  if (checkingUpdate) ui.updateSummary.textContent = updateStatusText("正在检查更新", "Checking for updates");
  else if (!updateResult) ui.updateSummary.textContent = updateStatusText("尚未检查", "Not checked yet");
  else if (!updateResult.ok) ui.updateSummary.textContent = `${updateStatusText("检查失败", "Update check failed")} · ${updateResult.error}`;
  else if (updateResult.updateAvailable) ui.updateSummary.textContent = updateStatusText(`发现新版本 v${updateResult.latestVersion}`, `Version ${updateResult.latestVersion} is available`);
  else ui.updateSummary.textContent = updateStatusText("已是最新版本", "You're up to date");
}

async function checkForUpdate({ silent = false } = {}) {
  if (checkingUpdate) return;
  checkingUpdate = true;
  renderUpdateStatus();
  try {
    updateResult = await api.checkUpdate();
    if (!silent && !updateResult.ok) toast(`${updateStatusText("更新检测失败", "Update check failed")}: ${updateResult.error}`, true);
    if (!silent && updateResult.ok && !updateResult.updateAvailable) toast(updateStatusText("当前已是最新版本", "Codex Skin Studio is up to date"));
  } catch (error) {
    updateResult = { ok: false, error: cleanError(error) };
    if (!silent) toast(updateResult.error, true);
  } finally {
    checkingUpdate = false;
    renderUpdateStatus();
  }
}

function cleanError(error) {
  return error.message.replace(/^Error invoking remote method '[^']+': /, "");
}

function toast(message, error = false) {
  ui.toast.textContent = message;
  ui.toast.className = `toast${error ? " error" : ""}`;
  ui.toast.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { ui.toast.hidden = true; }, 4200);
}

function showView(name, { preserveNav = false } = {}) {
  currentView = name;
  ui.views.forEach((view) => view.classList.toggle("active", view.id === `${name}-view`));
  if (!preserveNav) ui.nav.forEach((button) => button.classList.toggle("active", button.dataset.view === name));
  document.querySelector(".main-content").scrollTop = 0;
  if (name === "pet-designer") startPetPreview();
  else stopPetPreview();
}

// 所有耗时写操作共用同一套进度组件，避免页面各自实现不同的加载状态。
function beginOperation({ title, detail, stage = "准备连接", indeterminate = true }) {
  ui.operationDialog.classList.remove("failed");
  ui.operationTitle.textContent = title;
  ui.operationDetail.textContent = detail;
  ui.operationStage.textContent = stage;
  ui.operationProgress.classList.toggle("indeterminate", indeterminate);
  ui.operationProgress.setAttribute("aria-valuenow", "8");
  ui.operationProgress.querySelector("i").style.width = indeterminate ? "34%" : "8%";
  ui.operationPercent.textContent = indeterminate ? "进行中" : "8%";
  if (!ui.operationDialog.open) ui.operationDialog.showModal();
}

function updateOperation(progress, detail, stage) {
  ui.operationProgress.classList.remove("indeterminate");
  ui.operationProgress.setAttribute("aria-valuenow", String(progress));
  ui.operationProgress.querySelector("i").style.width = `${progress}%`;
  ui.operationPercent.textContent = `${progress}%`;
  if (detail) ui.operationDetail.textContent = detail;
  if (stage) ui.operationStage.textContent = stage;
}

async function finishOperation(ok, detail) {
  ui.operationDialog.classList.toggle("failed", !ok);
  updateOperation(100, detail, ok ? "完成" : "操作失败");
  await new Promise((resolve) => setTimeout(resolve, ok ? 360 : 900));
  if (ui.operationDialog.open) ui.operationDialog.close();
}

function setBusy(value) {
  busy = value;
  document.querySelectorAll("button").forEach((button) => {
    button.disabled = button.id === "cancel-generation" ? !generationActive : value;
  });
  if (!value && appState.runtime) {
    renderLibrary();
    renderCatalog();
    renderTools();
    renderPets();
    renderPetdex();
  }
  renderRuntime();
}

function renderRuntime() {
  const runtime = appState.runtime;
  const connected = runtime?.codex?.connected;
  ui.runtimeDot.className = `runtime-dot${connected ? " connected" : runtime?.codex?.installed ? "" : " error"}`;
  ui.runtimeTitle.textContent = connected ? "Codex 已连接" : runtime?.codex?.installed ? "等待皮肤模式" : "未找到 Codex";
  ui.runtimeDetail.textContent = connected
    ? `127.0.0.1:${runtime.codex.port}${runtime.codex.codexPlusPlus ? " · Codex++" : ""}`
    : runtime?.codex?.installed ? "需要以本机 CDP 模式重新启动" : "请先安装 Windows Codex";
  ui.restart.hidden = false;
  ui.restart.textContent = connected ? "重启 Codex" : "启动 Codex";
  ui.restart.disabled = busy || !runtime?.codex?.installed;
}

function originName(origin) {
  return origin === "heige" ? "HeiGe" : origin === "builder" ? "Builder" : origin === "codex" ? "Codex 生成" : "Studio";
}

function renderGeneratorStatus() {
  const dot = document.querySelector("#generator-dot");
  const label = document.querySelector("#generator-status");
  const ready = generatorStatus.installed && generatorStatus.authenticated;
  dot.className = `runtime-dot${ready ? " connected" : " error"}`;
  label.textContent = ready
    ? generatorStatus.version || "本机 Codex 已就绪"
    : generatorStatus.installed ? "Codex CLI 尚未登录" : "未找到 Codex CLI";
}

function setGenerationActive(value) {
  generationActive = value;
  const progress = document.querySelector("#generation-progress");
  progress.hidden = !value;
  if (value) progress.textContent = "正在生成";
  document.querySelector("#cancel-generation").hidden = !value;
  document.querySelector("#cancel-generation").disabled = !value;
}

function runtimeName(runtime) {
  if (runtime === "builder-package-v1") return "Builder 增强运行时";
  if (runtime === "windows-stage-v1") return "Studio 动态舞台";
  return "Windows CSS";
}

function imageFallback(image, container) {
  image.addEventListener("error", () => container.classList.add("failed"), { once: true });
}

function renderLibrary() {
  const query = document.querySelector("#library-search").value.trim().toLocaleLowerCase("zh-CN");
  const activeId = appState.runtime?.activeSkinId;
  const skins = appState.skins.filter((skin) => `${skin.name} ${skin.description}`.toLocaleLowerCase("zh-CN").includes(query));
  ui.grid.replaceChildren();
  ui.count.textContent = String(appState.skins.length);
  ui.empty.hidden = appState.skins.length > 0;
  for (const skin of skins) {
    const card = ui.skinTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.skinId = skin.id;
    const active = skin.id === activeId;
    card.classList.toggle("active", active);
    const image = card.querySelector("img");
    image.src = skin.previewUrl;
    image.alt = `${skin.name} 预览`;
    card.querySelector(".origin-badge").textContent = originName(skin.origin);
    card.querySelector("h2").textContent = skin.name;
    card.querySelector(".skin-heading p").textContent = runtimeName(skin.runtime);
    card.querySelector(".skin-description").textContent = skin.description || "本地 Codex 皮肤";
    card.querySelector(".card-media").addEventListener("click", () => openDetail(skin, "library"));
    card.querySelector(".detail-button").addEventListener("click", () => openDetail(skin, "library"));
    const apply = card.querySelector(".apply-button");
    apply.textContent = active ? "已应用" : "应用";
    apply.disabled = busy || active;
    apply.addEventListener("click", () => requestApply(skin));
    const edit = card.querySelector(".edit-button");
    edit.hidden = !["windows-css-v1", "windows-stage-v1"].includes(skin.runtime);
    edit.addEventListener("click", () => editSkin(skin.id));
    card.querySelector(".delete-button").addEventListener("click", () => confirmAction("删除皮肤", `将从本地皮肤库删除“${skin.name}”。`, () => removeSkin(skin.id)));
    ui.grid.append(card);
  }
  renderRuntime();
}

function renderCatalog() {
  const query = document.querySelector("#catalog-search").value.trim().toLocaleLowerCase("zh-CN");
  const entries = appState.catalog.filter((item) => {
    const matchesProvider = providerFilter === "all" || item.providerKey === providerFilter;
    return matchesProvider && `${item.name} ${item.description} ${item.provider}`.toLocaleLowerCase("zh-CN").includes(query);
  });
  ui.catalogGrid.replaceChildren();
  for (const item of entries) {
    const card = ui.catalogTemplate.content.firstElementChild.cloneNode(true);
    const media = card.querySelector(".card-media");
    const image = card.querySelector("img");
    image.src = item.previewUrl;
    image.alt = `${item.name} GitHub 预览`;
    imageFallback(image, media);
    card.querySelector(".origin-badge").textContent = item.providerKey === "heige" ? "HeiGe" : item.providerKey === "builder" ? "Builder" : "GitHub";
    card.querySelector("h2").textContent = item.name;
    card.querySelector(".catalog-info > p").textContent = item.description;
    card.querySelector(".runtime-label").textContent = item.runtime;
    media.addEventListener("click", () => openDetail(item, "catalog"));
    card.querySelector(".detail-button").addEventListener("click", () => openDetail(item, "catalog"));
    ui.catalogGrid.append(card);
  }
}

function setPetSprite(element, url, label, { eager = false } = {}) {
  element.setAttribute("aria-label", label);
  if (eager) {
    element.style.backgroundImage = `url(${JSON.stringify(url)})`;
    return;
  }
  element.dataset.previewUrl = url;
  spriteObserver.observe(element);
}

function renderPets() {
  const query = document.querySelector("#pet-search").value.trim().toLocaleLowerCase("zh-CN");
  const pets = appState.pets.filter((pet) => `${pet.displayName} ${pet.description} ${pet.id}`.toLocaleLowerCase("zh-CN").includes(query));
  ui.petGrid.replaceChildren();
  document.querySelector("#pet-count").textContent = String(appState.pets.length);
  document.querySelector("#pet-empty").hidden = appState.pets.length > 0;
  for (const pet of pets) {
    const card = ui.petTemplate.content.firstElementChild.cloneNode(true);
    card.classList.toggle("active", pet.active);
    setPetSprite(card.querySelector(".pet-sprite"), pet.previewUrl, `${pet.displayName} 动画预览`);
    card.querySelector(".origin-badge").textContent = "本地";
    card.querySelector("h2").textContent = pet.displayName;
    card.querySelector(".pet-heading p").textContent = `Codex Pet v${pet.spriteVersionNumber}`;
    card.querySelector(".pet-description").textContent = pet.description;
    card.querySelector(".pet-media").addEventListener("click", () => openPetDetail(pet, "pets"));
    card.querySelector(".detail-button").addEventListener("click", () => openPetDetail(pet, "pets"));
    const apply = card.querySelector(".pet-apply");
    apply.textContent = pet.active ? "已使用" : "使用";
    apply.disabled = busy || pet.active;
    apply.addEventListener("click", () => requestPetApply(pet.id, false, pet.displayName));
    card.querySelector(".pet-delete").addEventListener("click", () => confirmAction("删除宠物", `将从本地 Codex 宠物库删除“${pet.displayName}”。`, () => removePet(pet.id)));
    ui.petGrid.append(card);
  }
}

function petdexMatches(pet, query) {
  return `${pet.displayName} ${pet.slug} ${pet.submittedBy} ${pet.kind}`.toLocaleLowerCase("zh-CN").includes(query);
}

function renderPetdex() {
  const query = document.querySelector("#petdex-search").value.trim().toLocaleLowerCase("zh-CN");
  const entries = appState.petdexCatalog.filter((pet) => petdexMatches(pet, query));
  const installed = new Set(appState.pets.map((pet) => pet.id));
  ui.petdexGrid.replaceChildren();
  document.querySelector("#petdex-count").textContent = String(appState.petdexCatalog.length);
  document.querySelector("#petdex-status").textContent = appState.petdexError ? "离线目录不可用" : "连接 petdex.dev";
  document.querySelector("#petdex-empty").hidden = entries.length > 0;
  document.querySelector("#petdex-error").textContent = appState.petdexError || "没有符合条件的资源";
  for (const pet of entries.slice(0, petdexVisible)) {
    const card = ui.petdexTemplate.content.firstElementChild.cloneNode(true);
    setPetSprite(card.querySelector(".pet-sprite"), pet.spritesheetUrl, `${pet.displayName} 动画预览`);
    card.querySelector("h2").textContent = pet.displayName;
    card.querySelector(".pet-heading p").textContent = `${pet.kind} · ${pet.submittedBy}`;
    card.querySelector(".pet-description").textContent = installed.has(pet.slug) ? "已下载到本地宠物库" : `Petdex 社区资源 · ${pet.slug}`;
    card.querySelector(".pet-media").addEventListener("click", () => openPetDetail(pet, "petdex"));
    card.querySelector(".detail-button").addEventListener("click", () => openPetDetail(pet, "petdex"));
    const install = card.querySelector(".pet-install");
    install.textContent = installed.has(pet.slug) ? "使用" : "下载并使用";
    install.addEventListener("click", () => requestPetApply(pet.slug, !installed.has(pet.slug), pet.displayName));
    ui.petdexGrid.append(card);
  }
  const more = document.querySelector("#petdex-more");
  more.hidden = entries.length <= petdexVisible;
  more.textContent = `加载更多（剩余 ${Math.max(0, entries.length - petdexVisible)}）`;
}

function toolMark(category) {
  if (/Skill/i.test(category)) return "✦";
  if (/市场|画廊|规范/.test(category)) return "◎";
  if (/管理|工具包/.test(category)) return "⚙";
  if (/设计|制作|构建/.test(category)) return "◐";
  return "⌘";
}

function toolDetail(tool) {
  return {
    ...tool,
    previewUrl: "assets/app-icon.png",
    runtime: tool.category,
    format: "GitHub repository",
    platforms: ["以源仓库说明为准"],
    features: [tool.category, "独立源码仓库", "外部下载与许可说明"],
    compatibility: "该条目是皮肤生态工具，不是可直接应用的皮肤。下载或运行前请阅读源仓库的系统要求、脚本内容和恢复说明。",
    rights: "代码、素材和品牌许可边界以对应仓库的 LICENSE、NOTICE 与作者说明为准。"
  };
}

function fillToolCard(card, item, detailScope, category = item.category) {
  card.querySelector(".tool-mark").textContent = detailScope === "cli-themes" ? "CLI" : toolMark(category);
  card.querySelector(".tool-category").textContent = item.importLabel ? `${category} · 可导入` : category;
  card.querySelector("h2").textContent = item.name;
  card.querySelector(".tool-card-body > p").textContent = item.description;
  card.querySelector(".tool-provider").textContent = item.provider;
  card.querySelector(".detail-button").addEventListener("click", () => openDetail(detailScope === "tools" ? toolDetail(item) : item, detailScope));
}

function renderTools() {
  const query = document.querySelector("#tool-search").value.trim().toLocaleLowerCase("zh-CN");
  const tools = appState.tools.filter((item) => `${item.name} ${item.description} ${item.provider} ${item.category}`.toLocaleLowerCase("zh-CN").includes(query));
  ui.toolGrid.replaceChildren();
  document.querySelector("#tool-count").textContent = String(appState.tools.length);
  for (const item of tools) {
    const card = ui.toolTemplate.content.firstElementChild.cloneNode(true);
    fillToolCard(card, item, "tools");
    ui.toolGrid.append(card);
  }
}

function renderTerminalThemes() {
  const grid = document.querySelector("#terminal-theme-grid");
  const template = document.querySelector("#terminal-theme-template");
  grid.replaceChildren();
  for (const theme of terminalThemes) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.style.setProperty("--term-bg", theme.background);
    card.style.setProperty("--term-fg", theme.foreground);
    card.style.setProperty("--term-red", theme.red);
    card.style.setProperty("--term-yellow", theme.yellow);
    card.style.setProperty("--term-green", theme.green);
    card.style.setProperty("--term-cyan", theme.cyan);
    card.style.setProperty("--term-blue", theme.blue);
    card.style.setProperty("--term-purple", theme.purple);
    card.querySelector("h2").textContent = theme.name;
    card.querySelector("p").textContent = theme.description;
    card.querySelector("button").addEventListener("click", () => run(() => api.installTerminalTheme(theme.id), `${theme.name} 已安装到 Windows Terminal`));
    grid.append(card);
  }

  const catalogGrid = document.querySelector("#cli-theme-catalog-grid");
  catalogGrid.replaceChildren();
  for (const item of cliThemeCatalog) {
    const card = ui.toolTemplate.content.firstElementChild.cloneNode(true);
    fillToolCard(card, item, "cli-themes", item.runtime);
    catalogGrid.append(card);
  }
}

async function refresh() {
  try {
    const [stateResult, terminalResult, generatorResult, hatchStatusResult] = await Promise.all([api.getState(), api.getTerminalThemes(), api.getCodexGeneratorStatus(), api.getPetHatchStatus()]);
    appState = stateResult;
    terminalThemes = Array.isArray(terminalResult) ? terminalResult : terminalResult.themes;
    cliThemeCatalog = Array.isArray(terminalResult) ? [] : terminalResult.catalog;
    generatorStatus = generatorResult;
    petHatchStatus = hatchStatusResult;
    renderLibrary();
    renderCatalog();
    renderTools();
    renderPets();
    renderPetdex();
    renderTerminalThemes();
    renderGeneratorStatus();
    renderPetHatchStatus();
  } catch (error) { toast(cleanError(error), true); }
}

async function run(action, successMessage, operation = null) {
  if (busy) return null;
  if (operation) beginOperation(operation);
  setBusy(true);
  try {
    const result = await action();
    if (operation) updateOperation(76, "正在同步本地状态与 Codex 窗口", "同步状态");
    if (result?.state) appState = result.state;
    else appState = await api.getState();
    renderLibrary();
    renderCatalog();
    renderTools();
    renderPets();
    renderPetdex();
    if (operation) await finishOperation(true, operation.successDetail || successMessage || "操作已经完成");
    if (successMessage) toast(successMessage);
    return result;
  } catch (error) {
    if (operation) await finishOperation(false, cleanError(error));
    toast(cleanError(error), true);
    return null;
  } finally { setBusy(false); }
}

function confirmAction(title, message, action, confirmLabel = "确认") {
  ui.confirmTitle.textContent = title;
  ui.confirmMessage.textContent = message;
  ui.confirmAction.textContent = confirmLabel;
  pendingConfirmation = action;
  ui.dialog.showModal();
}

async function importSkins() {
  return run(async () => {
    const result = await api.importSkins();
    if (!result) return null;
    const suffix = result.errors.length ? `，${result.errors.length} 个条目未导入` : "";
    toast(`已导入 ${result.imported.length} 个皮肤${suffix}`, result.errors.length > 0);
    return result;
  });
}

async function importCliTheme(id = null) {
  const result = await run(() => api.importCliTheme(id));
  if (result?.message) toast(result.message);
  return result;
}

async function requestApply(skin) {
  const connected = appState.runtime?.codex?.connected;
  const builderWarning = skin.runtime === "builder-package-v1" ? "该皮肤包含本地 renderer 脚本，请确认来源可信。\n\n" : "";
  const restartWarning = connected ? "" : "Codex 需要先重启并进入皮肤模式。未提交的输入内容可能丢失。\n\n";
  confirmAction(
    connected ? "应用皮肤" : "重启并应用皮肤",
    `${builderWarning}${restartWarning}即将应用“${skin.name}”。`,
    async () => {
      if (!connected) {
        const restarted = await run(() => api.restartCodex(), "Codex 已重新启动", {
          title: "正在重启 Codex",
          detail: "正在定位本机 Codex 并建立皮肤连接",
          stage: "关闭旧进程"
        });
        if (!restarted) return;
      }
      await applySkin(skin.id);
    },
    connected ? "确认应用" : "重启并应用"
  );
}

async function applySkin(id) {
  const result = await run(() => api.applySkin(id), "皮肤已应用到 Codex", {
    title: "正在应用皮肤",
    detail: "正在写入皮肤样式并同步所有 Codex 窗口",
    stage: "准备样式"
  });
  if (result && currentView === "detail" && detailRecord?.scope === "library") {
    const updated = appState.skins.find((skin) => skin.id === id);
    if (updated) openDetail(updated, "library");
  }
}

async function removeSkin(id) {
  const result = await run(() => api.removeSkin(id), "皮肤已删除");
  if (result) showView("library");
}

function requestPetApply(slug, installFirst, name) {
  const action = installFirst ? "下载并切换" : "切换";
  confirmAction(`${action}宠物`, `Codex 将重新启动并使用“${name}”。未提交的输入内容可能丢失。`, () => applyPet(slug, installFirst), `${action}并重启`);
}

async function applyPet(slug, installFirst) {
  const result = await run(() => api.applyPet(slug, installFirst), installFirst ? "宠物已下载并应用" : "宠物已应用到 Codex", {
    title: installFirst ? "正在下载并切换宠物" : "正在切换宠物",
    detail: "正在更新本地宠物配置并重新启动 Codex",
    stage: installFirst ? "下载资源" : "更新配置"
  });
  if (result && currentView === "detail") {
    const pet = appState.pets.find((item) => item.id === slug);
    if (pet) await openPetDetail(pet, "pets");
  }
}

async function installPet(slug) {
  return run(() => api.installPet(slug), "宠物已下载到本地库");
}

async function removePet(slug) {
  const result = await run(() => api.removePet(slug), "宠物已删除");
  if (result) showView("pets");
}

function createAction(label, kind, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = kind === "primary" ? "primary-button" : "secondary-button";
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

function localDetail(skin) {
  const catalogMatch = appState.catalog.find((item) => item.importId === skin.id);
  return {
    ...skin,
    provider: catalogMatch?.provider ?? (skin.origin === "studio" ? "本地设计" : originName(skin.origin)),
    runtime: runtimeName(skin.runtime),
    format: catalogMatch?.format ?? "hub.skin.json",
    platforms: ["Windows"],
    features: catalogMatch?.features ?? (skin.runtime === "windows-stage-v1"
      ? ["动态主视觉与静态回退", "品牌文案与角色舞台", "受控 DOM 装饰层", "窗口与全屏响应式适配"]
      : ["本地图片主视觉", "可编辑色彩系统", "窗口与全屏响应式 CSS", "renderer reload 自动恢复"]),
    compatibility: catalogMatch?.compatibility ?? "由 Windows Studio 生成受控 CSS 与舞台 DOM，不执行用户提供的 JavaScript。",
    rights: catalogMatch?.rights ?? "本地图片与皮肤内容的使用权由创建者负责。",
    repositoryUrl: skin.source?.repositoryUrl ?? catalogMatch?.repositoryUrl ?? null,
    sourceUrl: skin.source?.sourceUrl ?? catalogMatch?.sourceUrl ?? null,
    downloadUrl: skin.source?.downloadUrl ?? catalogMatch?.downloadUrl ?? null
  };
}

async function openLink(url) {
  try { await api.openExternal(url); }
  catch (error) { toast(cleanError(error), true); }
}

function openDetail(record, scope) {
  detailReturnView = scope;
  detailRecord = { scope, id: record.id };
  const item = ["catalog", "cli-themes", "tools"].includes(scope) ? record : localDetail(record);
  const media = document.querySelector(".detail-media");
  const image = document.querySelector("#detail-image");
  const petPreview = document.querySelector("#detail-pet-preview");
  media.classList.remove("pet-mode");
  media.classList.toggle("tool-mode", scope === "tools");
  petPreview.hidden = true;
  media.classList.remove("failed");
  image.src = item.previewUrl;
  image.alt = `${item.name} 详情预览`;
  image.onerror = () => media.classList.add("failed");
  document.querySelector("#detail-provider").textContent = item.provider;
  document.querySelector("#detail-runtime").textContent = item.runtime;
  document.querySelector("#detail-name").textContent = item.name;
  document.querySelector("#detail-description").textContent = item.description || "本地 Codex 皮肤";
  document.querySelector("#detail-source-name").textContent = item.provider;
  document.querySelector("#detail-format").textContent = item.format;
  document.querySelector("#detail-platforms").textContent = item.platforms.join(" · ");
  document.querySelector("#detail-compatibility").textContent = item.compatibility;
  document.querySelector("#detail-feature-title").textContent = "功能";
  document.querySelector("#detail-compatibility-title").textContent = scope === "cli-themes" ? "安装与版本边界" : scope === "tools" ? "使用边界" : "Windows 适配";
  document.querySelector("#detail-rights").textContent = item.rights;
  const features = document.querySelector("#detail-features");
  features.replaceChildren(...item.features.map((feature) => {
    const li = document.createElement("li");
    li.textContent = feature;
    return li;
  }));
  const actions = document.querySelector("#detail-actions");
  actions.replaceChildren();
  if (scope === "catalog") {
    if (item.installMode === "studio-import") actions.append(createAction("导入已下载目录", "secondary", importSkins));
    actions.append(createAction("查看源码", "secondary", () => openLink(item.sourceUrl)));
    actions.append(createAction(item.installMode === "studio-import" ? "前往下载" : "下载安装包", "primary", () => openLink(item.downloadUrl)));
  } else if (scope === "cli-themes") {
    if (["tmtheme", "terminal-json"].includes(item.importMode)) {
      actions.append(createAction(item.importLabel || "导入主题文件", "primary", () => importCliTheme(item.id)));
    }
    actions.append(createAction("查看源码", "secondary", () => openLink(item.sourceUrl)));
    actions.append(createAction("下载项目", "secondary", () => openLink(item.downloadUrl)));
  } else if (scope === "tools") {
    actions.append(createAction("查看源码", "secondary", () => openLink(item.sourceUrl)));
    actions.append(createAction("前往下载", "primary", () => openLink(item.downloadUrl)));
  } else {
    if (item.sourceUrl) actions.append(createAction("查看源码", "secondary", () => openLink(item.sourceUrl)));
    if (["windows-css-v1", "windows-stage-v1"].includes(record.runtime)) actions.append(createAction("编辑", "secondary", () => editSkin(record.id)));
    const active = appState.runtime?.activeSkinId === record.id;
    const apply = createAction(active ? "已应用" : "应用到 Codex", "primary", () => requestApply(record));
    apply.disabled = active;
    actions.append(apply);
  }
  showView("detail", { preserveNav: true });
}

async function openPetDetail(record, scope) {
  detailReturnView = scope;
  detailRecord = { scope, id: record.id || record.slug };
  let pet = record;
  if (scope === "petdex") {
    setBusy(true);
    try { pet = { ...record, ...(await api.getPetDetail(record.slug)) }; }
    catch (error) { toast(cleanError(error), true); }
    finally { setBusy(false); }
  }
  const catalogPet = appState.petdexCatalog.find((item) => item.slug === (pet.slug || pet.id));
  const id = pet.slug || pet.id;
  const previewUrl = pet.spritesheetUrl || pet.previewUrl;
  const media = document.querySelector(".detail-media");
  const image = document.querySelector("#detail-image");
  const petPreview = document.querySelector("#detail-pet-preview");
  media.classList.remove("failed");
  media.classList.add("pet-mode");
  image.removeAttribute("src");
  petPreview.hidden = false;
  setPetSprite(petPreview, previewUrl, `${pet.displayName} 动画预览`, { eager: true });
  document.querySelector("#detail-provider").textContent = scope === "petdex" ? "Petdex" : "本地宠物";
  document.querySelector("#detail-runtime").textContent = `Codex Pet v${pet.spriteVersionNumber || 1}`;
  document.querySelector("#detail-name").textContent = pet.displayName;
  document.querySelector("#detail-description").textContent = pet.description || `由 ${pet.submittedBy || "Petdex creator"} 上传的 Codex 动画宠物。`;
  document.querySelector("#detail-source-name").textContent = catalogPet ? `Petdex · ${catalogPet.submittedBy}` : "本地 Codex 宠物";
  document.querySelector("#detail-format").textContent = "pet.json + spritesheet";
  document.querySelector("#detail-platforms").textContent = "Windows Codex";
  document.querySelector("#detail-feature-title").textContent = "宠物包信息";
  document.querySelector("#detail-compatibility-title").textContent = "安装与切换";
  document.querySelector("#detail-compatibility").textContent = "资源安装到用户目录，不修改 WindowsApps。切换时更新 Codex 桌面配置并重新启动 Codex。";
  document.querySelector("#detail-rights").textContent = "宠物由社区用户提交；素材权利与许可边界以 Petdex 页面和原作者说明为准。";
  const features = document.querySelector("#detail-features");
  const featureItems = [
    `资源 ID：${id}`,
    `精灵图协议：v${pet.spriteVersionNumber || 1}`,
    `类型：${pet.kind || "custom pet"}`,
    `作者：${pet.submittedBy || catalogPet?.submittedBy || "本地资源"}`
  ];
  features.replaceChildren(...featureItems.map((value) => {
    const li = document.createElement("li");
    li.textContent = value;
    return li;
  }));
  const actions = document.querySelector("#detail-actions");
  actions.replaceChildren();
  if (catalogPet) {
    actions.append(createAction("项目源码", "secondary", () => openLink(catalogPet.repositoryUrl)));
    actions.append(createAction("Petdex 页面", "secondary", () => openLink(catalogPet.pageUrl)));
  }
  const installed = appState.pets.some((item) => item.id === id);
  if (scope === "petdex" && !installed) actions.append(createAction("仅下载", "secondary", () => installPet(id)));
  const active = appState.pets.some((item) => item.id === id && item.active);
  const apply = createAction(active ? "正在使用" : installed ? "应用到 Codex" : "下载并使用", "primary", () => requestPetApply(id, !installed, pet.displayName));
  apply.disabled = active;
  actions.append(apply);
  showView("detail", { preserveNav: true });
}

function slug(value) {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || `skin-${Date.now().toString(36)}`;
}

function setAtlasCell(element, row, column) {
  if (!petAtlasSelection) {
    element.style.backgroundImage = "none";
    element.hidden = true;
    return;
  }
  element.hidden = false;
  element.style.backgroundImage = `url(${JSON.stringify(petAtlasSelection.dataUrl)})`;
  element.style.backgroundPosition = `${(column / 7) * 100}% ${(row / 10) * 100}%`;
}

function renderPetValidation(validation) {
  const panel = document.querySelector("#pet-validation");
  const editorState = document.querySelector("#pet-editor-state");
  if (!validation) {
    panel.innerHTML = `<p>${petDesignerMode === "hatch" ? "等待本地 Codex 生成图集" : "尚未选择图集"}</p>`;
    editorState.textContent = "未保存";
    editorState.classList.remove("ready", "error");
    return;
  }
  const items = [...validation.checks];
  const failedRows = validation.rows.filter((row) => !row.ok);
  if (failedRows.length) {
    items.push({
      ok: false,
      label: "需要修复的动作行",
      detail: failedRows.map((row) => `第 ${row.row + 1} 行${row.missing.length ? `缺少帧 ${row.missing.join("、")}` : ""}${row.occupiedUnused.length ? `，保留格 ${row.occupiedUnused.join("、")} 不透明` : ""}`).join("；")
    });
  }
  const list = document.createElement("ul");
  for (const item of items) {
    const row = document.createElement("li");
    row.classList.toggle("ok", item.ok);
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = item.label;
    copy.append(title, document.createTextNode(item.detail));
    row.append(copy);
    list.append(row);
  }
  panel.replaceChildren(list);
  editorState.textContent = validation.ok ? "校验通过" : "需要修复";
  editorState.classList.toggle("ready", validation.ok);
  editorState.classList.toggle("error", !validation.ok);
}

function updatePetFrame() {
  const action = PET_ACTIONS.find((item) => item.row === petActionRow) || PET_ACTIONS[0];
  if (petActionFrame >= action.frames) petActionFrame = 0;
  setAtlasCell(document.querySelector("#pet-action-preview"), action.row, petActionFrame);
  document.querySelector("#pet-frame-status").textContent = petPreviewMode === "directions"
    ? petAtlasSelection ? `${PET_DIRECTIONS[petDirectionIndex]}° · LOOK` : "等待图集"
    : petAtlasSelection ? `${action.key} · ${petActionFrame + 1}/${action.frames}` : "等待图集";
  petActionFrame = (petActionFrame + 1) % action.frames;
}

function selectPetAction(row) {
  petActionRow = row;
  petActionFrame = 0;
  const action = PET_ACTIONS.find((item) => item.row === row) || PET_ACTIONS[0];
  document.querySelector("#pet-preview-title").textContent = `${action.name}动作`;
  document.querySelectorAll("#pet-action-tabs button").forEach((button) => button.classList.toggle("selected", Number(button.dataset.row) === row));
  updatePetFrame();
}

function stopPetPreview() {
  clearInterval(petPreviewTimer);
  petPreviewTimer = null;
}

function startPetPreview() {
  stopPetPreview();
  updatePetFrame();
  petPreviewTimer = setInterval(updatePetFrame, 150);
}

function renderPetAtlas() {
  document.querySelector("#pet-stage-empty").hidden = Boolean(petAtlasSelection);
  document.querySelector("#pet-direction-empty").hidden = Boolean(petAtlasSelection);
  selectPetAction(petActionRow);
  document.querySelectorAll(".direction-sprite").forEach((element) => {
    const index = Number(element.dataset.directionIndex);
    setAtlasCell(element, index < 8 ? 9 : 10, index % 8);
  });
  selectPetDirection(petDirectionIndex);
}

function setPetPreviewMode(mode) {
  if (!["motion", "directions"].includes(mode)) return;
  petPreviewMode = mode;
  document.querySelectorAll("[data-pet-preview]").forEach((button) => {
    const selected = button.dataset.petPreview === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  document.querySelector("#pet-motion-view").hidden = mode !== "motion";
  document.querySelector("#pet-direction-view").hidden = mode !== "directions";
  if (mode === "directions") selectPetDirection(petDirectionIndex);
  else selectPetAction(petActionRow);
  updatePetFrame();
}

function selectPetDirection(index) {
  petDirectionIndex = Math.max(0, Math.min(Number(index) || 0, PET_DIRECTIONS.length - 1));
  const row = petDirectionIndex < 8 ? 9 : 10;
  const column = petDirectionIndex % 8;
  setAtlasCell(document.querySelector("#pet-direction-focus-sprite"), row, column);
  document.querySelector("#pet-direction-focus-label").textContent = `${PET_DIRECTIONS[petDirectionIndex]}°`;
  document.querySelectorAll(".direction-cell").forEach((button) => button.classList.toggle("selected", Number(button.dataset.directionIndex) === petDirectionIndex));
  if (petPreviewMode === "directions") {
    document.querySelector("#pet-preview-title").textContent = "方向预览";
    document.querySelector("#pet-frame-status").textContent = petAtlasSelection ? `${PET_DIRECTIONS[petDirectionIndex]}° · LOOK` : "等待图集";
  }
}

function renderPetHatchStatus() {
  const panel = document.querySelector("#pet-hatch-status");
  const ready = petHatchStatus.installed && petHatchStatus.authenticated && petHatchStatus.hatchPetInstalled && petHatchStatus.imagegenInstalled;
  panel.classList.toggle("ready", ready);
  panel.classList.toggle("error", !ready && (petHatchStatus.installed || petHatchStatus.error));
  const title = panel.querySelector("strong");
  const detail = panel.querySelector("small");
  if (ready) {
    title.textContent = updateStatusText("本地 Codex 已就绪", "Local Codex is ready");
    detail.textContent = `${petHatchStatus.version || "Codex CLI"} · ${updateStatusText("hatch-pet 已安装", "hatch-pet installed")}`;
  } else if (!petHatchStatus.installed) {
    title.textContent = updateStatusText("未找到本地 Codex", "Local Codex was not found");
    detail.textContent = petHatchStatus.error || updateStatusText("请先安装 Codex Windows 应用", "Install the Codex Windows app first");
  } else if (!petHatchStatus.authenticated) {
    title.textContent = updateStatusText("本地 Codex 尚未登录", "Local Codex is not signed in");
    detail.textContent = updateStatusText("请先在 Codex 中完成登录，不需要在 Studio 输入密钥", "Sign in through Codex first; Studio never asks for your key");
  } else {
    title.textContent = updateStatusText("缺少宠物生成 Skill", "Pet generation skills are missing");
    detail.textContent = updateStatusText("需要 hatch-pet 与 imagegen Skill", "hatch-pet and imagegen are required");
  }
  syncPetDesignerControls();
}

function setPetDesignerMode(mode) {
  if (petHatchActive || !["hatch", "import"].includes(mode)) return;
  petDesignerMode = mode;
  document.querySelectorAll("[data-pet-mode]").forEach((button) => {
    const selected = button.dataset.petMode === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  document.querySelector("#pet-hatch-panel").hidden = mode !== "hatch";
  document.querySelector("#pet-import-panel").hidden = mode !== "import";
  renderPetValidation(petAtlasSelection?.validation || null);
  syncPetDesignerControls();
}

function syncPetDesignerControls() {
  const ready = petHatchStatus.installed && petHatchStatus.authenticated && petHatchStatus.hatchPetInstalled && petHatchStatus.imagegenInstalled;
  document.querySelectorAll("[data-pet-mode]").forEach((button) => { button.disabled = petHatchActive; });
  document.querySelector("#choose-pet-reference").disabled = petHatchActive;
  document.querySelector("#start-pet-hatch").disabled = petHatchActive || !ready;
  document.querySelector("#cancel-pet-hatch").hidden = !petHatchActive;
  document.querySelector("#reset-pet-design").disabled = petHatchActive;
  const canSave = !petHatchActive && Boolean(petAtlasSelection?.validation?.ok);
  document.querySelector("#save-pet-design").disabled = !canSave;
  document.querySelector("#save-apply-pet-design").disabled = !canSave;
}

function updatePetHatchProgress({ progress = 0, step = 1, stage = "准备角色", detail = "正在启动本地 Codex" }) {
  const panel = document.querySelector("#pet-hatch-progress");
  panel.hidden = false;
  panel.querySelector(".pet-hatch-track i").style.width = `${Math.max(0, Math.min(progress, 100))}%`;
  document.querySelector("#pet-hatch-stage").textContent = stage;
  document.querySelector("#pet-hatch-percent").textContent = `${progress}%`;
  document.querySelector("#pet-hatch-detail").textContent = detail;
  panel.querySelectorAll("li").forEach((item, index) => {
    item.classList.toggle("done", index + 1 < step || progress === 100);
    item.classList.toggle("active", index + 1 === step && progress < 100);
  });
}

async function startPetHatch() {
  if (petHatchActive) return;
  const nameInput = document.querySelector("#pet-design-name");
  if (!nameInput.reportValidity()) return;
  if (!petReferenceSelection) return toast("请先选择一张角色参考图", true);
  if (!document.querySelector("#pet-hatch-rights").checked) return toast("请确认参考图和相关素材的必要使用权", true);
  if (!(petHatchStatus.installed && petHatchStatus.authenticated && petHatchStatus.hatchPetInstalled && petHatchStatus.imagegenInstalled)) {
    return toast("本地 Codex 或宠物生成 Skill 尚未就绪", true);
  }
  if (petHatchJobId) await api.discardPetHatch(petHatchJobId).catch(() => {});
  petHatchJobId = null;
  petAtlasSelection = null;
  petHatchActive = true;
  updatePetHatchProgress({ progress: 2, step: 1, stage: "准备角色", detail: "正在把参考图交给本地 Codex" });
  renderPetAtlas();
  renderPetValidation(null);
  syncPetDesignerControls();
  try {
    const result = await api.startPetHatch({
      imageToken: petReferenceSelection.token,
      name: nameInput.value.trim(),
      description: document.querySelector("#pet-design-description").value.trim(),
      style: petHatchStyle,
      notes: document.querySelector("#pet-hatch-notes").value.trim(),
      confirmRights: true
    });
    petHatchJobId = result.jobId;
    petAtlasSelection = result.atlas;
    document.querySelector("#pet-atlas-label").textContent = result.atlas.name;
    renderPetValidation(result.atlas.validation);
    renderPetAtlas();
    updatePetHatchProgress({ progress: 100, step: 4, stage: "孵化完成", detail: "完整 Pet v2 图集已通过校验，请在右侧预览后保存" });
    toast("宠物孵化完成，确认预览后再保存到本地宠物库");
  } catch (error) {
    document.querySelector("#pet-hatch-detail").textContent = cleanError(error);
    toast(cleanError(error), true);
  } finally {
    petHatchActive = false;
    syncPetDesignerControls();
  }
}

function initializePetDesigner() {
  const tabs = document.querySelector("#pet-action-tabs");
  for (const action of PET_ACTIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.row = String(action.row);
    button.textContent = action.name;
    button.addEventListener("click", () => selectPetAction(action.row));
    tabs.append(button);
  }
  const directions = document.querySelector("#pet-direction-grid");
  PET_DIRECTIONS.forEach((degree, index) => {
    const cell = document.createElement("button");
    cell.className = "direction-cell";
    cell.type = "button";
    cell.dataset.directionIndex = String(index);
    cell.title = `${degree}°`;
    const sprite = document.createElement("div");
    sprite.className = "direction-sprite";
    sprite.dataset.directionIndex = String(index);
    const label = document.createElement("span");
    label.textContent = `${degree}°`;
    cell.append(sprite, label);
    cell.addEventListener("click", () => selectPetDirection(index));
    directions.append(cell);
  });
  selectPetAction(0);
  setPetPreviewMode("motion");
}

function resetPetDesigner() {
  const previousJobId = petHatchJobId;
  document.querySelector("#pet-design-form").reset();
  document.querySelector("#pet-design-id").value = "";
  document.querySelector("#pet-atlas-label").textContent = "选择 1536 × 2288 图集";
  petAtlasSelection = null;
  petReferenceSelection = null;
  petHatchJobId = null;
  petHatchStyle = "auto";
  petDesignIdTouched = false;
  petActionRow = 0;
  petActionFrame = 0;
  petDirectionIndex = 0;
  renderPetValidation(null);
  renderPetAtlas();
  document.querySelector("#pet-reference-label").textContent = "选择一张角色图";
  const thumb = document.querySelector("#pet-reference-thumb");
  thumb.classList.remove("has-image");
  thumb.style.backgroundImage = "none";
  thumb.textContent = "＋";
  document.querySelectorAll("[data-pet-style]").forEach((button) => {
    const selected = button.dataset.petStyle === "auto";
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-checked", String(selected));
  });
  document.querySelector("#pet-hatch-progress").hidden = true;
  setPetDesignerMode("hatch");
  setPetPreviewMode("motion");
  syncPetDesignerControls();
  if (previousJobId) api.discardPetHatch(previousJobId).catch(() => {});
}

async function savePetDesign(applyAfter) {
  const form = document.querySelector("#pet-design-form");
  if (!form.reportValidity()) return;
  if (!petAtlasSelection) return toast("请选择完整的 Codex Pet v2 图集", true);
  if (!petAtlasSelection.validation?.ok) return toast("请先修复图集校验问题", true);
  const name = document.querySelector("#pet-design-name").value.trim();
  const result = await run(() => api.saveCustomPet({
    id: document.querySelector("#pet-design-id").value.trim(),
    displayName: name,
    author: document.querySelector("#pet-design-author").value.trim(),
    description: document.querySelector("#pet-design-description").value.trim(),
    atlasToken: petAtlasSelection.token,
    hatchJobId: petHatchJobId,
    applyAfter
  }), applyAfter ? `${name} 已保存并应用到 Codex` : `${name} 已保存到本地宠物库`, applyAfter ? {
    title: "正在保存并应用宠物",
    detail: "正在校验动画图集、写入本地宠物库并重新启动 Codex",
    stage: "校验图集"
  } : null);
  if (result) {
    petHatchJobId = null;
    resetPetDesigner();
    showView("pets");
  }
}

function resetDesigner() {
  document.querySelector("#design-form").reset();
  document.querySelector("#skin-id").value = "";
  imageSelection = null;
  fallbackSelection = null;
  idTouched = false;
  designerPosition = "right";
  designerFit = "cover";
  document.querySelector("#asset-label").textContent = "选择动态主视觉";
  document.querySelector("#fallback-label").textContent = "选择静态回退图";
  document.querySelectorAll("[data-position]").forEach((button) => button.classList.toggle("selected", button.dataset.position === "right"));
  document.querySelectorAll("[data-fit]").forEach((button) => button.classList.toggle("selected", button.dataset.fit === "cover"));
  document.querySelector("#designer-title").textContent = "新建皮肤";
  syncPreview();
}

async function generateWithCodex(applyAfter) {
  if (busy) return;
  const prompt = document.querySelector("#codex-prompt");
  if (!prompt.reportValidity()) return;
  if (!generationReference) return toast("请选择主题背景或参考图", true);
  if (!document.querySelector("#generation-rights").checked) return toast("请确认图片和相关素材的必要使用权", true);
  beginOperation({
    title: "正在生成皮肤",
    detail: "本机 Codex 正在分析提示词与参考图",
    stage: "构建主题方案"
  });
  setGenerationActive(true);
  setBusy(true);
  let result = null;
  try {
    result = await api.generateSkin({
      prompt: prompt.value.trim(),
      imageToken: generationReference.token,
      confirmRights: true
    });
    updateOperation(78, "正在保存结构化皮肤并刷新本地库", "保存皮肤");
    appState = result.state;
    renderLibrary();
    renderCatalog();
    renderTools();
    renderPets();
    renderPetdex();
    await finishOperation(true, "皮肤已经生成，可以继续微调");
    toast("Codex 主题已生成并保存到本地皮肤库");
  } catch (error) {
    await finishOperation(false, cleanError(error));
    toast(cleanError(error), true);
  } finally {
    setGenerationActive(false);
    setBusy(false);
  }
  if (!result) return;
  await editSkin(result.skin.id);
  if (applyAfter) await requestApply(result.skin);
}

function designPayload() {
  return {
    id: document.querySelector("#skin-id").value.trim(),
    name: document.querySelector("#skin-name").value.trim(),
    description: document.querySelector("#skin-description").value.trim(),
    animatedHeroToken: imageSelection?.token,
    fallbackToken: fallbackSelection?.token,
    stage: {
      brand: document.querySelector("#stage-brand").value.trim() || document.querySelector("#skin-name").value.trim(),
      tagline: document.querySelector("#stage-tagline").value.trim(),
      ribbon: document.querySelector("#stage-ribbon").value.trim(),
      height: Number(document.querySelector("#stage-height").value),
      artPosition: designerPosition,
      artScale: Number(document.querySelector("#stage-scale").value),
      particles: document.querySelector("#stage-particles").value,
      showBadge: document.querySelector("#stage-badge").checked
    },
    colors: {
      accent: document.querySelector("#color-accent").value,
      secondary: document.querySelector("#color-secondary").value,
      surface: document.querySelector("#color-surface").value,
      text: document.querySelector("#color-text").value
    },
    appearance: {
      overlay: Number(document.querySelector("#appearance-overlay").value),
      panelOpacity: Number(document.querySelector("#appearance-opacity").value),
      blur: Number(document.querySelector("#appearance-blur").value),
      radius: Number(document.querySelector("#appearance-radius").value),
      position: designerPosition,
      fit: designerFit
    }
  };
}

function syncPreview() {
  const value = designPayload();
  const preview = document.querySelector("#codex-preview");
  preview.style.setProperty("--p-accent", value.colors.accent);
  preview.style.setProperty("--p-secondary", value.colors.secondary);
  preview.style.setProperty("--p-surface", value.colors.surface);
  preview.style.setProperty("--p-text", value.colors.text);
  preview.style.setProperty("--p-opacity", String(value.appearance.panelOpacity / 100));
  preview.style.setProperty("--p-blur", `${value.appearance.blur}px`);
  preview.style.setProperty("--p-radius", `${value.appearance.radius}px`);
  const previewSource = fallbackSelection;
  preview.style.backgroundImage = previewSource ? `linear-gradient(rgba(255,255,255,${value.appearance.overlay / 100}), rgba(255,255,255,${Math.min(.85, (value.appearance.overlay + 20) / 100)})), url(${JSON.stringify(previewSource.dataUrl)})` : "none";
  preview.style.backgroundPosition = `${designerPosition} center`;
  preview.style.backgroundSize = designerFit;
  document.querySelector("#mock-title").textContent = value.stage.brand || value.name || "你的新皮肤";
  document.querySelector("#mock-tagline").textContent = value.stage.tagline;
  document.querySelector("#mock-ribbon").textContent = value.stage.ribbon;
  document.querySelector("#mock-ribbon").hidden = !value.stage.ribbon;
  document.querySelector("#mock-badge").hidden = !value.stage.showBadge;
  const art = document.querySelector("#mock-art");
  if (imageSelection) art.src = imageSelection.dataUrl;
  else art.removeAttribute("src");
  art.style.objectPosition = `${value.stage.artPosition} center`;
  art.style.transformOrigin = `${value.stage.artPosition} center`;
  preview.style.setProperty("--p-stage-height", `${Math.min(64, Math.max(30, value.stage.height / 6))}%`);
  preview.style.setProperty("--p-art-scale", String(value.stage.artScale / 100));
  document.querySelector("#overlay-output").textContent = `${value.appearance.overlay}%`;
  document.querySelector("#opacity-output").textContent = `${value.appearance.panelOpacity}%`;
  document.querySelector("#blur-output").textContent = `${value.appearance.blur}px`;
  document.querySelector("#radius-output").textContent = `${value.appearance.radius}px`;
  document.querySelector("#stage-height-output").textContent = `${value.stage.height}px`;
  document.querySelector("#stage-scale-output").textContent = `${value.stage.artScale}%`;
  document.querySelectorAll("input[type=color]").forEach((input) => { input.nextElementSibling.textContent = input.value.toUpperCase(); });
}

async function saveDesign(applyAfter) {
  const form = document.querySelector("#design-form");
  if (!form.reportValidity()) return;
  if (!imageSelection) return toast("请选择动态主视觉", true);
  if (!fallbackSelection) return toast("请选择静态回退图", true);
  const result = await run(() => api.saveSkin(designPayload()), "皮肤已保存");
  if (!result) return;
  if (applyAfter) await requestApply(result.skin);
  else showView("library");
}

async function editSkin(id) {
  const result = await run(() => api.editSkin(id));
  if (!result) return;
  const { manifest, image, fallback } = result;
  imageSelection = image;
  fallbackSelection = fallback;
  idTouched = true;
  document.querySelector("#skin-name").value = manifest.name;
  document.querySelector("#skin-id").value = manifest.id;
  document.querySelector("#skin-description").value = manifest.description || "";
  document.querySelector("#color-accent").value = manifest.colors.accent;
  document.querySelector("#color-secondary").value = manifest.colors.secondary;
  document.querySelector("#color-surface").value = manifest.colors.surface;
  document.querySelector("#color-text").value = manifest.colors.text;
  document.querySelector("#appearance-overlay").value = manifest.appearance.overlay;
  document.querySelector("#appearance-opacity").value = manifest.appearance.panelOpacity;
  document.querySelector("#appearance-blur").value = manifest.appearance.blur;
  document.querySelector("#appearance-radius").value = manifest.appearance.radius;
  document.querySelector("#stage-brand").value = manifest.stage?.brand ?? manifest.name;
  document.querySelector("#stage-tagline").value = manifest.stage?.tagline ?? "";
  document.querySelector("#stage-ribbon").value = manifest.stage?.ribbon ?? "";
  document.querySelector("#stage-height").value = manifest.stage?.height ?? 250;
  document.querySelector("#stage-scale").value = manifest.stage?.artScale ?? 100;
  document.querySelector("#stage-particles").value = manifest.stage?.particles ?? "sparkles";
  document.querySelector("#stage-badge").checked = manifest.stage?.showBadge !== false;
  designerPosition = manifest.stage?.artPosition ?? manifest.appearance.position;
  designerFit = manifest.appearance.fit;
  document.querySelector("#asset-label").textContent = image.name;
  document.querySelector("#fallback-label").textContent = fallback.name;
  document.querySelector("#designer-title").textContent = `编辑 ${manifest.name}`;
  document.querySelectorAll("[data-position]").forEach((button) => button.classList.toggle("selected", button.dataset.position === designerPosition));
  document.querySelectorAll("[data-fit]").forEach((button) => button.classList.toggle("selected", button.dataset.fit === designerFit));
  syncPreview();
  showView("designer");
}

ui.nav.forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelector("#detail-back").addEventListener("click", () => showView(detailReturnView));
["#new-skin", "#empty-new"].forEach((selector) => document.querySelector(selector).addEventListener("click", () => { resetDesigner(); showView("designer"); }));
document.querySelector("#new-pet").addEventListener("click", () => { resetPetDesigner(); showView("pet-designer"); });
document.querySelector("#empty-catalog").addEventListener("click", () => showView("catalog"));
document.querySelector("#cancel-design").addEventListener("click", () => showView("library"));
document.querySelector("#save-design").addEventListener("click", () => saveDesign(false));
document.querySelector("#save-apply").addEventListener("click", () => saveDesign(true));
document.querySelector("#generate-skin").addEventListener("click", () => generateWithCodex(false));
document.querySelector("#generate-apply").addEventListener("click", () => generateWithCodex(true));
document.querySelector("#cancel-generation").addEventListener("click", async () => {
  document.querySelector("#generation-progress").textContent = "正在取消";
  await api.cancelGeneration();
});
document.querySelector("#choose-generation-image").addEventListener("click", async () => {
  const selected = await api.chooseImage("generation");
  if (!selected) return;
  generationReference = selected;
  document.querySelector("#generation-image-label").textContent = selected.name;
  const preview = document.querySelector("#generator-reference-canvas");
  preview.classList.add("has-image");
  preview.style.backgroundImage = `url(${JSON.stringify(selected.dataUrl)})`;
});
document.querySelector("#choose-image").addEventListener("click", async () => {
  const selected = await api.chooseImage("animated");
  if (!selected) return;
  imageSelection = selected;
  document.querySelector("#asset-label").textContent = selected.name;
  syncPreview();
});
document.querySelector("#choose-fallback").addEventListener("click", async () => {
  const selected = await api.chooseImage("fallback");
  if (!selected) return;
  fallbackSelection = selected;
  document.querySelector("#fallback-label").textContent = selected.name;
  syncPreview();
});
document.querySelector("#choose-pet-atlas").addEventListener("click", async () => {
  try {
    const selected = await api.choosePetAtlas();
    if (!selected) return;
    if (petHatchJobId) await api.discardPetHatch(petHatchJobId).catch(() => {});
    petHatchJobId = null;
    petAtlasSelection = selected;
    document.querySelector("#pet-atlas-label").textContent = selected.name;
    renderPetValidation(selected.validation);
    renderPetAtlas();
    toast(selected.validation.ok ? "宠物图集已通过 Codex Pet v2 校验" : "图集已载入，请根据校验报告修复", !selected.validation.ok);
  } catch (error) { toast(cleanError(error), true); }
});
document.querySelectorAll("[data-pet-mode]").forEach((button) => button.addEventListener("click", () => setPetDesignerMode(button.dataset.petMode)));
document.querySelectorAll("[data-pet-preview]").forEach((button) => button.addEventListener("click", () => setPetPreviewMode(button.dataset.petPreview)));
document.querySelector("#choose-pet-reference").addEventListener("click", async () => {
  try {
    const selected = await api.choosePetReference();
    if (!selected) return;
    petReferenceSelection = selected;
    document.querySelector("#pet-reference-label").textContent = selected.name;
    const thumb = document.querySelector("#pet-reference-thumb");
    thumb.classList.add("has-image");
    thumb.style.backgroundImage = `url(${JSON.stringify(selected.dataUrl)})`;
    thumb.textContent = "";
  } catch (error) { toast(cleanError(error), true); }
});
document.querySelectorAll("[data-pet-style]").forEach((button) => button.addEventListener("click", () => {
  petHatchStyle = button.dataset.petStyle;
  document.querySelectorAll("[data-pet-style]").forEach((item) => {
    const selected = item === button;
    item.classList.toggle("selected", selected);
    item.setAttribute("aria-checked", String(selected));
  });
}));
document.querySelector("#start-pet-hatch").addEventListener("click", startPetHatch);
document.querySelector("#cancel-pet-hatch").addEventListener("click", async () => {
  document.querySelector("#pet-hatch-detail").textContent = "正在取消本地 Codex 任务";
  await api.cancelPetHatch();
});
document.querySelector("#pet-design-name").addEventListener("input", (event) => {
  if (!petDesignIdTouched) document.querySelector("#pet-design-id").value = slug(event.target.value).replace(/^skin-/, "pet-");
});
document.querySelector("#pet-design-id").addEventListener("input", () => { petDesignIdTouched = true; });
document.querySelector("#pet-design-form").addEventListener("input", () => {
  const state = document.querySelector("#pet-editor-state");
  state.textContent = "未保存";
  state.classList.remove("ready", "error");
});
document.querySelector("#reset-pet-design").addEventListener("click", resetPetDesigner);
document.querySelector("#save-pet-design").addEventListener("click", () => savePetDesign(false));
document.querySelector("#save-apply-pet-design").addEventListener("click", () => savePetDesign(true));
document.querySelector("#skin-name").addEventListener("input", (event) => {
  if (!idTouched) document.querySelector("#skin-id").value = slug(event.target.value);
  syncPreview();
});
document.querySelector("#skin-id").addEventListener("input", () => { idTouched = true; });
document.querySelectorAll("input[type=color], input[type=range]").forEach((input) => input.addEventListener("input", syncPreview));
document.querySelectorAll("#stage-brand, #stage-tagline, #stage-ribbon, #stage-particles, #stage-badge").forEach((input) => input.addEventListener("input", syncPreview));
document.querySelectorAll("[data-position]").forEach((button) => button.addEventListener("click", () => {
  designerPosition = button.dataset.position;
  document.querySelectorAll("[data-position]").forEach((item) => item.classList.toggle("selected", item === button));
  syncPreview();
}));
document.querySelectorAll("[data-fit]").forEach((button) => button.addEventListener("click", () => {
  designerFit = button.dataset.fit;
  document.querySelectorAll("[data-fit]").forEach((item) => item.classList.toggle("selected", item === button));
  syncPreview();
}));
document.querySelector("#library-search").addEventListener("input", renderLibrary);
document.querySelector("#catalog-search").addEventListener("input", renderCatalog);
document.querySelector("#tool-search").addEventListener("input", renderTools);
document.querySelector("#pet-search").addEventListener("input", renderPets);
document.querySelector("#petdex-search").addEventListener("input", () => { petdexVisible = 72; renderPetdex(); });
document.querySelector("#petdex-more").addEventListener("click", () => { petdexVisible += 72; renderPetdex(); });
document.querySelectorAll("[data-provider]").forEach((button) => button.addEventListener("click", () => {
  providerFilter = button.dataset.provider;
  document.querySelectorAll("[data-provider]").forEach((item) => item.classList.toggle("selected", item === button));
  renderCatalog();
}));
document.querySelector("#import-skins").addEventListener("click", importSkins);
document.querySelector("#restore-native").addEventListener("click", () => confirmAction(
  "恢复原生外观",
  "将移除当前应用的皮肤并恢复 Codex 原生界面。",
  () => run(() => api.deactivate(), "已恢复 Codex 原生外观", {
    title: "正在恢复原生外观",
    detail: "正在清理所有 Codex 窗口中的皮肤状态",
    stage: "移除样式"
  }),
  "确认恢复"
));
document.querySelector("#open-library").addEventListener("click", () => api.openLibrary());
document.querySelector("#open-pet-library").addEventListener("click", () => api.openPetLibrary());
document.querySelector("#open-terminal-settings").addEventListener("click", () => run(() => api.openTerminalSettings()));
document.querySelector("#import-cli-theme").addEventListener("click", () => importCliTheme());
document.querySelector("#open-cli-theme-directory").addEventListener("click", () => api.openCliThemeDirectory());
["#browse-petdex", "#empty-petdex"].forEach((selector) => document.querySelector(selector).addEventListener("click", () => showView("petdex")));
ui.restart.addEventListener("click", () => {
  const connected = appState.runtime?.codex?.connected;
  confirmAction(
    connected ? "重启 Codex" : "启动 Codex",
    `Codex 将关闭并重新启动${connected ? "，当前皮肤会在连接恢复后继续生效" : "并进入皮肤模式"}。未提交的输入内容可能丢失。`,
    () => run(() => api.restartCodex(), connected ? "Codex 已重新启动" : "Codex 已进入皮肤模式", {
      title: connected ? "正在重启 Codex" : "正在启动 Codex",
      detail: "正在检测安装位置并等待本地连接恢复",
      stage: "关闭旧进程"
    }),
    connected ? "确认重启" : "确认启动"
  );
});
ui.dialog.addEventListener("close", async () => {
  if (ui.dialog.returnValue === "confirm" && pendingConfirmation) await pendingConfirmation();
  pendingConfirmation = null;
});
// 操作进行中不允许通过 Esc 关闭进度层，避免用户误以为后台任务已经停止。
ui.operationDialog.addEventListener("cancel", (event) => event.preventDefault());

document.querySelector("#open-github").addEventListener("click", () => api.openExternal(REPOSITORY_URL));
document.querySelector("#open-settings").addEventListener("click", () => {
  renderUpdateStatus();
  if (!ui.settingsDialog.open) ui.settingsDialog.showModal();
  if (!updateResult) checkForUpdate({ silent: true });
});
ui.languageToggle.addEventListener("click", () => {
  preferences.language = preferences.language === "en" ? "zh-CN" : "en";
  savePreferences();
  i18n.setLanguage(preferences.language);
  syncLanguageToggle({ animate: true });
  applyTheme();
  applyAppearanceImage(appearanceImageState);
  renderRuntime();
  renderGeneratorStatus();
  renderPetHatchStatus();
  renderUpdateStatus();
});
ui.themeToggle.addEventListener("click", animateThemeChange);
document.querySelector("#choose-appearance-image").addEventListener("click", async () => {
  try {
    const selected = await api.chooseAppearanceImage();
    if (!selected) return;
    applyAppearanceImage(selected);
    toast(updateStatusText("自定义背景已应用", "Custom background applied"));
  } catch (error) {
    toast(cleanError(error), true);
  }
});
ui.removeAppearanceImage.addEventListener("click", async () => {
  try {
    applyAppearanceImage(await api.removeAppearanceImage());
    toast(updateStatusText("自定义背景已移除", "Custom background removed"));
  } catch (error) {
    toast(cleanError(error), true);
  }
});
ui.autoUpdateSetting.addEventListener("change", () => {
  preferences.autoCheckUpdates = ui.autoUpdateSetting.checked;
  savePreferences();
});
ui.checkUpdate.addEventListener("click", () => checkForUpdate());
ui.downloadUpdate.addEventListener("click", () => {
  const target = updateResult?.downloadUrl || updateResult?.releaseUrl;
  if (target) api.openExternal(target);
});
systemTheme.addEventListener("change", () => {
  if (preferences.theme === "system") applyTheme();
});

applyPreferences();
renderUpdateStatus();
loadAppearanceImage();
initializePetDesigner();
api.onPetHatchProgress((progress) => {
  if (petHatchActive) updatePetHatchProgress(progress);
});
resetDesigner();
resetPetDesigner();
refresh();
if (preferences.autoCheckUpdates) setTimeout(() => checkForUpdate({ silent: true }), 1200);
window.addEventListener("focus", refresh);
