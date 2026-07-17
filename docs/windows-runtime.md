# Windows 运行时架构

## 已验证环境

- Windows 11
- Microsoft Store/MSIX：`OpenAI.Codex`
- 实际桌面进程：`<InstallLocation>\app\ChatGPT.exe`
- Appx Bundle：`OpenAI.Codex_2p2nqsd0c76g0`
- 当前验证版本：`26.707.9981.0`
- Codex++ 已安装时复用 `127.0.0.1:9229`

Studio 通过 `Get-AppxPackage OpenAI.Codex` 获取动态安装位置，不依赖固定的 `WindowsApps` 版本目录。

## 数据流

```text
Electron renderer
  -> isolated IPC
Electron main
  -> WindowsSkinLibrary
  -> WindowsSkinRuntime
  -> PetdexService
     -> petdex.dev/api/manifest
     -> %USERPROFILE%/.codex/pets
     -> %USERPROFILE%/.codex/config.toml
  -> 127.0.0.1 CDP discovery
  -> app://-/index.html WebSocket
  -> CSS / trusted Builder payload
```

仅选择 URL 为 `app://-/index.html` 的主窗口 target；排除 `avatar-overlay`、Skin Studio 自身页面和普通 HTTP 页面。

## 运行时类型

### `windows-css-v1`

由设计器创建，或从 HeiGe `theme.json` 转换。载荷只包含受控 CSS 和本地图片 data URL，不执行用户 JavaScript。注入器创建固定 style 节点、dataset marker 和 mutation observer。

响应式规则覆盖窄窗口、常规窗口、全屏、低高度和强制高对比度；不向 Codex 右下角添加固定水印，避免遮挡 composer 与系统控件。

### `builder-package-v1`

从 Builder `skin.json` 导入。Studio 读取包内 CSS、renderer 模板、动画 GIF 和静态预览，替换 `_CSS_JSON_`、`_ART_JSON_`、`_STILL_JSON_` 占位符后执行。该模式可执行皮肤包 renderer JavaScript，因此 UI 在应用前要求信任确认。

Studio 捕获 Builder 新建的 `__CODEX_*_SKIN_STATE__` cleanup，并在切换或恢复原生时调用。

Builder 载荷外层增加 Studio 响应式保护样式，限制横向溢出、装饰层 pointer events 和窄窗口 composer 宽度；皮肤自身仍应提供针对其 DOM 的断点规则。

## 生命周期

1. 应用启动后读取 `runtime-state.json`。
2. 若存在活动皮肤，重新组装载荷并启动 watcher。
3. watcher 每 1.6 秒探测当前主 renderer 的 Studio marker。
4. Codex reload 或 renderer 重建导致 marker 消失时重新注入。
5. 切换皮肤时先由新载荷清理旧状态；新注入失败则重新注入旧载荷。
6. 恢复原生时调用当前 cleanup，移除固定 style、dataset、DOM、observer 和 timer。

## Codex 启动

已有以下端口时直接复用：`9229`、`9341`、`9335`。端点必须返回 `app://` 主窗口，并且 WebSocket URL 必须严格使用同一 `127.0.0.1` 端口。

没有可用端点时，用户确认后执行：

```text
ChatGPT.exe
  --remote-debugging-port=9229
  --remote-allow-origins=http://127.0.0.1:9229
  --remote-debugging-address=127.0.0.1
```

该操作会先关闭当前 `ChatGPT.exe` 进程，可能导致未提交输入丢失，因此只能由显式按钮触发。

## Petdex 宠物

在线目录读取 Petdex 官方 `/api/manifest`。下载只接受 `https://assets.petdex.dev`，分别限制 manifest、`pet.json` 和精灵图大小，并检查 PNG/WebP 文件签名。资源先写入随机临时目录，写入成功后再原子替换 `%USERPROFILE%\.codex\pets\<slug>`。

切换宠物时只更新 `%USERPROFILE%\.codex\config.toml` 的 `[desktop] selected-avatar-id = "custom:<slug>"`，随后使用现有 Windows Codex 启动器重启。该流程不依赖 Petdex Desktop，不修改 MSIX 安装目录。

## 安全边界

- 不读取、不解包、不写入 `app.asar`。
- 不修改 MSIX 安装目录和官方签名。
- CDP 只接受 `127.0.0.1` URL，不连接局域网地址。
- renderer 开启 sandbox、关闭 Node integration。
- 图片保存使用一次性主进程 token，renderer 不能提交任意文件路径。
- 导入包拒绝绝对路径、`..` 越界、空文件和符号链接。
- Builder 脚本能力只在用户选择本地目录并确认信任后启用。
