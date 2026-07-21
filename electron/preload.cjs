const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("skinStudio", {
  getState: () => ipcRenderer.invoke("studio:get-state"),
  chooseImage: (kind) => ipcRenderer.invoke("studio:choose-image", kind),
  saveSkin: (payload) => ipcRenderer.invoke("studio:save-skin", payload),
  editSkin: (id) => ipcRenderer.invoke("studio:edit-skin", id),
  getCodexGeneratorStatus: () => ipcRenderer.invoke("studio:get-codex-generator-status"),
  generateSkin: (payload) => ipcRenderer.invoke("studio:generate-skin", payload),
  cancelGeneration: () => ipcRenderer.invoke("studio:cancel-generation"),
  choosePetAtlas: () => ipcRenderer.invoke("studio:choose-pet-atlas"),
  getPetHatchStatus: () => ipcRenderer.invoke("studio:get-pet-hatch-status"),
  choosePetReference: () => ipcRenderer.invoke("studio:choose-pet-reference"),
  startPetHatch: (payload) => ipcRenderer.invoke("studio:start-pet-hatch", payload),
  cancelPetHatch: () => ipcRenderer.invoke("studio:cancel-pet-hatch"),
  discardPetHatch: (jobId) => ipcRenderer.invoke("studio:discard-pet-hatch", jobId),
  onPetHatchProgress: (listener) => {
    const handler = (_event, progress) => listener(progress);
    ipcRenderer.on("studio:pet-hatch-progress", handler);
    return () => ipcRenderer.removeListener("studio:pet-hatch-progress", handler);
  },
  saveCustomPet: (payload) => ipcRenderer.invoke("studio:save-custom-pet", payload),
  importSkins: () => ipcRenderer.invoke("studio:import-skins"),
  applySkin: (id) => ipcRenderer.invoke("studio:apply-skin", id),
  deactivate: () => ipcRenderer.invoke("studio:deactivate"),
  removeSkin: (id) => ipcRenderer.invoke("studio:remove-skin", id),
  restartCodex: () => ipcRenderer.invoke("studio:restart-codex"),
  openLibrary: () => ipcRenderer.invoke("studio:open-library"),
  openPetLibrary: () => ipcRenderer.invoke("studio:open-pet-library"),
  getPetDetail: (slug) => ipcRenderer.invoke("studio:get-pet-detail", slug),
  installPet: (slug) => ipcRenderer.invoke("studio:install-pet", slug),
  applyPet: (slug, installFirst) => ipcRenderer.invoke("studio:apply-pet", slug, installFirst),
  removePet: (slug) => ipcRenderer.invoke("studio:remove-pet", slug),
  openExternal: (url) => ipcRenderer.invoke("studio:open-external", url),
  checkUpdate: () => ipcRenderer.invoke("studio:check-update"),
  getAppearanceImage: () => ipcRenderer.invoke("studio:get-appearance-image"),
  chooseAppearanceImage: () => ipcRenderer.invoke("studio:choose-appearance-image"),
  removeAppearanceImage: () => ipcRenderer.invoke("studio:remove-appearance-image"),
  getTerminalThemes: () => ipcRenderer.invoke("studio:get-terminal-themes"),
  installTerminalTheme: (id) => ipcRenderer.invoke("studio:install-terminal-theme", id),
  importCliTheme: (id) => ipcRenderer.invoke("studio:import-cli-theme", id),
  openCliThemeDirectory: () => ipcRenderer.invoke("studio:open-cli-theme-directory"),
  openTerminalSettings: () => ipcRenderer.invoke("studio:open-terminal-settings")
});
