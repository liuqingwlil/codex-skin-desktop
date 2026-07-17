const token = document.querySelector('meta[name="codex-skin-token"]').content;
const grid = document.querySelector("#skin-grid");
const template = document.querySelector("#skin-template");
const statusNode = document.querySelector("#status");
const notice = document.querySelector("#notice");
const nativeButton = document.querySelector("#native-button");
let skins = [];
let state = null;
let busy = false;

async function api(path, options = {}) {
  const response = await fetch(path, options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message ?? `HTTP ${response.status}`);
  return payload;
}

function setNotice(message, error = false) {
  notice.hidden = !message;
  notice.textContent = message ?? "";
  notice.style.borderLeftColor = error ? "#d85b52" : "#157a55";
}

function setBusy(value) {
  busy = value;
  document.querySelectorAll("button").forEach((button) => { button.disabled = value || button.closest(".active"); });
}

function renderStatus() {
  const active = skins.find((skin) => skin.id === state?.activeSkinId);
  statusNode.className = `status ${state?.status ?? ""}`;
  statusNode.lastElementChild.textContent = active ? active.name : state?.status === "error" ? "切换异常" : "原生外观";
}

function render() {
  document.querySelector("#skin-count").textContent = String(skins.length);
  document.querySelector("#empty").hidden = skins.length > 0;
  grid.replaceChildren();
  for (const skin of skins) {
    const node = template.content.firstElementChild.cloneNode(true);
    const active = skin.id === state?.activeSkinId;
    node.classList.toggle("active", active);
    const image = node.querySelector(".preview");
    if (skin.previewUrl) {
      image.src = skin.previewUrl;
      image.alt = `${skin.name} 预览`;
    }
    node.querySelector(".skin-name").textContent = skin.name;
    node.querySelector(".skin-kind").textContent = skin.kind === "heige-theme" ? "HeiGe Studio" : "Builder Package";
    node.querySelector(".skin-description").textContent = skin.description;
    const button = node.querySelector(".apply-button");
    button.textContent = active ? "已应用" : "应用皮肤";
    button.disabled = busy || active;
    button.addEventListener("click", () => switchSkin(skin.id));
    grid.append(node);
  }
  nativeButton.disabled = busy || !state?.activeSkinId;
  renderStatus();
}

async function switchSkin(skinId) {
  if (busy) return;
  setBusy(true);
  setNotice("正在切换，Codex 窗口可能会重新启动。", false);
  try {
    const result = await api("/api/v1/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Codex-Skin-Token": token },
      body: JSON.stringify({ skinId })
    });
    state = result.state;
    setNotice(skinId ? "皮肤已应用。" : "已恢复原生外观。", false);
  } catch (error) {
    setNotice(error.message, true);
    try { state = (await api("/api/v1/state")).state; } catch { /* Keep the last rendered state if status also fails. */ }
  } finally {
    setBusy(false);
    render();
  }
}

nativeButton.addEventListener("click", () => switchSkin(null));

Promise.all([api("/api/v1/skins"), api("/api/v1/state")])
  .then(([catalog, current]) => {
    skins = catalog.skins;
    state = current.state;
    if (catalog.warnings.length) setNotice(`${catalog.warnings.length} 个皮肤清单未能加载。`, true);
    render();
  })
  .catch((error) => setNotice(error.message, true));
