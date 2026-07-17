const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("skinStudio", {
  getState: () => ipcRenderer.invoke("studio:get-state"),
  chooseImage: (kind) => ipcRenderer.invoke("studio:choose-image", kind),
  saveSkin: (payload) => ipcRenderer.invoke("studio:save-skin", payload),
  editSkin: (id) => ipcRenderer.invoke("studio:edit-skin", id),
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
  getTerminalThemes: () => ipcRenderer.invoke("studio:get-terminal-themes"),
  installTerminalTheme: (id) => ipcRenderer.invoke("studio:install-terminal-theme", id),
  openTerminalSettings: () => ipcRenderer.invoke("studio:open-terminal-settings")
});
