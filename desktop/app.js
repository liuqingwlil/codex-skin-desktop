const api = window.skinStudio;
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
  confirmAction: document.querySelector("#confirm-action")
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
let designerPosition = "right";
let designerFit = "cover";
let idTouched = false;
let pendingConfirmation = null;
let providerFilter = "all";
let petdexVisible = 72;
const spriteObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const element = entry.target;
    element.style.backgroundImage = `url(${JSON.stringify(element.dataset.previewUrl)})`;
    spriteObserver.unobserve(element);
  }
}, { root: document.querySelector(".main-content"), rootMargin: "320px" });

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
}

function setBusy(value) {
  busy = value;
  document.querySelectorAll("button").forEach((button) => { button.disabled = value; });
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
  ui.restart.hidden = connected;
  ui.restart.disabled = busy || !runtime?.codex?.installed;
}

function originName(origin) {
  return origin === "heige" ? "HeiGe" : origin === "builder" ? "Builder" : "Studio";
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
  card.querySelector(".tool-category").textContent = category;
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
    const [stateResult, terminalResult] = await Promise.all([api.getState(), api.getTerminalThemes()]);
    appState = stateResult;
    terminalThemes = Array.isArray(terminalResult) ? terminalResult : terminalResult.themes;
    cliThemeCatalog = Array.isArray(terminalResult) ? [] : terminalResult.catalog;
    renderLibrary();
    renderCatalog();
    renderTools();
    renderPets();
    renderPetdex();
    renderTerminalThemes();
  } catch (error) { toast(cleanError(error), true); }
}

async function run(action, successMessage) {
  if (busy) return null;
  setBusy(true);
  try {
    const result = await action();
    if (result?.state) appState = result.state;
    else appState = await api.getState();
    renderLibrary();
    renderCatalog();
    renderTools();
    renderPets();
    renderPetdex();
    if (successMessage) toast(successMessage);
    return result;
  } catch (error) {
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

async function requestApply(skin) {
  if (!appState.runtime?.codex?.connected) {
    confirmAction("启用皮肤模式", "Codex 将关闭并重新启动，未提交的输入内容可能丢失。", async () => {
      const restarted = await run(() => api.restartCodex(), "Codex 已进入皮肤模式");
      if (restarted) await requestApply(skin);
    }, "重启 Codex");
    return;
  }
  if (skin.runtime === "builder-package-v1") {
    confirmAction("应用 Builder 皮肤", "该皮肤包含本地 renderer 脚本。仅应用你信任来源的皮肤包。", () => applySkin(skin.id), "信任并应用");
    return;
  }
  await applySkin(skin.id);
}

async function applySkin(id) {
  const result = await run(() => api.applySkin(id), "皮肤已应用到 Codex");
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
  const result = await run(() => api.applyPet(slug, installFirst), installFirst ? "宠物已下载并应用" : "宠物已应用到 Codex");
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
  } else if (["cli-themes", "tools"].includes(scope)) {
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
  preview.style.backgroundImage = fallbackSelection ? `linear-gradient(rgba(255,255,255,${value.appearance.overlay / 100}), rgba(255,255,255,${Math.min(.85, (value.appearance.overlay + 20) / 100)})), url(${JSON.stringify(fallbackSelection.dataUrl)})` : "none";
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
document.querySelector("#empty-catalog").addEventListener("click", () => showView("catalog"));
document.querySelector("#cancel-design").addEventListener("click", () => showView("library"));
document.querySelector("#save-design").addEventListener("click", () => saveDesign(false));
document.querySelector("#save-apply").addEventListener("click", () => saveDesign(true));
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
document.querySelector("#restore-native").addEventListener("click", () => run(() => api.deactivate(), "已恢复 Codex 原生外观"));
document.querySelector("#open-library").addEventListener("click", () => api.openLibrary());
document.querySelector("#open-pet-library").addEventListener("click", () => api.openPetLibrary());
document.querySelector("#open-terminal-settings").addEventListener("click", () => run(() => api.openTerminalSettings()));
["#browse-petdex", "#empty-petdex"].forEach((selector) => document.querySelector(selector).addEventListener("click", () => showView("petdex")));
ui.restart.addEventListener("click", () => confirmAction("启用皮肤模式", "Codex 将关闭并重新启动，未提交的输入内容可能丢失。", () => run(() => api.restartCodex(), "Codex 已进入皮肤模式"), "重启 Codex"));
ui.dialog.addEventListener("close", async () => {
  if (ui.dialog.returnValue === "confirm" && pendingConfirmation) await pendingConfirmation();
  pendingConfirmation = null;
});

resetDesigner();
refresh();
window.addEventListener("focus", refresh);
