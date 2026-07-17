import { readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  net,
  protocol,
  shell,
  Tray
} from "electron";

import { WindowsSkinLibrary } from "../src/windows/library.mjs";
import { WindowsSkinRuntime } from "../src/windows/runtime.mjs";
import { catalogEntries, toolCatalogEntries } from "../src/windows/catalog.mjs";
import { PetdexService } from "../src/windows/petdex.mjs";
import { TerminalThemeService } from "../src/windows/terminal-themes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const desktopRoot = join(here, "..", "desktop");
const IMAGE_MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };

protocol.registerSchemesAsPrivileged([
  { scheme: "skin-preview", privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: "pet-preview", privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

app.setName("Codex Skin Studio");
app.setAppUserModelId("com.heige.codex-skin-studio");
app.setPath("userData", join(app.getPath("appData"), "Codex Skin Studio"));
if (!app.isPackaged) {
  app.commandLine.appendSwitch("remote-debugging-address", "127.0.0.1");
  app.commandLine.appendSwitch("remote-debugging-port", "9230");
}

let mainWindow = null;
let tray = null;
let quitting = false;
let library;
let runtime;
let petdex;
let terminalThemes;
const selectedImages = new Map();

function assertRenderer(event) {
  const url = event.senderFrame?.url ?? "";
  if (!url.startsWith("file://")) throw new Error("untrusted IPC sender");
}

function mimeFor(path) {
  const extension = path.slice(path.lastIndexOf(".")).toLowerCase();
  return IMAGE_MIME[extension] ?? "application/octet-stream";
}

async function imageSelection(path) {
  const info = await stat(path);
  if (!info.isFile() || info.size > 40 * 1024 * 1024) throw new Error("图片必须小于 40 MB");
  const mime = mimeFor(path);
  if (!mime.startsWith("image/")) throw new Error("请选择 PNG、JPEG、WebP 或 GIF 图片");
  const token = randomUUID();
  if (selectedImages.size >= 24) selectedImages.delete(selectedImages.keys().next().value);
  selectedImages.set(token, path);
  return {
    token,
    name: path.split(/[\\/]/).pop(),
    dataUrl: `data:${mime};base64,${(await readFile(path)).toString("base64")}`
  };
}

async function snapshot() {
  const [skins, runtimeStatus, pets, petdexResult] = await Promise.all([
    library.list(),
    runtime.status(),
    petdex.listInstalled(),
    petdex.catalog().then((catalog) => ({ catalog, error: null })).catch((error) => ({ catalog: [], error: error.message }))
  ]);
  return {
    skins,
    catalog: catalogEntries(),
    tools: toolCatalogEntries(),
    runtime: runtimeStatus,
    pets,
    petdexCatalog: petdexResult.catalog,
    petdexError: petdexResult.error
  };
}

function registerIpc() {
  ipcMain.handle("studio:get-state", async (event) => {
    assertRenderer(event);
    return snapshot();
  });
  ipcMain.handle("studio:choose-image", async (event, kind = "animated") => {
    assertRenderer(event);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: kind === "fallback" ? "选择静态回退图" : "选择动态主视觉",
      properties: ["openFile"],
      filters: [{ name: "图片", extensions: kind === "fallback" ? ["png", "jpg", "jpeg", "webp"] : ["png", "jpg", "jpeg", "webp", "gif"] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return imageSelection(result.filePaths[0]);
  });
  ipcMain.handle("studio:save-skin", async (event, payload) => {
    assertRenderer(event);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("皮肤配置无效");
    const imagePath = selectedImages.get(payload.animatedHeroToken ?? payload.imageToken);
    if (!imagePath) throw new Error("请重新选择主视觉图片");
    const fallbackPath = selectedImages.get(payload.fallbackToken) ?? imagePath;
    const skin = await library.saveDesign(payload, imagePath, fallbackPath);
    return { skin, state: await snapshot() };
  });
  ipcMain.handle("studio:edit-skin", async (event, id) => {
    assertRenderer(event);
    const editor = await library.editorData(id);
    const image = await imageSelection(editor.imagePath);
    const fallback = editor.fallbackPath ? await imageSelection(editor.fallbackPath) : image;
    return { manifest: editor.manifest, image, fallback };
  });
  ipcMain.handle("studio:import-skins", async (event) => {
    assertRenderer(event);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "选择 HeiGe Studio 或 Builder 皮肤目录",
      properties: ["openDirectory"]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const imported = await library.importDirectory(result.filePaths[0]);
    return { ...imported, state: await snapshot() };
  });
  ipcMain.handle("studio:apply-skin", async (event, id) => {
    assertRenderer(event);
    const result = await runtime.apply(id);
    return { result, state: await snapshot() };
  });
  ipcMain.handle("studio:deactivate", async (event) => {
    assertRenderer(event);
    const result = await runtime.deactivate();
    return { result, state: await snapshot() };
  });
  ipcMain.handle("studio:remove-skin", async (event, id) => {
    assertRenderer(event);
    const status = await runtime.status();
    if (status.activeSkinId === id) await runtime.deactivate();
    const result = await library.remove(id);
    return { result, state: await snapshot() };
  });
  ipcMain.handle("studio:restart-codex", async (event) => {
    assertRenderer(event);
    const result = await runtime.restartCodex(9229);
    return { result, state: await snapshot() };
  });
  ipcMain.handle("studio:open-library", async (event) => {
    assertRenderer(event);
    await shell.openPath(library.root);
    return true;
  });
  ipcMain.handle("studio:open-pet-library", async (event) => {
    assertRenderer(event);
    await shell.openPath(petdex.petRoot);
    return true;
  });
  ipcMain.handle("studio:get-pet-detail", async (event, slug) => {
    assertRenderer(event);
    return petdex.detail(slug);
  });
  ipcMain.handle("studio:install-pet", async (event, slug) => {
    assertRenderer(event);
    const id = await petdex.install(slug);
    return { id, state: await snapshot() };
  });
  ipcMain.handle("studio:apply-pet", async (event, slug, installFirst = false) => {
    assertRenderer(event);
    if (installFirst) await petdex.install(slug);
    const id = await petdex.activate(slug);
    const restarted = await runtime.restartCodex(9229);
    return { id, restarted, state: await snapshot() };
  });
  ipcMain.handle("studio:remove-pet", async (event, slug) => {
    assertRenderer(event);
    const id = await petdex.remove(slug);
    return { id, state: await snapshot() };
  });
  ipcMain.handle("studio:open-external", async (event, value) => {
    assertRenderer(event);
    const url = new URL(value);
    const allowedHosts = new Set(["github.com", "petdex.dev"]);
    if (url.protocol !== "https:" || !allowedHosts.has(url.hostname)) throw new Error("只允许打开 GitHub 或 Petdex 链接");
    await shell.openExternal(url.href);
    return true;
  });
  ipcMain.handle("studio:get-terminal-themes", async (event) => {
    assertRenderer(event);
    return { themes: terminalThemes.list(), catalog: terminalThemes.catalog() };
  });
  ipcMain.handle("studio:install-terminal-theme", async (event, id) => {
    assertRenderer(event);
    return terminalThemes.install(id);
  });
  ipcMain.handle("studio:open-terminal-settings", async (event) => {
    assertRenderer(event);
    return terminalThemes.openSettings();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 820,
    minHeight: 620,
    show: false,
    backgroundColor: "#f3f5f3",
    icon: join(desktopRoot, "assets", "app-icon.ico"),
    title: "Codex Skin Studio",
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#1d211f", symbolColor: "#f8faf8", height: 48 },
    webPreferences: {
      preload: join(here, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged
    }
  });
  mainWindow.loadFile(join(desktopRoot, "index.html"));
  mainWindow.webContents.on("console-message", (details) => {
    if (details.level === "error" || details.level === "warning") {
      process.stderr.write(`[renderer:${details.level}] ${details.message}\n`);
    }
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = join(desktopRoot, "assets", "app-icon.png");
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 20, height: 20 });
  tray = new Tray(icon);
  tray.setToolTip("Codex Skin Studio");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "打开 Skin Studio", click: () => { mainWindow.show(); mainWindow.focus(); } },
    { label: "恢复原生外观", click: () => runtime.deactivate().then(() => mainWindow.webContents.reload()).catch(() => {}) },
    { type: "separator" },
    { label: "退出", click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on("double-click", () => { mainWindow.show(); mainWindow.focus(); });
}

const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else {
  app.on("second-instance", () => {
    if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
  });
  app.whenReady().then(async () => {
    const userData = app.getPath("userData");
    library = new WindowsSkinLibrary(join(userData, "skins"));
    await library.initialize();
    petdex = new PetdexService();
    await petdex.initialize();
    terminalThemes = new TerminalThemeService({ shell });
    runtime = new WindowsSkinRuntime({
      statePath: join(userData, "runtime-state.json"),
      loadSkin: (id) => library.load(id)
    });
    await runtime.initialize();
    protocol.handle("skin-preview", async (request) => {
      try {
        const url = new URL(request.url);
        const id = decodeURIComponent(url.hostname || url.pathname.slice(1));
        return net.fetch(pathToFileURL(await library.previewPath(id)).href);
      } catch (error) {
        return new Response(error.message, { status: 404 });
      }
    });
    protocol.handle("pet-preview", async (request) => {
      try {
        const url = new URL(request.url);
        const id = decodeURIComponent(url.hostname || url.pathname.slice(1));
        return net.fetch(pathToFileURL(await petdex.previewPath(id)).href);
      } catch (error) {
        return new Response(error.message, { status: 404 });
      }
    });
    registerIpc();
    createWindow();
    createTray();
  });
}

app.on("before-quit", () => {
  quitting = true;
  runtime?.dispose();
});

app.on("window-all-closed", () => {});
